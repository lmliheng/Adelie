# Organization and channel refusals speak the app's language

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-15-organization-refusals-in-app-words.zh.md)

The organization service and its channel, ticket and handbook routes answer with codes that the
channel dialogs, the channel composer, and the employee / ticket / handbook pages show through
the shared error-text mapping. Twelve of those codes were missing from the dictionary, so a
Chinese page printed the server's English sentence — including an archived channel refusing the
composer's message, a duplicate channel id, a non-member mention, and an invalid ticket owner.

- The dictionary gains those twelve codes in Chinese and English, each stating the situation and
  the next step: `channel_not_found`, `channel_exists`, `channel_archived`, `not_a_member`,
  `mention_not_member`, `invalid_principal`, `not_employee_session`, `not_ticket_owner`,
  `all_hands_immutable`, `slug_required`, `invalid_workspace` and `invalid_path`.
- Tests: `api-error-text.test.ts` gets an organization block covering all twelve in both locales;
  the channel refusal unit tests and `channel-send-refusal.spec.mjs` now expect the localized
  sentence where they pinned the old English fallback.
- No API change, no new dependency, nothing structural beyond the copy.
