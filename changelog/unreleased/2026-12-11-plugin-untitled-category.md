# A plugin group with no title in either language draws no empty category tag or filter option

- **Date:** 2026-12-11
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-11-plugin-untitled-category.zh.md)

The plugin library files its plugins under their group's title, picked through `localizedText`
(Chinese when the interface is Chinese and that half exists, English otherwise). A group whose
title is empty in both halves therefore files its plugins under `""`, and two places drew that
empty string as if it were a category: the card's tag line rendered an empty rounded pill, and
the filter column offered an option with no label (a checkbox, a blank gap and its count) —
picking it hid every row filed under a real category.

A library row whose category is empty or only blanks now carries no category at all. The card
draws no category tag for it, and the column offers no option for it; its payload kinds, its
state and the search box still find it as before. No interface or stored data changes.

## Details

- `packages/web/src/features/plugins/plugins-page.tsx` — `rowFacets` returns no categories for
  a library row whose category is blank, so `pluginFacets` counts none and `rowMatches` lets no
  category pick keep it; the card's tag line skips the category tag for the same reason.
- `packages/web/test/plugins-page.test.ts` — two tests: the column offers no option for such a
  row (a real category still counts once) while its kind and state still count; and the row
  survives the picks unless a category is picked.
- Counter-evidence, each rebuilt once: counting the empty category again turned both new tests
  red; skipping only the exact `""` (not blanks) turned the facet test red.
- Adjacent regression: the neighbouring plugin market browser specs (filters, narrow layout,
  English labels) and this file.
