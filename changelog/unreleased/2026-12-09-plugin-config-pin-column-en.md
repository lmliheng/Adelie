# The preset table's pin column is held in an English interface too — the declaration's English sentence, and never the Chinese half

- **Date:** 2026-12-09
- **Type:** test
- **Scope:** `web`

[中文](2026-12-09-plugin-config-pin-column-en.zh.md)

The sandbox group's presets table declares its pin column with `pin: { column: "enabled", on, off }`,
and the tooltip is the declaration's own sentence — every such note has two halves (`on` / `off`
beside `onZh` / `offZh`), and the page picks one by the interface language
(`localized(pinned.on, pinned.onZh)`). This package's vitest has no DOM, and the Chinese spec cannot
see either failure: a page that always took the Chinese half, or a declaration whose English half
never reached the cell, would both have stayed green — an English reader could keep getting Chinese.

The two tests mirror the Chinese ones; only the interface language is stored as English before the
first load (with nothing stored it is Chinese, not the device's language), and the declared row names
are the English ones (`Read Only` / `Denied All` / `New preset`), so finding a row by its English name
is half the assertion. The first: the row in the menu is pressed and reads `Pinned to the menu`, the
row out of it is unpressed and reads `Not in the menu`, neither Chinese half is on the page, and there
is no switch in that cell; a press flips both and sends nothing; Save sends the `presets` field alone
and the server stores only the cell that differs from the declared row; a second Save answers "No
changes to save"; reopening comes back pressed and still English. The second: a row added through
"Add preset" starts from the declaration's English defaults (`New preset`, unpressed); pressing it and
saving stores the new row whole under `$added` with `enabled: true`.

## Details

- `packages/web/e2e/plugin-config-pin-column-en.spec.mjs` — new: two tests. The group and table come
  from the real server and the save really writes to it; each test restores the group's declared
  defaults in a `finally` (the whole suite shares one data root, and a sandbox left on with no backend
  would refuse every command of every later spec).
- Two counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte:
  the pin tooltip taken from the Chinese half always turns both tests red where they wait for the
  English sentence; the declared row name taken from the Chinese half turns the first red where it
  looks for `Read Only` (the second's added row carries its own typed name, so it is unaffected).
- Neighbouring regression: the page's seven specs in one run, 14 passed.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
