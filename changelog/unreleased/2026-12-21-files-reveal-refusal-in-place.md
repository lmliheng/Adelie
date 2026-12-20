# a refused Show in folder keeps its reason above the preview

- **Date:** 2026-12-21
- **Type:** fix
- **Scope:** `web`

In the Files panel, when "Show in folder" could not have the system file manager open the file's
directory, only a six-second toast said so; the preview, the file header and its button stayed
exactly as they were, as if the press had never happened.

- A refusal line now appears above the preview (`data-testid="files-reveal-refusal"`, the same
  place as a failed Edit or Save), keyed by the file's path; the next press clears the old sentence
  first and a successful reveal draws nothing.
- New copy `files.revealRefused` in both dictionaries; the new `revealInFolderRefused` helper reads
  the reason through the app-wide `refusalText` rule (`reveal_failed` maps to its localized
  sentence and never shows the server's English words).
- Tests: `reveal-in-folder-refusal.test.ts` covers a server code, a locally raised sentence, the
  empty fallback and English; `files-reveal-refusal.spec.mjs` patches the browser's session into
  the desktop shell's own window, stubs the reveal request against the real server, and checks the
  sentence stays above the preview with an empty notification area past seven seconds and clears
  on retry, with a second case pinning that the reason follows its own file.
- No API change, no new dependency.
