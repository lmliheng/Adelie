# A child settings group's unsupported options and its names are held by the browser suite in English too — each reason and title reads its English half, never the Chinese one

- **Date:** 2026-12-10
- **Type:** test
- **Scope:** `web`

[中文](2026-12-10-plugin-config-child-unavailable-en.zh.md)

A child settings group's schema carries two halves of every name (`title` / `titleZh`), and every
per-machine annotation two halves of its reason (`reason` / `reasonZh`); the page picks one by the
interface language, and the sentences around them come from that language's dictionary
(`X (not supported: …)`, `Off is not supported here: …`). 7.298 held that rule for a child group
in Chinese only; this package's vitest has no DOM, so a page that took the Chinese half for an
English reader, or a child card that borrowed its parent's English sentence, would have stayed
green.

This test mirrors 7.298 with the interface language stored as English before the first load (this
product is Chinese when nothing is stored, so the choice has to be written). The fixture carries
both halves everywhere, so asserting the English text is present also asserts the Chinese half was
not picked: the child's held switch shows `Off is not supported here: this backend is always
detected`; its select lists `Slow (not supported: this backend has no slow mode)`; its table's
speed column carries `this backend has no slow lane` and cannot be picked; the child's title,
field titles, table title, columns and declared row names read English (`Bubblewrap`, `Mode`,
`Lanes`, `shortcut`), with the Chinese halves absent. The parent's own switch and preset cell keep
their English sentence and reason, so the two lists stay apart while both are read in English.
Nothing is written until the card's Save, which carries only the one field the child changed.

## Details

- `packages/web/e2e/plugin-config-child-unavailable-en.spec.mjs` — new: one test. The language is
  stored in `localStorage` before the first load (`state/locale.tsx`: with nothing stored it is
  Chinese, not the device's language); reads and the one save come from `page.route`, and the
  parent's declaration and values from the real server.
- Counter-proofs, each with a web rebuild and the restored files' sha256 checked byte for byte:
  a field's title and reason taking the Chinese half (`plugin-config-field.tsx`) turns the test
  red where it expects no Chinese switch label; a table cell's reason taking the Chinese half
  (`plugin-config-field-cell.tsx`) turns it red where it expects the parent's English reason.
- The Chinese half of the same rule stays covered by `plugin-config-child-unavailable.spec.mjs`
  (7.298); the parent group's English half by `plugin-config-unavailable-en.spec.mjs` (7.295).

## Compatibility

No interface or stored-data change; this adds a browser spec only.
