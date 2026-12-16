# Password-bootstrap refusals speak the app's own language, with ssh's line as a note

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-17-password-bootstrap-refusals-in-app-words.zh.md)

The password sign-in dialog (`POST /ssh-hosts/password/probe` and `/password`) answers five codes
— `ssh_target_invalid`, `ssh_login_failed`, `ssh_host_key_changed`, `ssh_key_install_failed` and
`ssh_host_write_failed` — through `apiErrorText`. The dictionary had none of them, so a Chinese
dialog printed the server's English sentence.

- Added the five codes to both dictionaries. Four of the server's sentences carry the concrete
  cause (ssh's stderr, the known_hosts reason, the filesystem's words), so the dialog now draws the
  localized lead with the server's line under it as a labeled note (`bootstrap.detailNote`), the
  same split as the device bridge's `adbMissingDetail`. `ssh_target_invalid` only carries an
  internal token (`shape` / `port` / `user`); its lead states the accepted form and it gets no note.
  The Host-block write failure's fixed English clause is stripped so the note is the reason alone.
- New pure module `features/machines/password-bootstrap-refusal.ts`; the dialog uses it for both
  the probe and the trust step.
- Tests: `api-error-text.test.ts` covers the five codes in both locales;
  `password-bootstrap-refusal.test.ts` pins the lead, the note, the clause stripping and the
  no-note case; the e2e dialog spec asserts the localized lead and the note.
- No API change, no new dependency.
