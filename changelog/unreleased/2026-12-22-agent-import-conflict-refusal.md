# a refused snapshot overwrite keeps its reason in the confirmation

- **Date:** 2026-12-22
- **Type:** fix
- **Scope:** `web`

Importing an Agent State snapshot whose version is not newer than the current one asks before
overwriting; the first request answers 409 (`version_conflict`) and the confirmation resends the
same package with `confirm: true`. The confirmation used to close when that resend was refused:
the Agent State was still the old one, yet the reason landed in the section behind the card —
and the picked file was already gone (the file input clears itself on pick), so retrying meant
picking the package again.

- The confirmation now stays open on a refused overwrite, with the server's words drawn under
  its sentence (`ConfirmModal`'s `refusal` slot, `S.common.refused`), until the next attempt;
  the retry is the same button, and a written overwrite closes the confirmation.
- A refusal that came from the first (non-confirm) request still lands in the page's section
  where the picker is; opening the confirmation anew clears the previous attempt's sentence.
- Tests: `agent-import-conflict-refusal.spec.mjs` drives the overview against a stubbed route:
  a refused overwrite keeps the confirmation and its sentence past six seconds, the section
  underneath does not carry the reason, cancelling and picking again asks a fresh question, and
  the retry lands.
- No API change, no new dependency, no new copy.
