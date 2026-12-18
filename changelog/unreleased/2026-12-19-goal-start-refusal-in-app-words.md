# a goal mode start that the plugin could not compose speaks the app's own language

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

Sending in goal mode (`POST /api/sessions/:id/tasks` with `goal`) answers 500
`goal_start_failed` when the goal plugin's `user_prompt` hook gives no round-1 context (the goal
plugin is installed, but its hook returned nothing to send). The server's sentence is
English-only (`The goal plugin's user_prompt hook gave no round-1 context.`), and the send is
shown above the composer through `sendRefusalLine` → `apiErrorText`, which had no entry for that
code — so a Chinese screen printed the English wire sentence.

- Both dictionaries now carry `goal_start_failed`: the app says goal mode could not start because
  the goal plugin gave no round-1 content, and that checking the plugin and switching its hook
  package on is the retry.
- Tests: `api-error-text.test.ts` asserts the sentence is localized in both locales and does not
  fall back to the wire message; `message-send-refusal.test.ts` pins the composer refusal line.
- No API change, no new dependency.
