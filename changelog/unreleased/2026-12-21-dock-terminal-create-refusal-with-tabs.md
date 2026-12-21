# a refused terminal create with a tab already open keeps its reason in the dock

- **Date:** 2026-12-21
- **Type:** fix
- **Scope:** `web`

The dock's "+" menu offers "New terminal" even when the dock already holds a tab. When that
create was refused, the dock stayed exactly as it was — same tabs, same running terminal — and
the only notice was a toast that dismissed itself after six seconds.

- A refusal now stays at the top of that dock's body, above the tabs (`role="alert"`), reading
  "Could not open a terminal: <reason>", until the next attempt; a create that lands clears it.
- The sentence is scoped to the dock that asked, so the other dock's picker is not drawn over
  and does not clear it. A create raised with no dock on screen (the toggle with the dock
  hidden) still uses the toast, with the same localized sentence.
- Tests: `dock-terminal-create-refusal.test.ts` checks the tabbed dock, the per-dock scoping
  and the hidden-dock toast; `dock-terminal-create-refusal.spec.mjs` gains a second test that
  creates a tab, fails the next create once, checks the sentence sits above the tabs past seven
  seconds with one tab and no notification, and clears it once a retry starts a second shell.
- No API change, no new dependency.
