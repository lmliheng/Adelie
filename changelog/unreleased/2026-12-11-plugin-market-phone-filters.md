# The plugin market's filters fold behind a toggle on a phone and open between the search box and the lists

- **Date:** 2026-12-11
- **Type:** feat
- **Scope:** `web`

[中文](2026-12-11-plugin-market-phone-filters.zh.md)

At a phone width the filter column used to sit under both lists: reaching it meant scrolling
past every row, and once there it pushed the results further away. It is now a toggle beside the
search box — "Filters", with the number of picks while any are in effect — that opens the same
options as a panel between the search box and the first list row. Folding it back keeps the
chosen filters and the narrowed lists; the panel is a block in the page's own column, not a
floating layer over the lists.

Desktop is unchanged: from `md` up the toggle is gone and the panel is the always-visible column
beside the lists, sticking to the top of the scroll area.

## Details

- `packages/web/src/features/plugins/plugins-page.tsx` — the page's grid becomes a flex column
  on phones and a two-column grid (`md:grid`) from `md` up; the filter panel is `hidden
  md:block` until the toggle opens it, and its placement comes from explicit grid rows/columns
  on desktop (search, lists in the first column; filters spanning both rows in the second).
- `packages/web/src/lib/strings.ts` / `strings-en.ts` — `filterToggle` and
  `filterToggleCount(n)` ("筛选" / "筛选（N）", "Filters" / "Filters (N)").
- `packages/web/e2e/plugin-market-narrow.spec.mjs` — the phone test now asserts the folded
  default, the toggle's `aria-expanded` and count, the panel opening above the first list row
  and flush with the search box, a pick narrowing both lists, and folding back keeping them.

## Compatibility

No interface or stored-data change.
