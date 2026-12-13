#!/bin/bash
# Runs one Adelie Task headless inside a Harbor task container and records the
# outcome under $PB_LOGS (Harbor's /logs/agent, synced to the trial directory).
#
# Started by PenguinAgent.run() as the agent user, from the task's working directory, which
# becomes the Workspace. Inputs (environment, none of them secret):
#   ADELIE_HOME    throw-away data root, outside /logs (holds the copied model entry)
#   PB_PREFIX      install prefix (node/, bin/penguin, helper.mjs, instruction.md)
#   PB_LOGS        output directory
#   PB_PROJECT PB_AGENT PB_PROVIDER PB_MODEL PB_THINKING PB_TIMEOUT PB_ABORT_WAIT
#   PB_TIMEOUT    empty = wait for completion without a time limit
#   PB_HARBOR_DEADLINE   when set, Harbor interrupts the solver at its deadline
#   PB_MAX_TURNS   optional: the Agent's max_turns for this run (empty = the stock value)
#   PB_DEADLINE_FILE optional: absolute JSON path shared with a task countdown; opt-in
#                    absolute supervisor replaces the CLI's relative --timeout
#
# Outputs in $PB_LOGS: penguin-run.json (the CLI's --json output), penguin-run.stderr,
# penguin-cost-by-session.json, penguin-cost-by-model.json, penguin-outcome.json,
# penguin/{server.log,max-turns.json,server-stop.json,abort.json,redaction.json,
# traces/<agent>/,logs/}.
#
# Exit status: that of `penguin run` (0 = completed or soft timeout), after the cleanup
# below has run in every case; 3 when the server never came up, 4 when the requested
# turn cap could not be set.
set -u

# Data root: ADELIE_HOME wins, then the pre-rename PENGUIN_HOME, then the CLI default.
ROOT="${ADELIE_HOME:-${PENGUIN_HOME:-$HOME/.adelie/data}}"
export ADELIE_HOME="$ROOT"
export PENGUIN_HOME="$ROOT"

WORKSPACE="$PWD"
NODE="$PB_PREFIX/node/bin/node"
PENGUIN="$PB_PREFIX/bin/penguin"
HELPER="$PB_PREFIX/helper.mjs"
OUT="$PB_LOGS"
DEADLINE="$ADELIE_HOME/.harbor-interrupted"
SOLVER_PID="$ADELIE_HOME/.harbor-solver.pid"

if [ "${1:-}" = interrupt ]; then
  # Set the marker first: a deadline during server startup must not launch a solver.
  touch "$DEADLINE" || exit 1
  if [ ! -e "$SOLVER_PID" ] && [ -s "$OUT/penguin-run.json" ]; then
    # The solver already exited; Harbor may have interrupted only the accounting.
    "$NODE" "$HELPER" run-status "$OUT/penguin-run.json"
    exit $?
  fi
  if [ -s "$SOLVER_PID" ] && read -r pid < "$SOLVER_PID"; then
    # Ctrl-C asks the CLI to abort its server-side session, retaining usage and traces.
    kill -INT "$pid" 2>/dev/null || true
    for _ in {1..5}; do
      [ -e "$SOLVER_PID" ] || exit 0
      sleep 1
    done
    if [ -e "$SOLVER_PID" ]; then
      "$PENGUIN" server stop --root "$ADELIE_HOME" || exit 1
    fi
  fi
  exit 0
fi

mkdir -p "$OUT/penguin"

now_ms() { "$NODE" "$HELPER" now; }

# Every penguin call runs from the prefix, never from the Workspace: the CLI loads a .env
# file from its working directory, and a task's .env must not reach Adelie.
cd "$PB_PREFIX" || exit 3

# 1. Start the server on the throw-away root. PORT=0 picks a free port; the CLI finds the
#    server through $ADELIE_HOME/server.lock.
PORT=0 HOST=127.0.0.1 "$PENGUIN" server >"$OUT/penguin/server.log" 2>&1 &
SERVER_PID=$!
SERVER_READY=false
for _ in $(seq 1 60); do
  if [ -n "${PB_HARBOR_DEADLINE:-}" ] && [ -e "$DEADLINE" ]; then break; fi
  if "$PENGUIN" server status --root "$ADELIE_HOME" 2>/dev/null | grep -q '"running":true'; then
    SERVER_READY=true
    break
  fi
  kill -0 "$SERVER_PID" 2>/dev/null || break
  sleep 1
