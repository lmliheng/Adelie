# ssh host refusals speak the app's own language

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

Saving an ssh host in the Machines page (`POST/PUT /api/projects/:p/machines/ssh-hosts`) answers
400 `ssh_host_invalid` with the server's English account of the offending field and rule
(`alias: must be one word without invalid characters; …`). The form hands that value to
`apiErrorText`, which deliberately leaves `ssh_host_invalid` on the server's sentence — so a
Chinese form ended in English under the alias field even when the server had named another field
(`hostName`, `user`, `port`, `identityFile`).

- The dialog now splits the server's answer into the field it names and the rule, and shows the
  same localized field-level sentence the form already uses for a bad value under that field.
- `ssh_host_exists` and other refusals keep their existing slots and sentences; an unrecognised
  field or rule still shows the server's own words.
- Tests: `ssh-host-refusal.test.ts` covers every field and reason in both locales, plus the
  fallback for an unknown field/rule and other refusal codes.
- No API change, no new dependency.
