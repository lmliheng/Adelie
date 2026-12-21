# a refused channel unarchive keeps its reason under the header

- **Date:** 2026-12-21
- **Type:** fix
- **Scope:** `web`

Picking "Unarchive" from a channel header's menu closes the menu on the click. When that write
was refused, the only notice was a toast that dismissed itself after six seconds, while the
channel stayed archived and the menu row looked as though it had not been pressed.

- A refusal now stays directly under the channel header (`role="alert"`), reading "The channel
  could not be unarchived: <reason>", until the next attempt or a channel switch.
- The new `unarchiveRefused` helper reads the reason through the app-wide `refusalText` rule, so
  server codes show their localized sentence instead of the English original; a successful retry
  clears the line.
- Tests: `channel-unarchive-refusal.test.ts` covers a server code, a locally raised sentence, the
  empty fallback and English; `channel-refusal.spec.mjs` gains a fourth test that archives the
  channel through the API, fails the unarchive PATCH once, checks the sentence sits under the
  header past seven seconds with an empty notification area, and clears it once a retry
  unarchives the channel on the server.
- No API change, no new dependency.
