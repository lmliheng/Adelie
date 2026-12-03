# The Benchmark "Use" dialog entered the browser suite

- **Date:** 2026-12-03
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-03-benchmark-use-dialog.zh.md)

`使用` is the one button that takes a Benchmark to an Agent: it opens a two-tab dialog that
gathers the parameters, shows the prompt they assemble, and opens a new conversation with that
prompt in the composer — the work starts only when someone presses Send. Nothing had browser
coverage for it. The prompt tails and the bounds have unit tests, and the create form has its own
spec, but no test pressed the button, and the create spec stops at "no evaluations yet".

Two tests now cover the trip. On the Evaluate tab the assembled prompt names the Benchmark, the
tested Agent and the run count; a run count the contract cannot express refuses under its field,
takes the single exit away with it, and a number back in range rebuilds the prompt. The
missing-skill warning follows the Agent picked to carry the work out: an Agent with nothing
installed is said so in place, and the Agent that carries `agent-tuning` clears it. The exit lands
on the new draft with the note and the tail in the composer, `agent-evaluation` preselected, and
no request sent.

On the Optimize tab a Benchmark with no evaluation says it has no baseline to compare against
instead of opening on a number with nothing behind it; the round limit and the target score each
refuse under themselves (a run count, a score out of 100), and the prompt carries `desired_score`
and `candidate_round_limit` once both are in range. That exit preselects `agent-optimization`
and `agent-evaluation` together.

## Details

- `packages/web/e2e/benchmark-use.spec.mjs` — new: two tests, seeding the Benchmark and the two
  Agents (one with `agent-tuning`, one plain) through the API.
- No source, route, answer shape or copy changed.

## Compatibility

Nothing outside the dialog changes; the tests read the app the way a reader does.
