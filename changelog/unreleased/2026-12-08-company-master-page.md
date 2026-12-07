# The company-mode master switch entered the browser suite

- **Date:** 2026-12-08
- **Type:** test
- **Scope:** `web`

[中文](2026-12-08-company-master-page.zh.md)

Settings › Server › Company mode holds the one switch that turns company mode on for a whole
server. What the write does — the flip is the save, that one field alone, the server's answer
adopted, a failed write reverted to the stored value — has a node-only unit test
(`company-mode-write`), and the failed read is covered by `server-switch-read-refusal`. Nothing
watched the page and the shell around it, and this package's vitest has no DOM: a flip that landed
while the shell kept drawing no work-mode switch until a reload, a page that never re-read
`/api/me` after writing, a mode switch that stayed after the master went off while the
organization routes already answered 404, a master turned on that slipped the reader into company
mode, a personal switch on 通用 that did not follow the master, or a refused write that left the
knob on the value the server had not stored would all have stayed green.

Three browser tests now hold that on the real server. Turning it on is one `PUT` carrying
`companyMode: true` alone, the personal switch on 通用 appears with it, and closing the dialog
shows the sidebar's 开发 | 公司 switch already there — still on 开发, because bringing the switch
back must not move anyone into the mode. Turning it off is one `PUT` carrying `companyMode: false`
alone, the work-mode switch goes with it without a reload, the personal switch disappears, and
`GET /api/projects/:p/organizations` answers the server's own `404 company_mode_off`. A refused
write puts the knob back on the stored value — not the one asked for, not a default — and names
the reason on a line under the switch.

## Details

- `packages/web/e2e/company-master-page.spec.mjs` — new: three tests, real server, real data root.
  Company mode is server-global and off on a fresh server, and the whole suite shares one data
  root, so every test stores the state it needs over the API first and puts the switch back to off
  afterwards (also when it fails) — the specs that expect the mode off still find it so.
- Counter-proofs, each with a web rebuild: dropping the `/api/me` refresh after a write turns the
  first and second tests red on the shell's switch; reverting to `false` instead of the stored
  value turns the third red with the knob left off; sending another field with the flip turns the
  first and second red on the one-field `PUT` they pin.
- Neighbouring regression on the same data root: `server-switch-read-refusal` (both switches),
  `general-page` and `company` beside this file — eleven tests in all.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
