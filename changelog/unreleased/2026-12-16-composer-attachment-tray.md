# Composer images start uploading as soon as they are picked: a tile, its progress, and a retry

- **Date:** 2026-12-16
- **Type:** feat
- **Scope:** `web`

[中文版](2026-12-16-composer-attachment-tray.zh.md)

Picking a batch of images no longer waits for the send button to do any work. Each image becomes a
tile at once, is decoded and normalized on a worker (at most two at a time, so the page stays
responsive), and is uploaded on its own over HTTP as raw bytes to the staging route. The tile says
whether it is processing, how much of the upload has gone out, or why it failed — and clicking a
failed one retries it. The message only names the staged copies by upload id, so the send itself
stays tiny.

- **Worker and normalization.** `lib/attachment-tray` decodes each image with `createImageBitmap`
  on an `OffscreenCanvas` worker (falling back to the page when no worker is available), keeps
  the copy at most 2000px on its long edge and around 1.5MB, and sends an image already inside
  both bounds byte for byte. Picked originals past 50MB are refused before opening.
- **Per-image status and retry.** The composer shows processing, upload progress and a failure
  reason on each tile; a failed upload retries on click. Sending while an image is still uploading
  or failed says so instead of silently dropping it.
- **One upload per image.** Once uploaded, a message names an image by `{ uploadId }`. A hand-off,
  a draft moved to another machine, or a server without staging falls back to an inline data URL.
- **File attachments keep their own route.** Files still use this fork's direct / chunked uploads:
  small files inline, 2MB and over straight to the Session scratchpad, 8MB and over in parallel
  slices, with the upload progress card on send. That keeps a large file from being turned into
  base64 again on the server.

## Details

- `packages/web/src/lib/attachment-tray/` — the image tray store (`tray.ts`), image worker and plan
  (`image-plan.ts`, `image-process.ts`, `image-worker.ts`, `prepare-image.ts`), and the XHR
  staging upload (`stage-upload.ts`).
- `packages/web/src/features/chat/chat-input.tsx` — the composer now uses the tray for images;
  sends and steers name images by upload id, and recalled images are restored into the tray. File
  chips and the `ComposerFile` path are unchanged.
- `packages/web/src/features/chat/attachment-refusal.ts`, `packages/web/src/lib/strings*.ts` —
  the image-count and upload-state wording, in Chinese and English.
- `packages/web/src/features/chat/chat-page.tsx` — steering passes the staged image shapes through;
  files are still resolved to scratchpad paths first.
- Tests: `packages/web/test/attachment-tray.test.ts`, `packages/web/test/image-plan.test.ts`, plus
  the tray overflow refusal case in `attachment-refusal.test.ts`; the image source ceiling in
  `e2e/attachment-refusal.spec.mjs` is now 50MB.
