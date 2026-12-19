# a refused process action says why in the details card, not in a toast

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

The Session details card lists background processes with Stop on running rows, Remove on exited
ones and "Clear exited" on the heading. When any of those writes was refused, only a toast that
disappeared after a few seconds said so while the list stayed as it was.

- A new `processActionRefused` helper turns the error into the app's own sentence via
  `refusalText`, saying which of Stop / Remove / Clear failed and that the list is unchanged.
- `chat-page.tsx` keeps that sentence at the bottom of the details card until the next attempt
  or a Session switch; stale-status answers (404 / 409) are still swallowed since the refresh
  already shows the truth.
- Tests: `process-list.test.ts` covers the three actions, both locales, a locally raised
  sentence, and the generic fallback.
- No API change, no new dependency.
