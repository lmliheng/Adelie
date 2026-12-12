# The settings rail reads its page names in full, in both languages

- **Date:** 2026-12-12
- **Type:** fix
- **Scope:** `ui`

[中文](2026-12-12-settings-rail-labels.zh.md)

The Settings dialog's left rail clips each page name to its row (`NavRow` truncates its label). The
English dictionary is the long one, and a row spends its padding and its glyph before the label
starts: the rail was 176px wide (`sm:w-44`), which left the label 107px, while "Keyboard shortcuts"
needs 129px. That page was therefore always shown with its tail replaced by an ellipsis — at every
width above the `sm` breakpoint, since the rail's width is fixed — and nothing offered the rest of
the name.

The rail is now 208px (`sm:w-52`), leaving the label 139px: the longest English entry fits with
room to spare, and so does every Chinese one. The rows also carry their label as a hint
(`data-tooltip`): the tooltip layer shows a hint only where the words are not already on screen, so
a name that ever outgrows the rail stays readable on hover instead of silently losing its tail.

## Details

- `packages/ui/src/components/overlays/paged-dialog/paged-dialog.tsx` — the rail's `sm:w-44` →
  `sm:w-52`, with the measurement in the comment; `NavRow` gets `tooltip={item.label}`.
- `packages/ui/test/paged-dialog.test.ts` — one new test pins that each row carries its page name as
  the hint.
- `packages/web/e2e/settings-rail-labels.spec.mjs` (new) — with the seeded administrator, opens
  Settings and asserts that no rail row's label is cut off (`scrollWidth <= clientWidth + 1`), in
  English and in Chinese, at 1280 and again with the dialog squeezed to the 640px breakpoint; it
  also pins the full 18-row rail and the two labels that make the case ("Keyboard shortcuts",
  "Company mode" / "快捷键").
- Counter-evidence: restoring `sm:w-44` (the hint kept) turned the English test red on exactly one
  row — `Keyboard shortcuts`, `client 107 / scroll 129` — while the Chinese test stayed green, and
  the byte-identical change put back made both pass again.
- Screenshots of the widened rail at 1280 and at 640 were inspected: no label cut, the pane beside
  it still layouts its rows without overflow, console free of errors.

## Compatibility

No interface, stored-data or copy change. Above `sm` the rail is 32px wider and the pane 32px
narrower (510px at a 1280 viewport, 350px at 640); below `sm` the rail remains the horizontal strip
it was.
