# Session refusals speak the app's own language

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-18-session-refusal-in-app-words.zh.md)

Creating a Session (`POST /api/projects/:p/agents/:a/sessions`) answers 400
`session_create_failed` when core refuses the model or Workspace, and recovering one answers 409
`session_unrecoverable` when its Trace or the configuration it refers to is gone. Both collapse
core's errors into a code, so the concrete cause (which Model, which Workspace, which record)
lives only in the server's English sentence — and the dictionary had no line for either code, so a
Chinese screen printed that sentence alone.

- Added `session_create_failed` and `session_unrecoverable` to the Chinese and English dictionaries.
- `apiErrorText` now keeps the server's sentence after the localized lead as `errors.detailNote`
  ("The server said: …") for these two codes, instead of dropping the cause.
- Tests: `api-error-text.test.ts` covers both codes in both locales; `first-send-refusal.test.ts`
  and `message-send-refusal.test.ts` pin the lead-plus-note sentence in the draft and composer
  refusal slots.
- No API change, no new dependency.
