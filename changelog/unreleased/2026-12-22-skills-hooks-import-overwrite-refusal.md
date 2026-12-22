# a refused skill or hook overwrite keeps its reason in the confirmation

- **Date:** 2026-12-22
- **Type:** fix
- **Scope:** `web`

Importing a zip over an installed skill or hook package asks before overwriting; the first
upload answers 409 (`skill_exists` / `hook_exists`) and the confirmation resends it with
`overwrite: true`. The confirmation used to close before that answer returned: when the
overwrite was refused, the installed copy was still the old one on disk, yet the reason landed
under the import modal behind the card — and the card itself looked as if the press did nothing.

- The confirmation now stays open on a refused overwrite, with the server's words drawn under
  its sentence (`ConfirmModal`'s `refusal` slot, `S.common.refused`), until the next attempt;
  the retry is the same button, and a written overwrite closes both dialogs.
- A refusal that came from the first (non-overwrite) upload still lands under the import modal,
  where the picker is; the refused overwrite no longer does.
- Tests: `skills-hooks-import-overwrite-refusal.spec.mjs` drives both tabs against a stubbed
  archive route: a refused overwrite keeps the card and its sentence past six seconds, the
  underlying modal does not carry the reason, closing and re-picking starts clean, and the retry
  lands.
- No API change, no new dependency, no new copy.
