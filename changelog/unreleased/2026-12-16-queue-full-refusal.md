# Full follow-up queue refusal speaks the app's language

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-16-queue-full-refusal.zh.md)

When a Session is busy, the Web App queues a new message as a follow-up (up to 16). Once the
queue is full the server answers 429 `queue_full`, with the Session id and count in its English
body; both the composer and the subagent panel show it through the shared error-text mapping,
but the dictionary had no sentence for that code, so a Chinese screen printed the server's
English line.

- The dictionary gains `queue_full` in Chinese and English.
- Tests: `api-error-text.test.ts` covers the code in both locales;
  `message-send-refusal.test.ts` checks the send-refusal slot takes the localized sentence.
- No API change, no new dependency, nothing structural beyond the copy.
