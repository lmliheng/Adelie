# a refused "Allow access" says why in the refused-folder box, not in a toast

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

In the Workspace finder, a folder macOS refused shows a box with "Allow access", which asks the
desktop shell to read it in the app's own name. When that request itself failed (other than the
two codes that turn the box into the browser-tab explanation), only a toast that disappeared
after a few seconds said so while the box stayed looking untouched.

- A new `accessAskRefused` helper turns the error into the app's own sentence via `refusalText`,
  saying the folder is still unreadable.
- `workspace-finder.tsx` keeps that sentence inside the refused-folder box, beside the button
  that asked, until the next attempt or another listing read; the box and its buttons stay up.
- Tests: `workspace-finder.test.ts` covers both locales, a locally raised sentence, and the
  generic fallback; `finder-access-refusal.spec.mjs` stages the macOS desktop-shell box and
  proves the sentence outlives a toast and clears when a retry is granted.
- No API change, no new dependency.
