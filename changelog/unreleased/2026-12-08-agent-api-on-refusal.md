# The Agent API switch's refused turn-on entered the browser suite

- **Date:** 2026-12-08
- **Type:** test
- **Scope:** `web`

[中文](2026-12-08-agent-api-on-refusal.zh.md)

Settings › Server › Agent API's switch is the one control of that page that moves before the server
answers: turning it on sets the knob first and puts it back only if the write fails, and the write
in flight disables the knob so a second flip cannot race the first. Three browser specs already
cover the page around it — its happy path, the card a refused turn-off keeps, and a failed settings
read — but not one of them watched a refused turn-on. This package's vitest has no DOM, so a knob
left on over a server that still holds the switch off, a failure with no line saying why, and a
knob still pressable while its write is in flight would all have stayed green. A switch left on
that way is the worse half: it is server-wide, and every program calling an Agent would read an
answer for a switch this page never managed to open.

Two browser tests now hold that on the real server. A refused turn-on sends the one field it
changes (`agentApiEnabled: true` alone), the knob goes back to the value the server still holds,
and the reason is drawn under it in the app's own words for the error code — not the wire message,
and not a notification that dismisses itself; the server is still off. The retry on the same mount
writes at once, the knob lands on, that sentence about the earlier attempt disappears, and the
server holds it. With the write held in flight, the knob shows the pending value and is dead (no
second write goes out), and once the answer lands it sits on what the server answered and is usable
again.

## Details

- `packages/web/e2e/agent-api-on-refusal.spec.mjs` — new: two tests, real server, real data root,
  every write refused or held at `page.route`. The settings are server-global in a data root the
  whole run shares and other specs call every Agent's API with this switch on, so both tests leave
  it on.
- Counter-proofs, each with a web rebuild, and the restored file's sha256 checked byte for byte:
  dropping the revert in `settle` leaves the knob on and turns the first test red; dropping its
  `setError` turns the same test red on the missing line; disabling the knob only on a missing
  stored value turns the second test red while the write is in flight.
- Neighbouring regression on the same data root: `agent-api-page`, `agent-api-write-refusal`,
  `server-api-off-refusal` and `server-switch-read-refusal` beside this file — eleven tests in all.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
