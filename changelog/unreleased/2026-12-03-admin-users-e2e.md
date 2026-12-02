# The admin users page entered the browser suite

- **Date:** 2026-12-03
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-03-admin-users-e2e.zh.md)

`设置 › 用户管理` is the only way an account comes into being (registration is closed), and it had
no browser coverage: nothing would have caught the rail entry no longer opening the page, the table
not reloading after a create, a refusal routed to the wrong field, or the server's English sentence
surfacing in the Chinese dialog.

Two tests now pin it against the real server. One creates an account through the dialog, checks the
row arrives without a reload with its role and initial-password badge, resets its password, and
deletes it (the confirmation has to be armed first) — leaving the data root as it found it. The
other asks for a taken id and then a too-short password, and asserts each refusal is the reader's
own sentence under the field it belongs to, never the server's `already exists` / `at least 8`
text.

## Details

- `packages/web/e2e/admin-users.spec.mjs` — two new tests. The created id is unique per run, so a
  rerun on the same data root starts clean.

## Compatibility

Tests only. No route, answer shape, component contract or UI copy changed.
