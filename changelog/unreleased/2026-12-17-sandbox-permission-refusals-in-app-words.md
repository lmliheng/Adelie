# Session sandbox refusals speak the app's own language

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-17-sandbox-permission-refusals-in-app-words.zh.md)

Creating a Session or changing its permission pick (`PATCH /api/sessions/:id`) can answer two
sandbox codes — `sandbox_forbidden` for a non-admin loosening filesystem or network access past
the server's sandbox settings, `sandbox_unsupported` when no sandbox backend can limit the
network to localhost. The permission menu and the draft's first send display them through
`refusalText` / `apiErrorText`, and the dictionary had neither, so a Chinese screen printed the
server's English sentence (with `danger-full-access` / `localhost` in it).

- Added both codes to the Chinese and English dictionaries: one says an administrator is needed
  and points at a stricter pick, the other says this server has no such backend and points at
  another network option.
- Tests: `api-error-text.test.ts` covers both codes in both locales;
  `permission-refusal.test.ts` pins that a refused permission pick localizes `sandbox_forbidden`
  rather than showing the wire line.
- No API change, no new dependency.
