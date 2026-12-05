# The Appearance page entered the browser suite: its cards and segments on `<html>`, and one launcher preference seen from two places

- **Date:** 2026-12-05
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-05-appearance-page.zh.md)

The Appearance page of Settings is unlike the other settings pages: nothing on it is saved to the
server. Every row writes a browser preference and applies it to `<html>` on the spot, and the next
load starts from what was stored — through the pre-paint script in `index.html`, before React is
even up. The rules have node-only unit tests (`theme-prefs.ts`, `dock-launcher-state.ts`); the page
had none, and this package's vitest has no DOM. A segment that never reached the provider, an
effect that never wrote its attribute, a pre-paint script that stopped agreeing with the provider,
or a switch that wrote one store while the surface far away read another would all have stayed
green. `chat.spec` touched the accent and the text size in passing inside one long narrative and
never reloaded; the theme cards, the light/dark segments and the floating launcher had no browser
test at all.

Two browser tests now hold what a reader acts on. One: the three theme cards are there, the
default theme is the *absence* of `data-theme`, an explicit "light" wins over a system that says
dark (the only way to tell a choice apart from following the system), a card writes its theme id
and moves its check mark, returning to the default drops the attribute again, and the text size
sets the root font size — every one of them surviving a reload. Two: the launcher switch and the
ball beside the conversation are one preference — the switch takes the ball away with no reload,
the ball's own last entry leaves the switch off, both survive a reload, and a browser draws none of
the desktop shell's rows.

## Details

- `packages/web/e2e/appearance-page.spec.mjs` — new: two tests. Each account is unique to the run
  and its Project is given a model; the page, the picker, the switches and the launcher are the
  real application. The conversation is opened through the API because the ball only exists once a
  Session does.
- No source, route, copy or reply-shape change.

## Compatibility

Nothing user-visible changed; the tests read the page the way a reader does.
