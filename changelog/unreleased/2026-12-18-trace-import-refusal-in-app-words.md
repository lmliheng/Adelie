# Trace-import refusals speak the app's own language

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

Importing a Trace in Settings (`POST /api/projects/:p/agents/:a/traces/import`) answers 400
`invalid_trace` for a dozen concrete causes — the file is not valid JSONL, its first record is not
`session_meta`, the session id is invalid, the bundle's shard version / count / order is wrong, a
shard belongs to another Session, and so on — and only the server's English sentence says which
one (sometimes naming "Shard 3 of 7" or the expected and actual shard numbers). The dictionary had
only a vague "This file is not a valid Trace file." for that code, dropping the cause entirely.

- Both dictionaries now give `invalid_trace` a lead that states the situation and next step.
- `apiErrorText` now keeps the server's sentence after the localized lead as `errors.detailNote`
  ("The server said: …") for this code too, so which part is wrong stays visible.
- Tests: `api-error-text.test.ts` covers the lead-plus-note sentence and the empty-message case in
  both locales; the `trace-import-refusal` e2e adds a malformed-file refusal and pins the localized
  lead and the server's note in the import row.
- No API change, no new dependency.
