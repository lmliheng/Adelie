# The Plugins settings page entered the browser suite through its happy path

- **Date:** 2026-12-08
- **Type:** test
- **Scope:** `web`

[中文](2026-12-08-plugin-config-page.zh.md)

Settings › Server › Plugins draws one card per settings group a module declares, from the schema
alone: the switch that hides the rest of the card while it is off, the fields behind the Advanced
fold, the table with its Default marker, and a Save that sends each changed entry of the card in
one `PUT`. Five browser specs already cover the failures (a read that did not land, a save refused
as a whole, a refused action, a refused backend install, a stale read after an install) — and every
one of them stubs the configuration at `page.route`. Nothing watched the page against the real
server, and this package's vitest has no DOM: a card that opened on the schema's defaults instead of
the stored values, fields that did not follow what the server held, a save that resent every field
of the card, an answer that never became the card's new baseline, or a reopened dialog that showed
something other than what the server stores would all have stayed green.

Three browser tests now hold that on the real server, over the one group a fresh data root really
declares — the platform's own `sandbox` group. With `enabled` stored on, the switch opens checked;
the two fields behind the Advanced fold open on the stored values (`临时目录可写` off, `屏蔽路径`
holding the two saved lines); and the stored default preset marks its own row. A save carries only
the field that changed — one `PUT` with `maskPaths` alone, nothing else of the card resent — the
server stores exactly those lines, the answer becomes the card's baseline (a second Save has nothing
to send), and reopening the dialog shows what the server now holds. A renamed preset sends its table
whole, and the server keeps only the cell that differs from the declared row; the Default marker
stays where it was across the save and the reopen.

## Details

- `packages/web/e2e/plugin-config-page.spec.mjs` — new: three tests, real server, real data root.
  The configuration is server-global and the whole suite shares one data root, so every test stores
  the values it needs over the API first and a `finally` puts the declared defaults back: a server
  left sandboxed with no backend would refuse every command of every later spec.
- The group under test is the one the platform declares (`sandbox`): a development data root ships
  no module plugin, and the page draws every group through the same card. A plugin-declared child
  group (a sandbox backend installed beside it) still needs a fixture plugin or a built release's
  plugin prefix — noted in the ledger as the remaining half.
- Counter-proofs, each with a web rebuild, and the restored file's sha256 checked byte for byte:
  drafts not filled from the read turns all three red; sending untouched fields turns the second and
  third red on the one-field `PUT` they pin; dropping the saved answer as the baseline turns the
  second red on the second Save that then writes again.
- Neighbouring regression on the same data root: `plugin-config-save-refusal`, `plugin-action-refusal`,
  `plugins-read-refusal`, `plugins-backend-refresh-refusal` and `sandbox-backend-install-refusal`
  beside this file — eleven tests in all.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
