# The plugin market's list page is in the browser suite in English — both section heads, the filter column, the search box, the module rows and the verbs on every row shape

- **Date:** 2026-12-10
- **Type:** test
- **Scope:** `web`

[中文](2026-12-10-plugin-market-labels-en.zh.md)

The plugin market's list page (`/plugins`) had browser coverage for its refusals but none for its
English half. Its copy comes from the app's dictionaries, and this package's vitest has no DOM, so
a label missing from the English dictionary — or a verb still glued to the Chinese one — would only
be caught by a browser.

The page is also where four row shapes meet, each with its own English verbs:

1. **The section heads and the filter column** — "Installed plugins (n)" / "Available (n)", the
   directory line, and "Categories" / "Contains" / "Status".
2. **The search box** — its placeholder, and a query matching an English description, whose empty
   result is the page's own sentence ("No plugin matches that.") rather than a silent list.
3. **A module plugin the Project asks for** (running, with Remove) **and one it does not** (not
   installed, with Install), plus a published entry the build does not carry ("Add to the library").
4. **The verbs** — the module row's Install opens the English confirmation ("Install <spec>?" /
   "Agent runs in progress in every Project will be stopped."), and a library card's per-Agent
   button reads "Install to <agent>".

Two tests: ① in English, the section heads, directory line, search placeholder, filter column,
every row shape and its verbs are in English, and none of the Chinese lines appears; ② a query
reaches the English description (only the matching module row stays), a query matching nothing
draws the page's sentence, clearing brings the rows back, and the module install verb asks in
English — cancelling it sends nothing.

## Details

- `packages/web/e2e/plugin-market-labels-en.spec.mjs` — new: two tests. The library listing, the
  registry index, the directory line and the Project's deployment are served by `page.route` (the
  real ones depend on which plugins the machine ships), shaped exactly like the server's
  `PluginLibraryResponse` / `PluginIndexResponse` / `PluginDirectoryResponse` /
  `InstalledPluginsResponse`; the page, login, Agents, model and data root are real.
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte:
  the section heads written in Chinese turn both tests red (one on the head's name, one on the
  no-Chinese check); the search placeholder and the install verb written in Chinese turn both red
  (one on the search box, one on the verb and its confirmation).
- Adjacent regression: this file's 2 plus 11 other plugin specs across the market, cards, dialogs
  and the settings page — **25 passed**.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
