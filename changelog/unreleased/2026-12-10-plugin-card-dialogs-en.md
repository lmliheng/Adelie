# The plugin card's detail and manage-installs dialogs are in the browser suite in English — title, metadata, the hooks group, the file tree, and the install/uninstall verbs

- **Date:** 2026-12-10
- **Type:** test
- **Scope:** `web`

[中文](2026-12-10-plugin-card-dialogs-en.zh.md)

Both dialogs a plugin card opens — its detail Modal and its manage-installs Modal — are built from
the app's dictionaries, and this package's vitest has no DOM: a label missing from the English half,
or a verb still glued to the Chinese one, would only be caught by a browser. Each dialog also
carries behavior written nowhere but in comments:

1. **The detail Modal's groups come from the files response's paths** — one directory per skill,
   SKILL.md leading it, and the hook package's scripts under a group named by the dictionary
   (`Hooks`), the one label here that has to be translated. The first file of the first group opens
   on arrival (frontmatter stripped), and the card's own metadata line is repeated under the title.
2. **"View market entry" is drawn only when the shelf has an entry** for this plugin's package, and
   it points at the entry's whole specifier — no entry, no link rather than a broken one.
3. **Install from a row is one request with no question**, and a write that moves the Agent the page
   works with closes the list; **uninstall asks first**, and cancelling sends nothing and leaves the
   row where it was.

Two tests: ① in English, the detail Modal's title, full description, metadata line, hook points,
the `Hooks` group, the `File tree` label, the market link and the auto-opened preview all read
English, and none of the Chinese lines appears; ② the manage-installs Modal's title and per-Agent
verbs read English through the full cycle — an "Install" row sends one request and closes the list,
the reopened list shows the same row as "Installed", and clicking it opens the English uninstall
question, whose cancel sends nothing and keeps the row.

## Details

- `packages/web/e2e/plugin-card-dialogs-en.spec.mjs` — new: two tests. The library listing, the
  registry index, the plugin's files and the per-Agent install snapshot are served by `page.route`
  (the real ones depend on which plugins the machine ships), shaped exactly like the server's
  `PluginLibraryResponse` / `PluginIndexResponse` / `PluginFilesResponse` /
  `AgentSkillsResponse` / `AgentHooksResponse`; the page, login, Agents, model and data root are
  real. The one install write is taken over too, so the fixture plugin never lands on the data root.
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte:
  the `Hooks` group label written in Chinese turns the first test red on that label; the
  manage-installs title written in Chinese turns the second red on the dialog's name.
- Adjacent regression: this file's 2 plus 12 other plugin specs across the market, detail page,
  cards, dialogs, import/export and refusals — **27 passed**.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