done
if [ "$SERVER_READY" = true ]; then
  # The listener answers "running" before seedAdmin() has inserted the Project row; the CLI's
  # own retry window is shorter than that can take, so wait for the Project itself.
  if ! "$NODE" "$HELPER" wait-project "$ADELIE_HOME" "$PB_PROJECT" 30 \
    >"$OUT/penguin/wait-project.json" 2>&1; then
    SERVER_READY=false
  fi
fi

STARTED_MS="$(now_ms)"
RUN_RC=3
STATUS="server_failed"
SESSION_ID="-"
TIMED_OUT=false
CONFIG_READY="$SERVER_READY"
# Optional turn cap: the stock Agent's max_turns, set through the Agent config API. A
# requested cap that cannot be applied skips the run instead of running uncapped.
if [ "$SERVER_READY" = true ] && [ -n "${PB_MAX_TURNS:-}" ]; then
  if ! "$NODE" "$HELPER" set-max-turns "$ADELIE_HOME" "$PB_PROJECT" "$PB_AGENT" "$PB_MAX_TURNS" \
    >"$OUT/penguin/max-turns.json" 2>&1; then
    CONFIG_READY=false
    RUN_RC=4
    STATUS="config_failed"
  fi
fi
if [ "$CONFIG_READY" = true ]; then
  # 2. The Task itself.
  TIMEOUT_ARGS=()
  RUNNER=()
  if [ -n "${PB_DEADLINE_FILE:-}" ]; then
    # One absolute clock drives both the task countdown and the stop request.
    # Start after installation, server startup and turn-cap configuration.
    rm -f "$OUT/penguin/deadline.json"
    RUNNER=("$NODE" "$PB_PREFIX/deadline.mjs" "$PB_DEADLINE_FILE"
      "$OUT/penguin/deadline.json" "${PB_TIMEOUT%s}" "$PB_ABORT_WAIT")
  elif [ -n "${PB_TIMEOUT:-}" ]; then
    TIMEOUT_ARGS=(--timeout "$PB_TIMEOUT")
  fi
  (
    if [ -n "${PB_HARBOR_DEADLINE:-}" ]; then
      printf '%s\n' "$BASHPID" > "$SOLVER_PID"
      [ ! -e "$DEADLINE" ] || exit 124
    fi
    exec "${RUNNER[@]}" "$PENGUIN" run -m "$(cat "$PB_PREFIX/instruction.md")" \
      --workspace "$WORKSPACE" \
      --project-id "$PB_PROJECT" --agent-id "$PB_AGENT" \
      --provider "$PB_PROVIDER" --model-id "$PB_MODEL" \
      --thinking "$PB_THINKING" --approve allow-all --source benchmark \
      "${TIMEOUT_ARGS[@]}" --json
  ) >"$OUT/penguin-run.json" 2>"$OUT/penguin-run.stderr"
  RUN_RC=$?
  if [ -n "${PB_HARBOR_DEADLINE:-}" ]; then
    rm -f "$SOLVER_PID"
  fi
  read -r STATUS SESSION_ID <<EOF
$("$NODE" "$HELPER" run-status "$OUT/penguin-run.json")
EOF
  DEADLINE_TIMED_OUT=false
  ABORT_WAIT="$PB_ABORT_WAIT"
  if [ -n "${PB_DEADLINE_FILE:-}" ] && [ -f "$OUT/penguin/deadline.json" ]; then
    read -r DEADLINE_TIMED_OUT ABORT_WAIT <<EOF
