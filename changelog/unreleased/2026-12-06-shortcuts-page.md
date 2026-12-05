# The Shortcuts page entered the browser suite: a rebind recorded by pressing the keys, the two ways out of a recording, a same-chord clash named on both rows, and Reset all

- **Date:** 2026-12-06
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-06-shortcuts-page.zh.md)

The Shortcuts page is where every rebindable command is recorded by pressing its new chord, and
the rules behind it all have node-only unit tests: the recorder's state machine
(`shortcuts-recorder.test.ts`), conflicts (`shortcuts-conflicts.test.ts`), the store
(`shortcuts-store.test.ts`), and the page itself against static markup
(`shortcuts-section.test.ts`). The three refusal specs cover what the page says when a read or a
write is refused. What none of them sees is the page being operated — this package's vitest has no
DOM, so a recorder whose window listener never receives the keys, a preview left behind after
Escape, an unbind that writes the old chord back, a hint that never draws, or a "Reset all" that
resets without the confirm its own count calls for would all stay green.

Three browser tests now hold what a reader acts on. One: a rebind applies at once — the row, the
browser mirror (`localStorage["penguin.keybindings"]`, spelled `Mod+Alt+KeyK` because Control is
Mod on this platform) and the account's prefs — survives a reload, and the new chord is the one
that opens the command palette while the old one no longer does. Two: Escape cancels the recording
without closing the settings dialog, a bare letter is refused with the reason printed under it, and
Backspace alone unbinds ("未设置"), which outlives a reload until the row's own reset brings the
default back — dropping the override rather than storing the default as one. Three: two commands on
one chord are named on both rows in the attention tone, and "Reset all" resets directly while one
row is overridden but asks "将 2 条快捷键恢复为默认值？" once there are two — a cancel keeps both.

## Details

- `packages/web/e2e/shortcuts-page.spec.mjs` — new: three tests. Each account is unique to the run,
  its Project is renamed (the auto-provisioned name equals the account row) and given a model so
  the onboarding overlay does not cover the shell.
- The stored chord and the mirror's shape are asserted literally; the account's copy is read back
  through `GET /api/me/prefs`, not inferred from the row.
- Counter-proofs: removing Escape's cancel, forcing the confirm at one override, and suppressing
  the same-scope hint each turned the matching test red.
- No source, route, copy or reply-shape change.

## Compatibility

Nothing user-visible changed; the tests read and operate the page the way a person does.
