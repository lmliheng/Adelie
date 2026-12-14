# Harbor adapter for Adelie

A [Harbor](https://github.com/laude-institute/harbor) installed agent that runs an Adelie
Agent inside a task container, plus the host-side helper that names the model endpoint for
Harbor's egress allowlist.

```
-a penguin_agent:PenguinAgent
```

The module name (`penguin_agent`), the class name (`PenguinAgent`) and every `--ak` option
name are kept from the upstream PenguinHarness adapter on purpose: benchmark task statements
already say `-a penguin_agent:PenguinAgent --ak penguin_version=…`, and those statements must
keep running unchanged.

## What it does

1. **install** (Harbor's setup phase) installs Node.js and `@adelie/cli` into the private
   prefix `/opt/penguin-bench` — the task's own PATH and toolchain are untouched — and copies
   one model entry from the host's Adelie configuration into a throw-away data root at
   `/opt/penguin-bench/home`. Adelie stores the credential and endpoint inline on the
   `[[models]]` row, so the row is written into `<root>/default_project/.project_config.toml`
   as-is. That root is outside `/logs`, so no credential is mirrored into a trial.
2. **run** starts an Adelie server on that root, runs the instruction with `penguin run
   --json` (stock `default_agent`, approvals allowed, the configured thinking level, optional
   `max_turns` set through the Agent config API), reads `penguin cost --json` twice (by
   session and by model), stops the server and copies the Traces to
   `logs/agent/penguin/traces`.
3. **populate_context_post_run** turns the CLI's JSON output into Harbor's `AgentContext`:
   tokens, cache split, cost, wall time and the final status.

An optional Agent State tarball (`--ak agent_state_tar=…`) replaces the stock Agent; its
`.vault.toml` is removed on extraction.

## Running a task

```bash
ADAPTER_DIR=/path/to/plugins/agent-tuning/harbor
PYTHONPATH="$ADAPTER_DIR" uvx --from harbor==0.23.0 harbor run \
  -p <benchmark>/tasks -i <task> \
  -a penguin_agent:PenguinAgent -m deepseek/deepseek-flash --ak thinking=max -y
```

No-network tasks allow the model host explicitly:

```bash
--allow-agent-host "$(python3 "$ADAPTER_DIR/agent_host.py" -m deepseek/deepseek-flash)"
```

`agent_host.py` reads the same host data root and Project (`--host-adelie-home`, also accepted
as `--host-penguin-home`; `--host-project-id`) and prints one host. It never prints a
credential.

### Offline install bundle

```bash
sh make_install_bundle.sh /tmp/adelie-bundle.tar.gz 0.9.5 24.18.0
```

Then pass `--ak install_bundle=/tmp/adelie-bundle.tar.gz`. The bundle unpacks at
`/opt/penguin-bench` and its `bundle.json` records the CLI and Node versions the adapter
checks before using it.

## Differences from the upstream PenguinHarness adapter

| | Upstream | This adapter |
| --- | --- | --- |
| npm package | `@prismshadow/penguin-cli` | `@adelie/cli` (command is still `penguin`; bin entry `dist/penguin.js`) |
| Default version | `0.2.13` | `0.9.5` (`packages/cli/package.json` at the time of porting) |
| Data root | `$PENGUIN_HOME`, else `~/.penguin/data` | `$ADELIE_HOME`, else `$PENGUIN_HOME`, else `~/.adelie/data` |
| Project id env | `PENGUIN_PROJECT_ID` | `ADELIE_PROJECT_ID`, else `PENGUIN_PROJECT_ID` |
| Project directory | `<root>/projects/<project>/` (0.2.20+) | `<root>/<project>/`; the upstream path is tried second when reading the host config |
| Project config | `[[models]]` + `[providers.<name>]` group connections | `[[models]]` rows only — Adelie inlines `api_key` / `base_url` / `client_type` on the row and has no `[providers]` table, so the group merge and the AgentHub↔MMSP client-type translation are not reproduced |
| Log/config language | `PENGUIN_LANG` | `ADELIE_LANG` |
| Update check | `PENGUIN_UPDATE_CHECK` | `ADELIE_UPDATE_CHECK` |
| Redaction env | `PENGUIN_AGENT_COPIED_API_KEY` | `ADELIE_AGENT_COPIED_API_KEY` |

Two Adelie provisions constrain the options that used to be free:

- `project_id` must be `default_project`. A fresh Adelie data root gets exactly one Project
  (the server's startup seeding adopts `default_project`); `penguin run` refuses an id whose
  directory has no database row, and the row cannot be created before the server runs. Use
  `host_project_id` to read a different Project's model table on the host machine.
- `agent_id` must be `default_agent` unless `agent_state_tar` provides another Agent, because
  a fresh Project provisions only that stock Agent.

Everything else — timeout budgeting, the opt-in absolute deadline supervisor, the turn-cap
API call, the key scrubbing, the cost/Trace collection — behaves as upstream.

A statement ported from PenguinHarness that pins `--ak penguin_version=0.2.13` has to be
updated to an Adelie version: `@adelie/cli` has no 0.2.x releases. Most statements leave it
as `<penguin version>` and take the number at run time; the adapter's own default is an
Adelie version (`DEFAULT_PENGUIN_VERSION`, checked against `packages/cli/package.json`), so
the flag can be left out.

## Checks

- Run in a real Harbor container once, on 2026-12-14: Harbor 0.23.0, Docker 26.1.5 and
  Compose 2.26.1 on this machine, one small task (write one file, verify its text) with
  `deepseek/deepseek-flash`. The trial installed `@adelie/cli@0.9.5` on Node 24.18.0,
  completed the turn, passed the verifier with reward 1.0, and recorded 22.8k input tokens,
  167 output tokens and $0.0026 of cost; the key scrub scanned 11 files and redacted none.
  A whole task set is untested: each task's image and verifier still have to be run.
- Locally checked with `python3 -m py_compile` on every `.py`, `python3 -m unittest discover
  -s test -v` from this directory, `node --check` on every `.mjs`, and `bash -n` on every
  `.sh`. The tests drive `deadline.mjs` and `run.sh` with a stub `penguin` binary on the
  real Node runtime, and check the package/version/bin/layout contracts against the repository.
