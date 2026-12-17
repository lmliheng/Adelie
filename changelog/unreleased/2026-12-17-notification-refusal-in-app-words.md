# Notification refusals speak the app's own language

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-17-notification-refusal-in-app-words.zh.md)

Marking a notice read (`POST /api/notifications/:id/read`) or an admin withdrawing one
(`DELETE /api/admin/notifications/:id`) answers 404 `notification_not_found` when that notice is
already gone (handled in another window, or just withdrawn). The inbox's failed mark and the admin
delete confirmation both show it through `apiErrorText`, and the dictionary had no line for that
code, so a Chinese screen printed the server's English sentence ("No notice … for this account.").

- Added `notification_not_found` to the Chinese and English dictionaries: the notice is gone, and
  reloading shows the current ones.
- Tests: `api-error-text.test.ts` covers the code in both locales; `notifications.test.ts` pins
  that a refused mark in the inbox is read through its code's localized sentence instead of the
  wire's English.
- No API change, no new dependency.
