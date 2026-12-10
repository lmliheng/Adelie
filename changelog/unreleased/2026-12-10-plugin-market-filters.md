# The plugin market's filter column is in the browser suite — a pick narrows both lists, counts stay whole-page, and Clear puts everything back

- **Date:** 2026-12-10
- **Type:** test
- **Scope:** `web`

[中文](2026-12-10-plugin-market-filters.zh.md)

The filter column beside the plugin lists has three groups — category, what a plugin carries, what
it is here — plus a Clear that also empties the search box. Its rules live in three pure functions
(`rowFacets`, `pluginFacets`, `rowMatches`) and in the wiring around them; this package's vitest
reaches the first one and has no DOM, so "a pick does not narrow the lists", "the counts follow the
pick", "a second value in the same facet does not widen" and "Clear leaves the lists folded" are
all invisible to it. `plugin-market-labels-en.spec.mjs` already reads the column's labels in
English; this spec asks what a pick does.

Three tests:

1. Picking `sandbox` leaves exactly the two sandbox rows, one in each list; both lists unfold on
   the pick (Installed starts folded) while the option's count stays `2` and the other categories
   keep theirs.
2. Status `Running` leaves the one running module and the offerable list disappears; adding
   `Modules` keeps it; a second status (`Available`) widens within the facet and brings the
   offerable modules back, while `Modules` keeps the skill-only library card out; dropping
   `Running` then removes the installed module.
3. A query and a pick that match nothing draw the page's own sentence; Clear empties the query
   too, brings every row back, hides itself, and each list returns to its starting fold.

## Details

- `packages/web/e2e/plugin-market-filters.spec.mjs` — new: three tests. The library, registry,
  directory and deployment reads are served by `page.route` in the server's own response shapes;
  the per-Agent skill list is stubbed so exactly one library plugin files as installed. The page,
  login, Agents, model and data root are real.
- Adjacent regression: this file's 3 plus the neighbouring plugin specs (market labels, cards,
  dialogs, detail page, refusals).

## Compatibility

No interface or stored-data change; this adds a browser spec only.