$("$NODE" -e '
const fs = require("fs");
const fallback = Number(process.argv[2]) || 0;
try {
  const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  if (d && d.timed_out === true) {
    const spent = (typeof d.abort_requested_at_ms === "number" && typeof d.finished_at_ms === "number")
      ? Math.max(0, Math.ceil((d.finished_at_ms - d.abort_requested_at_ms) / 1000))
      : 0;
    const rem = Math.max(1, fallback - spent);
    console.log("true " + rem);
  } else {
    console.log("false " + fallback);
  }
} catch {
  console.log("false " + fallback);
}
' "$OUT/penguin/deadline.json" "$PB_ABORT_WAIT")
EOF
  fi
  # 3. A soft timeout leaves the Task running on the server: abort it and wait for the
  #    session to go idle, so the cost read below covers everything that was spent.
  if [ "$STATUS" = "running" ] && [ "$SESSION_ID" != "-" ]; then
    TIMED_OUT=true
    "$NODE" "$HELPER" abort "$ADELIE_HOME" "$SESSION_ID" "$ABORT_WAIT" >"$OUT/penguin/abort.json" 2>&1
  fi
  if [ "$DEADLINE_TIMED_OUT" = true ] && [ "$STATUS" != "completed" ]; then
    TIMED_OUT=true
    STATUS="timed_out"
  fi
fi
if [ -n "${PB_HARBOR_DEADLINE:-}" ] && [ -e "$DEADLINE" ] && [ "$STATUS" != completed ]; then
  TIMED_OUT=true
fi
FINISHED_MS="$(now_ms)"

# 4. Usage and cost as the product prices them (every session in this root is this trial's,
#    subagents included).
if [ "$SERVER_READY" = true ]; then
  "$PENGUIN" cost --by session --days 7 --project-id "$PB_PROJECT" --json \
    >"$OUT/penguin-cost-by-session.json" 2>>"$OUT/penguin-run.stderr"
  "$PENGUIN" cost --by model --days 7 --project-id "$PB_PROJECT" --json \
    >"$OUT/penguin-cost-by-model.json" 2>>"$OUT/penguin-run.stderr"
fi

# 5. Stop the server (and anything it still runs) before the verifier phase.
"$PENGUIN" server stop --root "$ADELIE_HOME" >"$OUT/penguin/server-stop.json" 2>&1
for _ in $(seq 1 30); do
  kill -0 "$SERVER_PID" 2>/dev/null || break
  sleep 1
done
kill -9 "$SERVER_PID" 2>/dev/null

# 6. Keep the Traces and server logs, never the config: the data root stays outside /logs.
#    Adelie keeps a Project at <root>/<projectId>/ (no `projects/` level).
PROJECT_DIR="$ADELIE_HOME/$PB_PROJECT"
for TRACES in "$PROJECT_DIR"/agents/*/traces; do
  [ -d "$TRACES" ] || continue
  AGENT_NAME="$(basename "$(dirname "$TRACES")")"
  mkdir -p "$OUT/penguin/traces/$AGENT_NAME"
  cp -R "$TRACES/." "$OUT/penguin/traces/$AGENT_NAME/"
done
if [ -d "$ADELIE_HOME/logs" ]; then
  cp -R "$ADELIE_HOME/logs" "$OUT/penguin/logs"
fi

# 7. Defence in depth: scrub the configured key from everything under $OUT.
"$NODE" "$HELPER" redact "$PROJECT_DIR/.project_config.toml" "$OUT" >"$OUT/penguin/redaction.json" 2>&1

"$NODE" "$HELPER" outcome "$OUT/penguin-outcome.json" "$(printf \
  '{"exit_code":%d,"status":"%s","session_id":"%s","timed_out":%s,"server_ready":%s,"started_at_ms":%s,"finished_at_ms":%s}' \
  "$RUN_RC" "$STATUS" "$SESSION_ID" "$TIMED_OUT" "$SERVER_READY" "$STARTED_MS" "$FINISHED_MS")"

if [ -n "${PB_HARBOR_DEADLINE:-}" ] && [ "$TIMED_OUT" = true ]; then
  exit 0  # The adapter propagates Harbor's timeout after the records are written.
fi
if [ "$RUN_RC" -ne 0 ]; then
  echo "penguin run exited with status $RUN_RC ($STATUS); last lines of its stderr:" >&2
  tail -n 40 "$OUT/penguin-run.stderr" >&2 2>/dev/null
  [ "$SERVER_READY" = true ] || tail -n 40 "$OUT/penguin/server.log" >&2 2>/dev/null
  [ "$SERVER_READY" = true ] || tail -n 5 "$OUT/penguin/wait-project.json" >&2 2>/dev/null
  [ "$STATUS" = "config_failed" ] && cat "$OUT/penguin/max-turns.json" >&2 2>/dev/null
fi
exit "$RUN_RC"
