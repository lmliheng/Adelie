# A press on the Agent API switch while its settings read is still out does nothing at all — no question card, no move, no write

- **Date:** 2026-12-12
- **Type:** test
- **Scope:** `web`

[中文](2026-12-12-agent-api-read-in-flight-press.zh.md)

The state between the settings section mounting and the stored value arriving has one test on this
page (7.287's third), and it asserts the switch is dead — but nobody exercised the **press**: the
test only read how the knob looks while disabled, never walked the pressed path. That is not a
line to spare, because both guards in `agent-api-section.tsx` (`disabled={stored === null || busy}`
on the switch and the early return at the top of `toggle`) live only in comments, and this
package's vitest has no DOM: turn the disable into a grey look, or let a click through with
`aria-disabled`, and the page asks "Close Agent API?" about a value nobody has read — a state the
server never had, and a yes that decides nothing.

This is the same job 7.310 did on the company-mode page, added to the existing test here rather
than a second copy of the whole fixture:

1. The page's `GET /api/admin/settings` is held at `page.route`, the server stores the switch
   **off**, and the component's preset is **on** — the two differ, so "what a reader sees while the
   read is out is the preset" is pinned too (`aria-checked` is `true`).
2. A press attempted now (clicking a disabled element times out, which is the point): no question
   card, no optimistic move, no `PUT`, and the switch still sits on the preset on.
3. Releasing the read makes the knob live on the stored off — the half the test already asserted.

## Details

- `packages/web/e2e/agent-api-page.spec.mjs` — assertions added to the existing third test; no new
  file, no source change.
- Counter-evidence, each rebuilt once: ① changing `disabled={stored === null || busy}` to
  `disabled={busy}` turned it red at `toBeDisabled` (received enabled); ② under the same broken
  state, temporarily dropping the `toBeDisabled` line so the click really dispatches turned it red
  at "no question card" (the dialog appeared, `toHaveCount(0)` received 1) — the three added lines
  each have teeth rather than hiding behind the previous one. Source restored byte-for-byte and
  the file is back to 3 passed.
- Visual check: real server + mock, the held state screenshotted (knob on and greyed), a press
  confirmed to open no dialog and send no `PUT`, then one more screenshot after the answer (knob
  off, live); console 0 errors, `pageerror` 0.

## Compatibility

No interface or stored-data change; this adds assertions only.
