# a plugin translation with a missing default model speaks the app's own language

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

The plugin detail's on-demand translation streams its errors as SSE `error` events. When the
Project's default model points at an entry its model list no longer has,
`ProjectConfigService.completeText` answers `{ code: "no_model", message: "The default model
<provider>/<id> is not in this Project's model list." }`. The translation pane showed that
through `pluginTranslationErrorText` → `apiErrorText`, which mapped only the older
`no_translation_model` / `no_default_model` codes — so a Chinese screen printed the English wire
sentence under `翻译失败：`.

- Both dictionaries carry `plugins.translateDefaultMissing`: the app says the project's default
  model is not in its model list and points at Settings › Models.
- `pluginTranslationErrorText` maps the stream's `no_model` to that sentence, without the
  translate-failed prefix (it is a configuration state, like the missing translation model).
- Tests: `plugin-translation.test.ts` asserts the sentence in both locales and that the wire
  text does not reach the user.
- No API change, no new dependency.
