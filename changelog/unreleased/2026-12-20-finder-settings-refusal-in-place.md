# a refused "Open System Settings" says why in the refused-folder box, not in a toast

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

In the Workspace finder's refused-folder box, "Open System Settings" asks the desktop shell to
open the Privacy & Security pane. When that request failed, only a toast that disappeared after
a few seconds said so while the box stayed looking untouched.

- A new `openSettingsRefused` helper turns the error into the app's own sentence via
  `refusalText`, saying the folder still has to be allowed by hand.
- `workspace-finder.tsx` keeps that sentence inside the refused-folder box, beside the buttons
  that stay up, until the next attempt or another listing read; the refusal slot is shared with
  "Allow access" and its element is now `finder-box-refusal`.
- Tests: `workspace-finder.test.ts` covers both locales, a locally raised sentence, and the
  generic fallback; `finder-settings-refusal.spec.mjs` stages the macOS desktop-shell box and
  proves the sentence outlives a toast and clears when the shell accepts the request.
- No API change, no new dependency.
