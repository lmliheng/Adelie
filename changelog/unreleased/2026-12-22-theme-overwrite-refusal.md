# a refused theme overwrite keeps its reason in the confirmation

- **Date:** 2026-12-22
- **Type:** fix
- **Scope:** `web`

Importing a theme over an installed one — from the theme library's card or the import dialog on
the appearance page — asks before overwriting; the first request answers 409 (`theme_exists`)
and the confirmation resends it with `overwrite: true`. The confirmation used to close before
that answer returned: when the overwrite was refused, the theme on disk was still the old one,
yet the reason landed on the card or in the dialog behind the mask — and the confirmation itself
looked as if the press did nothing.

- The confirmation now stays open on a refused overwrite, with the server's words drawn under
  its sentence (`ConfirmModal`'s `refusal` slot, `S.common.refused`), until the next attempt;
  the retry is the same button, and a written overwrite closes the confirmation.
- A refusal that came from the first (non-overwrite) request still lands on the card or in the
  dialog body, where the button that offered it is; the refused overwrite no longer does.
- Tests: `theme-overwrite-refusal.spec.mjs` drives both surfaces against stubbed routes: a
  refused overwrite keeps the confirmation and its sentence past six seconds, the surface
  underneath does not carry the reason, cancelling and trying again asks a fresh question, and
  the retry lands.
- No API change, no new dependency, no new copy.
