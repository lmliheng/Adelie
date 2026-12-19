# a refused todo dismissal says why beside the notice, not in a toast

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `ui`, `web`

Dismissing one of the four update trails (`TodoNotice` on the usage / models / agents / plugins
pages) writes the whole dismissal map through `PUT /api/me/prefs`. When that write was refused,
the only explanation was a toast that disappeared after a few seconds while the notice stayed on
screen unchanged.

- `packages/ui`'s `TodoNotice` takes an optional `refusal` and draws it under its own line.
- `packages/web`'s `dismissTodo` resolves to the localized refusal sentence (via `refusalText`),
  keeps the markers untouched for retry, and the four pages keep the sentence beside the notice
  until the next attempt or Project switch.
- Tests: a new `todo-dismissal-refusal` vitest file drives the real prefs route and merge, and the
  UI notice test asserts the refusal slot renders only when present.
- No API change, no new dependency.
