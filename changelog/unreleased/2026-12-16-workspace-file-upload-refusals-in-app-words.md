# Workspace file and upload refusals speak the app's language

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-16-workspace-file-upload-refusals-in-app-words.zh.md)

The Workspace files panel and the attachment upload routes show their refusals through the shared
error-text mapping. A directory that could not be read, a folder moved across filesystems, and the
upload / send codes for too many uploads, a missing or expired attachment, too many images,
an incomplete chunked upload and an oversized inline video had no sentence in the dictionary, so
a Chinese screen printed the server's English line.

- The dictionary gains eight codes in Chinese and English: `dir_read_failed`, `cross_device`,
  `too_many_uploads`, `upload_missing`, `too_many_images`, `upload_not_found`, `upload_incomplete`,
  and `video_too_large`.
- The three preview codes (`doc_legacy`, `preview_unavailable`, `docx_unreadable`) are
  deliberately left out: the Files panel already answers those with its own localized copy
  instead of the error-code mapping.
- Tests: `api-error-text.test.ts` gets a workspace/upload block covering all eight in both
  locales; `first-send-refusal.test.ts` also pins that the attachment codes from a refused send
  read the localized sentence instead of the wire message.
- No API change, no new dependency, nothing structural beyond the copy.
