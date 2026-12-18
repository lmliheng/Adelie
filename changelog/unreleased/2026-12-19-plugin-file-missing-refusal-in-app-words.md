# a plugin file that is no longer in the package speaks the app's own language

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

Translating a plugin's Markdown file (`POST /api/plugins/:plugin/translate`) answers 404
`unknown_file` when the file the reader opened is no longer part of the plugin package (the
library is re-read from disk on every request, so an update can drop it). The server's sentence
is English-only (`File is not part of the plugin: skills/demo/guide.md`), and the plugin detail's
translation pane shows it through `pluginTranslationErrorText` → `apiErrorText`, which had no
entry for that code — so a Chinese pane printed `翻译失败：File is not part of the plugin: …`.

- Both dictionaries now carry `unknown_file`: the app says the file has left the plugin (it may
  just have been updated) and that reopening the details and picking the file again is the retry.
- Tests: `api-error-text.test.ts` asserts the sentence is localized in both locales and does not
  fall back to the wire message; `plugin-translation.test.ts` pins the wrapped pane sentence.
- No API change, no new dependency.
