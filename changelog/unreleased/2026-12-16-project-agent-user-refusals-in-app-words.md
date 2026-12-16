# Project, agent and user management refusals speak the app's language

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-16-project-agent-user-refusals-in-app-words.zh.md)

Creating and deleting Projects, creating and deleting agents, and adding users show their
refusals through the shared error-text mapping (beside the field or in the confirm dialog's
refusal slot). Seven codes had no sentence in the dictionary, so a Chinese screen printed the
server's English line: `invalid_project_id`, `project_id_prefix_required`,
`cannot_delete_default_project`, `owner_required`, `invalid_agent_id`,
`cannot_delete_builtin_agent` and `invalid_user_id`.

- The dictionary gains all seven codes in Chinese and English.
- Tests: `api-error-text.test.ts` covers the seven codes in both locales.
- No API change, no new dependency, nothing structural beyond the copy.
