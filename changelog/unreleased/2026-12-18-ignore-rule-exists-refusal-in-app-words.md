# the duplicate ignore-rule refusal speaks the app's own language

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

Adding an ignore rule from the cost center's error panel (`POST /api/projects/:p/usage/errors/ignores`)
that duplicates an existing one (same source, code and message fragment) answers 409
`ignore_rule_exists`. The server's sentence is English-only (`This Project already ignores [http]
auth.`), and the ignore dialog shows it through `apiErrorText`, which had no entry for that code —
so a Chinese dialog printed the English sentence.

- Both dictionaries now carry `ignore_rule_exists`: the app says the rule already exists and points
  to the Ignored view instead of repeating the server's words.
- Tests: `api-error-text.test.ts` asserts the sentence is localized in both locales and does not
  fall back to the wire message.
- No API change, no new dependency.
