# Messaging channel refusals speak the app's language

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-16-messaging-channel-refusals-in-app-words.zh.md)

The messaging binding card and both scan-to-connect cards show a refused save, test-connection,
toggle or test-message through the shared error-text mapping. The dictionary had sentences only
for Feishu and Telegram, so the QQ, WeChat and email channels printed the server's English line
for their remaining codes: a missing binding or chat, a failed test message, a missing credential,
and a failed or expired scan.

- The dictionary gains sixteen codes in Chinese and English: `qq_not_bound`, `qq_no_chat`,
  `qq_send_failed`, `qq_secret_required`, `qq_scan_failed`, `qq_scan_task_unknown`; the six
  WeChat codes (`wechat_not_bound`, `wechat_no_chat`, `wechat_send_failed`,
  `wechat_token_required`, `wechat_scan_failed`, `wechat_scan_task_unknown`); and the four email
  codes (`email_not_bound`, `email_no_chat`, `email_send_failed`, `email_auth_code_required`).
  `*_send_failed` stays a fallback only — when the platform's own detail is present, the
  test-message line still shows that detail.
- Tests: `api-error-text.test.ts` gets a messaging block covering all sixteen in both locales;
  the QQ and WeChat scan-step tests and the test-message refusal test now expect the localized
  sentence where they pinned the English fallback or the empty-detail outcome.
- No API change, no new dependency, nothing structural beyond the copy.
