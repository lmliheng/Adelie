# The General page entered the browser suite: language and currency start from the stored choice, and the notification switch is remembered only once the platform grants it

- **Date:** 2026-12-05
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-05-general-page.zh.md)

The General page of Settings is where everybody lands, and the one page in this product that holds
two things the browser remembers and nothing else shows: the interface language (switching it
remounts the whole UI tree on the locale, stamps the document root's `lang`, and the next load
starts from the stored choice) and the task-completion notification switch (which asks the system
for permission on the spot, and a system that refused never asks again). The rules have node-only
unit tests (`notification-pref.test.ts`, `locale.test.ts`); the page had none, and this package's
vitest has no DOM. A switch that stored the preference before asking, a refusal whose reason was
never drawn, a language segment that wrote storage without switching the dictionary, or a currency
that fell back to the default after a reload would all have stayed green.

Five browser tests now hold what a reader acts on. One: the two segments open on the defaults
(Chinese, CNY), switching the currency to USD survives a reload, switching to English turns the
interface and `<html lang>` English at once — the settings dialog it was clicked in goes with the
whole tree that remounts — the next load is still English, and "follow the system" on a zh-CN device
comes back to Chinese. Two: on a platform that really grants, the switch stores the opt-in only
after the grant and the next load starts on, while turning it off asks the platform nothing. Three:
on a platform that denies, the reason is on screen before anything is clicked, and clicking leaves
both the switch and storage off. Four: a prompt closed without an answer explains itself only after
the ask and stores nothing, and asking again lands in the same place. Five: where there is no
Notification API at all, the switch is disabled with its reason beside it.

## Details

- `packages/web/e2e/general-page.spec.mjs` — new: five tests. Each account is unique to the run and
  its Project is given a model; the page, the segments, the switch and the sentences are the real
  application.
- This one spec names `channel: "chromium"`: the headless shell Playwright launches by default
  answers `denied` to every notification permission query (`grantPermissions` has no effect there),
  so "the platform granted it" could never be reached in it; the full Chromium build grants for
  real. Every other spec keeps the default shell.
- The "denied" and "prompt closed" states cannot be produced by a browser here, so the page is
  handed the Web API's own contract (`permission` and what `requestPermission()` answers); the file
  header says why.
- No source, route, copy or reply-shape change.

## Compatibility

Nothing user-visible changed; the tests read the page the way a reader does.
