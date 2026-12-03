# A filled-in field drops its own "required" refusal in the New Benchmark form

- **Date:** 2026-12-03
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-03-benchmark-create-clears-refusals.zh.md)

Submitting the Evaluation Center's manual New Benchmark form with empty fields answers under each
field that needs one — and then kept answering. The sentences and the red borders stayed under
fields the reader had since filled: a complete form still read 「此项必填」 under its title, its
case's slug, title, statement and rubric (six sentences, five of them on filled fields), and each
of those fields stayed `aria-invalid` to a screen reader. Only the id field cleared, because its
own component happened to remove the refusal on change.

A refusal answers the value that was submitted; editing that value makes the sentence about a form
that no longer exists. Every field now drops its own sentence when it is edited — the id already
did — while the other fields' answers still stand, and the next submit validates everything again
from scratch.

The trip from the form to a Benchmark now has browser coverage too: the empty submit refuses in
the form and sends no request, a created Benchmark opens its own page (directory, its case under
`CASE-001-first`, no evaluations yet), the way back lists it as unevaluated rather than scored
zero, and an id the Project already holds is refused inside the id field — with the form open and
everything typed still in place — so changing the one wrong field is the whole retry.

## Details

- `packages/web/src/features/benchmark/create-benchmark-modal.tsx` — `updateCase` drops the
  refusal of each patched case field, and the title / runs inputs drop theirs on change.
- `packages/web/e2e/benchmark-create.spec.mjs` — new: two tests, one for the refusals and the
  create → own page → list trip, one for the duplicate id (409) answered in the id field.
- No route, answer shape or copy changed; the form's contract is internal to the dialog.

## Compatibility

Nothing outside the dialog changes. A Benchmark created from the form is still written by the
same server path, and the page it opens is the same one a card opens.
