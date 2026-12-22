# a refused workspace overwrite keeps its reason in the confirmation

- **Date:** 2026-12-23
- **Type:** fix
- **Scope:** `web`

The Files panel's three overwrite confirmations — the upload that replaces same-name files, the
save that overwrites a file, and the conflict question for a file changed on disk — used to close
before the answer returned. When the write was refused, the reason landed above the listing or
under the editor header, behind the mask, and the confirmation itself looked as if the press did
nothing. The upload confirmation was the worse one: the picker had already let go of the files,
so closing it left nothing to retry with.

- Each confirmation now stays open on a refused write, with the sentence drawn inside it
  (`ConfirmModal`'s `refusal` slot), until the next attempt; the retry is the same button, and a
  written overwrite closes the confirmation.
- A `file_changed` answer still turns the ordinary save question into the conflict question; the
  conflict dialog's own overwrite refusal stays in that dialog.
- Tests: `editor-save-refusal.spec.mjs` and `editor-save-too-large.spec.mjs` now check the
  sentence in the confirmation; `workspace-overwrite-refusal.spec.mjs` drives the upload
  overwrite and the conflict overwrite against stubbed routes: a refused overwrite keeps its
  question and sentence past six seconds, the panel underneath does not carry the reason,
  cancelling and asking again gives a fresh question, and the retry lands.
- No API change, no new dependency, no new copy.
