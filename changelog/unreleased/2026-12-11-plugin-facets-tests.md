# The plugin market's filter column has unit tests for its counts and its matching — whole-page counts, any value within a group, every picked group must hold

- **Date:** 2026-12-11
- **Type:** test
- **Scope:** `web`

[中文](2026-12-11-plugin-facets-tests.zh.md)

The filter column's rules live in three pure functions (`rowFacets`, `pluginFacets`, `rowMatches`).
This package's vitest reached only the first one; the other two ran inside the page where only the
browser suite could observe them, and that suite pinned what a pick does to the lists, not what the
functions answer. Their own edge cases were one line of code away from silently wrong:

1. `pluginFacets` counts each category, kind and state once per row across the whole page, in
   first-seen order, and drops a value nothing carries instead of drawing an option at zero — a
   zero-count option could be picked and would empty both lists.
2. `rowMatches` lets a row through when any picked value of a group matches, but requires every
   picked group to hold; a published entry naming two categories stays when either is picked.
3. The search box reads a library row's name and all of its descriptions, and a shelf or module
   row's specifier, description and keywords — case-insensitively, with surrounding space ignored
   so a whitespace-only query means "no query".

Eight new tests pin all three, on fixtures built from the same card shapes the page receives.

## Details

- `packages/web/test/plugins-page.test.ts` — eight tests added (three for `pluginFacets`, five for
  `rowMatches`), no source change.
- Falsification, each mutation reverted before the next (the source file's sha256 was
  `d6bc8ccc…` before and after, byte-identical): within-group `some` → `every` turns "any picked
  value" red; dropping the query's `trim()` turns the whitespace-only case red; listing
  zero-count options turns the "no option at zero" case red; skipping the kinds check turns "every
  picked group" red.

## Compatibility

No interface or stored-data change; this adds unit tests only.
