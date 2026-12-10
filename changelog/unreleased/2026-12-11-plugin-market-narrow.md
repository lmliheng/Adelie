# The plugin market's filter column at a phone width is in the browser suite — under the lists, in their column, scrolling with the page, while desktop keeps it beside and sticky

- **Date:** 2026-12-11
- **Type:** test
- **Scope:** `web`

[中文](2026-12-11-plugin-market-narrow.zh.md)

The filter column's placement is one media query away from the desktop one: the lists and the
column are a grid only from `md` up (`md:grid md:grid-cols-[…]`), and the column is sticky only
from `md` up (`md:sticky md:top-0 md:self-start`). Every other plugin spec runs at the suite's
default width, where both are in effect, so a breakpoint that stops applying — the column staying
beside the lists on a phone and squeezing them, or sticking to the top of a phone viewport and
covering the lists as they scroll under it — was invisible to the suite.

Two tests:

1. At 390 px the column's top is below the last row (not above the lists), its left edge is flush
   with the search box's (the same column, not a second one), and its computed position is
   `static`; the page's own scroll area moves it down by exactly the scrolled distance; a pick
   still narrows both lists at this width.
2. At desktop width the column's left edge is past the search box's right edge and its top is on
   the search box's line, its computed position is `sticky`, and the lists scroll away under it
   while it stays at the top of the scroll area.

## Details

- `packages/web/e2e/plugin-market-narrow.spec.mjs` — new: two tests. The library, registry,
  directory and deployment reads are served by `page.route` in the server's own response shapes,
  as in `plugin-market-filters.spec.mjs`; the page, login, Agents, model and data root are real.
- Counter-evidence, each rebuilt once: dropping the grid classes turned test 2 red (column at
  the search box's left edge); making the column sticky at every width turned test 1 red
  (`position` was `sticky`).
- Adjacent regression: this file's 2 plus the neighbouring plugin market specs.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
