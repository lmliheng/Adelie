# ModelScope authorization refusals speak the app's language

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-15-modelscope-auth-refusals-in-app-words.zh.md)

The Models page's ModelScope authorization dialog puts a failed start, status or retry through
the shared error-text mapping, but five of the bridge's codes (`modelscope_unreachable`,
`modelscope_rate_limited`, `modelscope_start_failed`, `modelscope_auth_not_retryable`,
`modelscope_auth_flow_used`) were missing from the dictionary, so a Chinese dialog showed the
server's English sentence.

- The dictionary gains those five codes in Chinese and English, each stating the situation and
  the next step; they follow the same wording split as the Penguin Go relay's codes.
- Tests: `api-error-text.test.ts`'s authorization block now covers them in both locales.
- No API change, no new dependency, nothing structural beyond the copy.
