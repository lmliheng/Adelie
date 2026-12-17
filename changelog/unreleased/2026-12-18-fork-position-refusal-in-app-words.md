# Fork-position refusals speak the app's own language

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-18-fork-position-refusal-in-app-words.zh.md)

Forking a chat from one reply (`POST /api/sessions/:id/fork`) answers 400
`invalid_fork_position` when the picked position is no longer a completed Task boundary.
`forkSessionTrace` in `services/trace-service.ts` throws that one code for nine concrete causes
(the reply is gone, is not the final assistant reply, sits in a compaction summary, belongs to an
incomplete request, has not completed yet, the Trace has no metadata, …) and only the server's
English sentence says which one. The reply footer's fork dialog shows the refusal through
`refusalText`, and the dictionary had no line for that code, so a Chinese screen printed the
English sentence alone.

- Added `invalid_fork_position` to the Chinese and English dictionaries.
- `apiErrorText` now keeps the server's sentence after the localized lead as `errors.detailNote`
  ("The server said: …") for this code too.
- Tests: `api-error-text.test.ts` covers the lead-plus-note sentence and the empty-message case in
  both locales; the `session-fork` e2e also pins the localized lead in the dialog.
- No API change, no new dependency.
