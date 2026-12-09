# A settings group's options this machine cannot honour are held by the browser suite in English too — the reason, the held switch and the locked cells all read the English half

- **Date:** 2026-12-09
- **Type:** test
- **Scope:** `web`

[中文](2026-12-09-plugin-config-unavailable-en.zh.md)

Every annotation a settings read carries per machine has two halves — English `reason` / `title` and
Chinese `reasonZh` / `titleZh` — and the page picks one by the interface language, as does every
sentence around it (`X (not supported: …)`, `Off is not supported here: …`, `Locked: this row keeps
this value`). 7.294 held that rule in Chinese only; this package's vitest has no DOM, so a page that
always took the Chinese half, an English dictionary that never supplied its sentence, or a locked
note that stayed Chinese in an English interface would all have stayed green.

The two tests mirror 7.294, with the interface language stored as English before the first load
(this product is Chinese when nothing is stored, so the choice has to be written). The fixture
carries both halves, so asserting the English text is present also asserts the Chinese half was not
picked. The first renders the sandbox card from its real declaration and stored values (the switch
on, so the preset table is drawn), with only the per-machine `unavailable` list written by the
fixture: the English sentence sits under the held switch; the unsupported network level carries the
English reason, never the Chinese one, and cannot be picked; the three locked cells carry the
English `Locked` note. The second is a group's own select: the unsupported choice reads
`Slow (not supported: …)`, never built from the Chinese title beside it; the choices the machine
honours still save, the PUT carrying the one field it changed.

## Details

- `packages/web/e2e/plugin-config-unavailable-en.spec.mjs` — new: two tests. The language is stored
  in `localStorage` before the first load (`state/locale.tsx` says why: with nothing stored it is
  Chinese, not the device's language); reads and the one save come from `page.route`, and the
  sandbox group's declaration and values from the real server.
- Counter-proofs, each with a web rebuild and the restored files' sha256 checked byte for byte: a
  group's own enum and switch taking the Chinese reason turns both tests red where they wait for the
  English sentence; a table cell's reason taking the Chinese half turns the first red where it
  expects English; the English dictionary's locked note reverted to Chinese turns the first red on
  its count of locked cells.
- The Chinese interface's half of the same rule stays covered by
  `plugin-config-unavailable.spec.mjs` (7.294).

## Compatibility

No interface or stored-data change; this adds a browser spec only.
