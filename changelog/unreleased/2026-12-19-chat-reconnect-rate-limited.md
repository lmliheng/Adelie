# a rate-limited request says so on the retry line

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`, `cli`

Providers that answer 429 are classified as `rate_limited` on `request_end.error_code` (5.42),
separate from `network`. The web chat's reconnect hint and the CLI's retry line already named
`timeout` / `malformed` / `network` from the code but had no branch for `rate_limited`, so a
rate-limited request fell through to the generic "the request failed" wording.

- Both dictionaries (`packages/web/src/lib/strings.ts` / `strings-en.ts`) and the CLI's
  `reconnectLabel` (`packages/cli/src/i18n.ts`) now name a rate-limited request or exhausted
  quota instead.
- Tests: the web reconnect-string test and the CLI i18n test assert both languages.
- No API change, no new dependency.
