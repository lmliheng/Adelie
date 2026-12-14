# Session history load failures say why in the app's words

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `chat`

[中文版](2026-12-14-session-history-refusal.zh.md)

When the history read for a Session was refused (the Session is gone, the server refused the
request, or a server error came back), the transcript area printed `Failed to load history：
<server's English message>`. In the Chinese UI that left the server's English sentence in the
place that was supposed to say what happened, and the scroll-up backfill kept the same raw
English reason in `older.error`.

Both places now use `refusalText(err)`, the rule every other refusal in the app follows: an
answer the server gave is phrased by its error code in the reader's language, a condition the
page itself raised keeps its own sentence, and an unmapped code still falls back to the
server's message.

## Details

- `packages/web/src/lib/omni/stream-controller.ts` — the initial load and the scroll-up
  backfill store `refusalText(e)` instead of `e.message`.
- Tests: two unit tests in `packages/web/test/stream-controller.test.ts` covering a server
  refusal on the initial load and on a backfill in both locales.
