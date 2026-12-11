# The company-mode switch is dead while its settings read is still out — and opens on the stored value, not on the pre-hydration default

- **Date:** 2026-12-11
- **Type:** test
- **Scope:** `web`

[中文](2026-12-11-company-mode-read-in-flight.zh.md)

The settings read failure has a browser test (`server-switch-read-refusal`), and the flip's rules
are unit-tested; the state between the section mounting and the stored value arriving had none.
A switch that can be flipped before anyone knows what the server holds is the worst of both
paths: with the optimistic move it can show a position the server never had, and a write sent
from a guess has no stored value to revert to. Nothing in this package's DOM-less vitest would
go red if the knob came alive early or opened on the pre-hydration off instead of the stored
value.

One new test holds `GET /api/admin/settings` at `page.route` with the server's master switch
stored **on**, so the pre-hydration off is visibly wrong if the page shows it after the answer:

1. The section is mounted and its own read is held: the knob is visible but disabled, unchecked
   (the pre-hydration off), and the beta line under it stands; the read really was the page's own.
2. A press attempted now does nothing — no optimistic flip, no `PUT`.
3. Releasing the read makes the knob live on the stored value (checked), and the flip that
   follows is still one `PUT` carrying `{ companyMode: false }` alone.

## Details

- `packages/web/e2e/company-master-page.spec.mjs` — one test added to the existing file.
- Counter-evidence, each rebuilt once: dropping `!hydrated` from the switch's `disabled` turned
  test 4 red (`toBeDisabled`: received enabled); opening the pre-hydration state on `true` turned
  it red (`not.toBeChecked`: received checked). Source restored byte-for-byte (sha256
  `882e0cba…`) and the file is back to 4 passed.
- Visual check: real server + mock, the held state screenshotted (knob off and greyed, beta line
  present) and again after the answer (knob on, live); console 0 errors, `pageerror` 0.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
