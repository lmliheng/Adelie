# The Account page and its change-password dialog entered the browser suite

- **Date:** 2026-12-06
- **Type:** test
- **Scope:** `web`

[中文](2026-12-06-account-password-page.zh.md)

The Account page of Settings is the only place in the product that changes the credential an
account signs in with, and the initial-password banner above the conversation is how an account
that was handed a password by its admin is told to change it. The rules around them have node-only
tests: `offersChangePassword` / `omitsOldPassword` / `nagsAboutInitialPassword` decide who sees the
page, the banner and which fields (`test/account-menu.test.ts`), and the server owns the two
refusal codes and the `passwordIsInitial` flag. What was never watched in a browser is the render
side of the dialog itself — a Save that sends nothing, a required mark on the wrong field, the two
server codes swapped onto the wrong fields, a Cancel that kept what was typed, or a banner that
stayed after the password it nags about had been replaced would all have stayed green.

Four browser tests now hold what a reader acts on: the banner opens the dialog, Cancel leaves both
it and the password alone, its X is remembered across a reload as a preference (and is not a
password change); the form refuses three empty fields and a mistyped confirmation before anything
is sent, the sentence goes away as it is corrected, and Cancel discards what was typed; a server
refusal lands under the field its code is about (`password_mismatch` on the current password,
`invalid_password` on the new one) with the values kept and the same Save retrying until it lands;
and a landed change from the banner closes the dialog, clears the banner, survives a reload, and
leaves only the new password able to sign in.

## Details

- `packages/web/e2e/account-password-page.spec.mjs` — new: four tests. Each account is unique to the
  test, its Project is given a model so the onboarding overlay does not cover the shell.
- Counter-proofs, each with a web rebuild: swapping the two error codes' fields turns the third test
  red; dropping the `refresh()` after a successful save turns the fourth red on the banner; dropping
  the confirmation check turns the second red on the mismatch sentence. Restoring the source
  (sha256 checked against the copy kept aside) and rebuilding turns all four green again.

## Compatibility

No source, interface or stored-data change: this adds a browser test and its changelog entry only.
