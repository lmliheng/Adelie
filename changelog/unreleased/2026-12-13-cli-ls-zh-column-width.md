# A Chinese title takes the same room in `penguin ls` as an English one

- **Date:** 2026-12-13
- **Type:** fix
- **Scope:** `cli`

[中文版](2026-12-13-cli-ls-zh-column-width.zh.md)

`penguin ls` cut a long title to 40 characters and `penguin agent ls` cut a description to 60. The
cut counted characters, so a Chinese title kept 40 characters — 80 terminal columns — and the
table ran past a 120-column window and wrapped, while an English title stopped at column 40.

Both cuts now count terminal columns, the way the table itself measures cells: a Chinese title keeps
the 20 characters that fit in 40 columns, an English one keeps its 40. CLI tables also count every
emoji as two columns — before, `🚀` counted as one and a ZWJ sequence such as `👨‍💻` as three, so a
cell with one pushed the columns after it out of line — and a cut never splits an emoji sequence.

## Details

- `packages/cli/src/table.ts` — `displayWidth` now counts grapheme clusters (`Intl.Segmenter`,
  made on first use): a cluster that a terminal draws as an emoji takes 2 columns, CJK and
  fullwidth forms still take 2. Printable ASCII skips the segmenter entirely, since most cells are
  plain text. New `cutToWidth(text, columns)` returns the longest start that fits, split only
  between grapheme clusters.
- `packages/cli/src/commands/ls.ts` — `(title ?? "").slice(0, 40)` → `cutToWidth(title ?? "", 40)`.
- `packages/cli/src/commands/agent.ts` — `(description ?? "").slice(0, 60)` → `cutToWidth(..., 60)`.
- `packages/cli/test/table.test.ts` (new) — `displayWidth` for ASCII, CJK, and the three ways an
  emoji is built (`🚀`, `🛠️`, `👨‍💻`); `cutToWidth` at 40 columns for a zh title and an English one,
  at the exact boundary, and one column short of a whole emoji.
- `packages/cli/test/server-commands.test.ts` — two end-to-end tests through `penguin ls`: a zh
  title and a 70-character English one render with the state in the same column, and the state
  column lines up after a title whose emoji is 2, 3 or 5 UTF-16 units long.
- Counter-evidence: restoring `slice(0, 40)` in `ls.ts` turned the zh test red (40 zh characters,
  80 columns, versus the 20 that fit); dropping the emoji width rule turned the emoji tests and the
  table test red. Both were restored byte-identically.
- The browser-automation plugin's `browser tabs` title also took this cut upstream (same PR); this
  tree ships that plugin as a skill package without the CLI source, so there was nothing to change
  here.

## Compatibility

No interface, output-shape or stored-data change: every command keeps its columns and JSON form.
A long title or description is now shorter on screen exactly when it is wider than its column
budget, and a zh title stops at the same column an English one does.
