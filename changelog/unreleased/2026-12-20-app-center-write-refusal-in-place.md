# a refused App Center write says why on the page, not in a toast

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

The App Center writes two things on the /apps page: the viewer's tile arrangement (`PUT
…/app-center/layout`) and hiding / showing a workflow (`PUT …/app-center/:agent/:workflow`).
When either was refused, only a toast that disappeared after a few seconds said so while the
grid stayed as it was.

- A new `appsWriteRefused` helper turns the error into the page's own sentence via `refusalText`,
  naming whether arranging, hiding or restoring failed and which tile it was about.
- `apps-page.tsx` keeps that sentence in a danger `Notice` at the top of the page until the next
  attempt or Project switch; a refused arrangement still reloads the stored order.
- Tests: a new `apps-write-refusal` vitest file covers both locales, a locally raised sentence,
  and the generic fallback.
- No API change, no new dependency.
