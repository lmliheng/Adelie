# Plugin deployment refusals speak the app's own language

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-17-plugin-deployment-refusals-in-app-words.zh.md)

A Project's plugin deployment (`/api/projects/:p/plugins/installed`) answers 400
`plugin_not_shipped` when a request names a plugin that does not ship with this build, and 400
`invalid_plugins_file` when the Project's plugin table cannot be read (for example a damaged
`.project_config.toml`). The Plugins page's install confirmation and the sandbox card's install
prompt show both through `apiErrorText` / `refusalText`, and the dictionary had neither code, so
a Chinese screen printed the server's English sentence (with the package name or the parse error
inside).

- Added `plugin_not_shipped` and `invalid_plugins_file` to the Chinese and English dictionaries:
  each says the situation and the next step without echoing internal paths or parse errors.
- Tests: `api-error-text.test.ts` covers both codes in both locales; `sandbox-backend-refusal.test.ts`
  pins that a refused install request is read through its code's localized sentence.
- No API change, no new dependency.
