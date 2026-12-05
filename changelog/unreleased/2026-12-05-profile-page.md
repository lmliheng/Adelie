# The Profile page entered the browser suite: the nickname's Save, the avatar that applies at once, and a refusal

- **Date:** 2026-12-05
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-05-profile-page.zh.md)

The Profile page of Settings is where an account says who it is — the avatar and the nickname every
other surface draws — and it exists in every session, the desktop shell's own window included. Its
write rules had a node-only unit test (`profile-form.test.ts`), and that test's own header names the
half it cannot reach: a picked image applying without a Save is a React effect of the pick handler,
in a package whose vitest has no DOM. The render side therefore had no browser coverage: a Save
that never enabled, a preview that only moved after a reload, an avatar write that pushed a typed
nickname along with it, or a refusal that vanished and left the field snapping back to the stored
value would all have stayed green.

Three browser tests now hold the behaviours a reader acts on. One: the nickname's Save is dead
until the box would store something else (whitespace is not an edit), the stored value is the
trimmed text, an emptied box clears the name — every surface falls back to the user id — and
Restore default writes the default back. Two: choosing a file sends the write itself, with no Save
to press; the stored data URL is what the page and the sidebar draw and what a reload starts from;
Restore default puts the mark back. Three: a refused save keeps the typed text and the stored
value, states the reason under the rows in the interface's own words, and the same button retries.

## Details

- `packages/web/e2e/profile-page.spec.mjs` — new: three tests. Users are unique to the run and
  their Project is given a model (without one the onboarding overlay covers the shell); the
  refusal is the server's error shape answered at `page.route`. The page, the dialog, the sidebar
  and the writes it sends are the real application.
- No source, route, reply-shape or copy change.

## Compatibility

Nothing user-visible changed; the tests read the page the way a reader does.
