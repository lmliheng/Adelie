# Many composer images go up one by one instead of one giant request

- **Date:** 2026-12-15
- **Type:** feat
- **Scope:** `web`, `server`

[中文版](2026-12-15-staged-composer-image-uploads.zh.md)

Sending a message with a batch of images used to put every picture into the task (or steering)
request as base64, so twenty photos made one multi-megabyte body that was slow to build and could
be refused whole by the request-size cap. Now each image is uploaded on its own to a new staging
route and the message only names the staged copies by id; the server resolves those ids back into
the same inline parts before validation, so everything downstream — the scratchpad, the model
request, the trace — is unchanged.

- **Staging route.** `POST /api/me/uploads?kind=image|file&name=…&type=…` takes the raw bytes,
  enforces the same per-file ceilings as inline parts, keeps the copy under the user's staging
  directory for 24 hours (at most 100 per user), and answers `{ uploadId, size }`; `DELETE
  /api/me/uploads/:uploadId` removes one. Staged copies a message consumed are deleted once the
  task or steer is accepted; a refused send keeps them for the retry.
- **Message references.** Task input parts may carry `{ type: "image_url", uploadId }` (or a
  staged file), and a steering message's `images` / `files` entries may hold `{ uploadId }`. The
  server resolves each reference into the data URL it stands for before the existing validation,
  counts the resolved bytes toward the per-message attachment total, and answers `upload_missing`
  for a copy that is gone or belongs to another user.
- **Image count limit.** One message carries at most 20 images: the composer refuses the excess
  when picked, the task and steer routes answer `400 too_many_images` past it, and `/api/me`
  advertises it as `uploadLimits.imageMaxCount`.
- **Older servers keep working.** When the staging route is missing (a server from before this
  change), the composer falls back to sending the images inline exactly as before.

## Details

- `packages/server/src/services/upload-staging.ts` — the staging store (user-hashed directories,
  streamed size cap, TTL sweep, `resolveTaskInput` / `resolveSteer`).
- `packages/server/src/http/routes/uploads.ts` — the `/api/me/uploads` route group, mounted under
  `packages/server/src/http/routes/me.ts`.
- `packages/server/src/http/routes/sessions.ts` — resolves staged references at the top of the
  task and steer routes and consumes them once accepted; `packages/server/src/api/types.ts` gains
  the reference shapes and `UploadLimits.imageMaxCount`.
- `packages/web/src/api/upload-staging.ts` — decodes a composer data URL to a `Blob` and uploads
  it (and discards on failure); `packages/web/src/features/chat/message-upload-progress.ts` stages
  a message's images before posting, on the machine that owns the Session, with the corner card
  tracking the bytes.
- `packages/web/src/features/chat/chat-input.tsx`, `attachment-refusal.ts`, `lib/strings*.ts` —
  the per-message image count refusal.
- Tests: `packages/server/test/upload-staging.test.ts` (8), `packages/web/test/upload-staging.test.ts`
  (9), six staging cases in `packages/web/test/message-upload-progress.test.ts` and two in
  `packages/web/test/attachment-refusal.test.ts`.
