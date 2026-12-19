# an admin-only rollback speaks the app's own language

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

The Harness history overlay is open to every signed-in user from the command palette, and its
Roll back button is shown as usual. Pressing it sends `POST /api/version/history/rollback`,
which answers 403 `forbidden` with the English sentence `Rollback is admin-only.` for a
non-admin (the same code the `/api/hmr/*` upgrade routes answer). The overlay shows the refusal
through `refusalText` → `apiErrorText`, which had no entry for `forbidden` — so a Chinese screen
printed the English wire sentence.

- Both dictionaries now carry `forbidden`: the app says the action is for admins and that an
  admin has to perform it.
- Tests: `api-error-text.test.ts` asserts the sentence is localized in both locales and does not
  fall back to the wire message.
- No API change, no new dependency.
