# The Agent API page entered the browser suite

- **Date:** 2026-12-08
- **Type:** test
- **Scope:** `web`

[中文](2026-12-08-agent-api-page.zh.md)

The server-wide "Agent API" switch of Settings (admin only) is the one place every Agent's public
API is turned on or off for the whole machine. Its rules have a node-only unit test
(`settings-read`), and the two ways it can fail are each covered by a browser spec
(`server-api-off-refusal` / `server-switch-read-refusal`). What none of them watched is the page
being *used*: this package's vitest has no DOM, so a switch that showed the compiled default
instead of the stored value, a flip on that sent more than the one field it changes, a card that
wrote before it was answered, a cancelled card that had written anyway, a switch that stayed on
after the write landed, a page entered again that kept what the window remembered, or a knob a
person could press before any value had been read would all have stayed green.

Three browser tests now hold that behaviour on the real server. The first leaves the server's
switch off and opens the page on off — the stored value, not the compiled default — then flips it
on as the one `PUT` (`agentApiEnabled: true` alone) and reads it back after a fresh mount. The
second turns it off: the question stands in its own card, the knob stays on and nothing is written
while it stands, cancelling decides nothing, and yes is the one `PUT` that closes the card and
leaves the server off; turning it back on writes at once with no card. The third holds the
settings read back and finds the knob disabled until a stored value arrives, then showing the
server's value rather than the one the component started from.

## Details

- `packages/web/e2e/agent-api-page.spec.mjs` — new: three tests, real server, real data root. The
  switch is server-global in a data root every spec of the run shares, and other specs call every
  Agent's API with it on, so every test leaves it on, including the one that turns it off halfway.
- Counter-proofs, each with a web rebuild: not adopting the stored value for the knob turns the
  first test red on the switch it opens; writing the off switch before the card is answered turns
  the second red on the write it must not send; leaving the knob live before the read lands turns
  the third red on the disabled control.
- Neighbouring regression on the same data root: the switch's two refusal specs (`server-api-off`
  and the Agent-API half of `server-switch-read`) beside this file — six tests in all.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
