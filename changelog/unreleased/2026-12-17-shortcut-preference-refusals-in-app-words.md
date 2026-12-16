# Keyboard-shortcut and draft-shortcut save refusals speak the app's own language

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-17-shortcut-preference-refusals-in-app-words.zh.md)

`PUT /api/me/prefs` validates the account's `keybindings` and `draftShortcuts` documents with 400
`invalid_keybindings` / `invalid_draft_shortcuts`. The Shortcuts page shows a refused save through
`refusalText` and the draft screen's shortcut editor through `apiErrorText`; the dictionary had
neither code, so a Chinese screen printed the server's English line with internal field names
(`keybindings.linux.…`).

- Added `invalid_keybindings` / `invalid_draft_shortcuts` to both dictionaries. Both editors
  already validate the same rules locally and mirror the server's count and length ceilings, so
  these two sentences are a backstop and carry no detail the page does not show.
- Tests: `api-error-text.test.ts` covers the two codes in both locales;
  `shortcut-save-failure.test.ts` pins the Shortcuts page sentence taking the localized words
  instead of the server's field names.
- No API change, no new dependency, nothing structural beyond the new copy.
