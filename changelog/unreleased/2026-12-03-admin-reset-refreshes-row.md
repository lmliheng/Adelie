# A password reset re-reads the users table, and the reset itself has browser coverage

- **Date:** 2026-12-03
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-03-admin-reset-refreshes-row.zh.md)

Resetting a member's password puts the account back on a password the admin chose and knows — that
is exactly what the 「初始密码」 badge in the users table means. The row only said so after the whole
page was loaded again: the reset dialog closed without re-reading the table, so an admin whose
member had already picked their own password still saw no badge on a row that now carried a
password the admin could type.

The dialog now reports completion the way create and delete already do, and the table re-reads.

The same reset also had no browser coverage for what it does to the account: the member's open
window is signed out, the password they had chosen no longer signs in (in the reader's own
words), the admin's password does, and the account is back on its initial-password banner. A new
test walks that whole chain against the real server, and asserts the built-in admin's row never
offers a delete button.

## Details

- `packages/web/src/features/admin/admin-users-page.tsx` — `ResetPasswordDialog` takes `onDone`
  (close + `reload()`), matching `CreateUserDialog` and `DeleteUserDialog`.
- `packages/web/e2e/admin-users-reset-login.spec.mjs` — new: create a member on the admin's
  password, have the member pick their own, re-read the table (badge gone), reset, and assert the
  badge is back without a reload; then the member's session answers 401, the old password is
  refused on the login page in Chinese, the new one signs in and the banner returns. The account
  is deleted at the end, and its id is unique per run.

## Compatibility

No route, answer shape or copy changed; the dialog's contract is internal to the page.
