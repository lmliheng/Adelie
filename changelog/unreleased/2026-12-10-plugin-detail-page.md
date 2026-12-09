# The plugin detail page is in the browser suite — the whole scoped specifier reaches the page, a missing readme is not an error, and not-found and a failed read each have their own sentence

- **Date:** 2026-12-10
- **Type:** test
- **Scope:** `web`

[中文](2026-12-10-plugin-detail-page.zh.md)

The plugin detail page (`/plugins/registry/*`) had no browser coverage at all, while three of its
rules live only in comments and this package's vitest has no DOM:

1. **The specifier is the page's identity, and a scoped name carries a slash of its own**
   (`@demo/kit`). It reaches the page whole through the route's splat; an implementation that split
   it would look up `@demo` and then say the plugin does not exist.
2. **"A missing readme is not a page error"**: when the index found the entry but the readme is
   null, the metadata above it is still worth showing — the page must say "this plugin has no
   documentation yet" quietly below it, with no error line and no retry. A failed index read is the
   page's error: it gets the reason and a Retry.
3. **Every sentence on the page comes from the active language's dictionary**; an English reader
   must not run into Chinese on this page.

Three tests: ① in English, `@demo/kit` — the tab title and the level-one heading are the whole
specifier, and the version, description, back link, the copy control's hover text, the license /
authors / repository / homepage facts, the keywords, the install hint and the Documentation
section are all there; the readme renders as Markdown (its heading and bold run); the repository
link opens isolated (`target="_blank"` with `rel`); the readme was fetched under the whole
specifier; no Chinese label appears. ② A null readme leaves the facts in place with the quiet
line and no Retry; a specifier the index does not carry says "No such plugin.", and the tab title
still carries that specifier. ③ A failing index read draws the reason (the `internal` sentence)
and a Retry; after the retry's second read the entry renders.

## Details

- `packages/web/e2e/plugin-detail-page.spec.mjs` — new: three tests. The index and the readme are
  served by `page.route` (the real registry's contents belong to whichever machine runs the
  suite), shaped exactly like the server's `PluginIndexEntry` / `PluginReadmeResponse`; the page
  itself, the login, the model and the data root are real.
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte:
  splitting the specifier turns all three red (the page looks up `@demo`); a hard-coded Chinese
  license label turns the first red on an English label; drawing "readme is null" as "No such
  plugin." turns the second red on the quiet line.
- Adjacent regression: this file's 3 plus 10 other plugin specs across the plugins page and
  settings — **23 passed**.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
