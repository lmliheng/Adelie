# Command-policy save refusals speak the app's own language

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-16-command-policy-refusals-in-app-words.zh.md)

The security-policy page in Project settings PUTs the whole `[command_policy]` block at once. The
server rejects a bad rule list, an uncompilable rule pattern or a non-boolean switch with 400
`invalid_rules` / `invalid_rule_pattern` / `invalid_enabled`, whose English bodies carry the route's
ceilings or the rule's name. The page shows them through `commandPolicySaveRefused` → `refusalText`,
but the dictionary had no sentences for these three codes, so a Chinese screen printed the server's
English.

- Added `invalid_rules` / `invalid_rule_pattern` / `invalid_enabled` to both dictionaries. The rule
  editor already validates the regex locally and mirrors the route's count and length ceilings, so
  these three lines are a backstop.
- Tests: `api-error-text.test.ts` covers the three codes in both locales;
  `command-policy-save-refusal.test.ts` pins the refusal slot reading the app's own words, and the
  existing "a refused rule-list edit does not claim the switch moved" case now uses an unmapped code.
- No API change, no new dependency, nothing structural beyond the new copy.
