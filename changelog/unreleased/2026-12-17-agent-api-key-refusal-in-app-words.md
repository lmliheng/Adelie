# Agent API key deletion refusals speak the app's own language

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-17-agent-api-key-refusal-in-app-words.zh.md)

Deleting an Agent API key (`DELETE …/api/keys/:keyId`) answers 404 `key_not_found` when the key
is already gone — deleted in another tab, or from a list that went stale. The API tab's delete
confirmation shows the refusal through `apiErrorText`, and the dictionary had no `key_not_found`,
so a Chinese screen printed the server's English sentence ("This Agent has no key with that id.").

- Added `key_not_found` to the Chinese and English dictionaries: it says this Agent no longer has
  the key and points at closing the dialog and reloading the page for the current list.
- Tests: `api-error-text.test.ts` covers the code in both locales; `agent-api-tab.test.ts` pins
  that a refused delete hands on the localized sentence rather than the wire line.
- No API change, no new dependency.
