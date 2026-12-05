# The Credits page entered the browser suite: six bundled faces under their licences, each licence folded beneath its row and opening into a capped, scrolling panel

- **Date:** 2026-12-06
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-06-credits-page.zh.md)

The Credits page is where the app honours the fonts' licences — MiSans's licence asks software that
uses the face to credit it wherever it runs — and it lists every face that ships with the package:
which themes name it by default, under which licence, the type's own project page and where the
file was packaged from, with the licence's full text folded beneath each row. The list comes from
the UI package's font metadata (`FONT_CREDITS`); the page's unit test renders it to static markup,
and this package's vitest has no DOM. Whether folding really only folds, whether the opener is a
real button, whether the opened text pushes the next font off the screen, or whether an ordinary
account sees something only an admin should, all had nothing to turn red.

Three browser tests now open this page the way a reader does. One: an ordinary account (no admin)
gets exactly the six faces, in the metadata's order; every row names a licence, only IBM Plex Sans
Condensed says no theme uses it by default, MiSans carries its own licence title, 「来源」 links to
the type's own project, and 「打包来源」 appears only where the two differ. Two: all six licence
texts are disclosures — a real button with `aria-expanded` / `aria-controls`, the panel kept in the
DOM and hidden at first; opening one expands it in place with that licence inside; a licence runs
to pages, so the panel caps its height and scrolls inside it while the other five stay folded; a
second click folds it again. Three: the theme library's credit at the bottom — Apache-2.0,
maintained by lmliheng — and its project link are both there.

## Details

- `packages/web/e2e/credits-page.spec.mjs` — new: three tests. Each account is unique to the run and
  is not an admin; its Project is given a model so the onboarding overlay does not cover the shell.
  The family names and their order are asserted literally: a face added or dropped should make this
  spec fail so the credit is looked at again rather than silently staying green.
- The cap is measured (panel height ≤ 256 px, `scrollHeight > clientHeight`), not inferred from a
  class name.
- No source, route, copy or reply-shape change.

## Compatibility

Nothing user-visible changed; the tests read the page the way a reader does.
