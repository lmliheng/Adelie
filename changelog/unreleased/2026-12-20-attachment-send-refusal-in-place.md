# a Send blocked by a failed upload keeps its reason above the card, not in a toast

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

With a staged image still in its upload-error state, pressing Send sends nothing: the failed tile
and its retry button stay exactly as they were in the card. Only a toast that disappeared after a
few seconds said why, so the screen afterwards looked as if Send had never been pressed.

- A new `failedUploadRefusal` helper returns the active language's "some attachments did not
  upload; retry or remove them before sending" sentence, or `null` when no upload is failed (the
  caller clears its slot with the same call).
- `chat-input.tsx` keeps that sentence above the card (`attachment-send-refusal`), drawn like the
  oversize refusal; it clears when the upload is retried successfully or the failed tile is
  removed, and the next Send answers for the state at that moment.
- Tests: `attachment-refusal.test.ts` covers the zero case and both locales;
  `attachment-send-refusal.spec.mjs` refuses staging at the route against the real server and
  checks the sentence outlives a toast, the send posts no task, retrying clears it and lets the
  same press send, and removing the failed image clears it.
- No API change, no new dependency, no new copy.
