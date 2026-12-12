# On a phone's settings sheet, either switch is dead until its settings read lands — and a press while it is out does nothing

- **Date:** 2026-12-12
- **Type:** test
- **Scope:** `web`

[中文](2026-12-12-settings-narrow-read-in-flight.zh.md)

The "mounted, stored value not in yet" state was pinned for both server switches at the desktop
width (7.310 on the company-mode page, 7.312 on the Agent API page), and the shell's phone posture
was pinned on its own (`settings-narrow`). Nothing watched the two together. At 390px the Settings
dialog is a bottom sheet whose rail is one sideways-scrolling strip and whose pane scrolls, and
this package's vitest has no DOM: a sheet that scrolled the switch out from under the finger, or
an entrance that left the section mounted against another viewport while the knob was only
visually greyed, would have kept every desktop assertion green while a phone user could flip a
switch from a guess at a value nobody had read — the one write both pages exist to keep
single-field and explicit.

## Details

- `packages/web/e2e/settings-narrow-read-in-flight.spec.mjs` (new) — two tests, one per switch,
  both at 390×844 and opened the way a person opens Settings on a phone (drawer, account row,
  设置, then the rail row). Each test first asserts the posture it is about — the panel docked to
  the bottom, as wide as the phone, the rail on one line — so a layout change cannot quietly put
  the desktop card back and leave the press assertions testing the wrong shape.
- Company mode: the server stores **on** while the component's pre-hydration value is **off**, so
  the held screen shows the preset; the page's own `GET /api/admin/settings` is held, the knob is
  disabled and off, a press leaves no `PUT` and no move, and releasing the read lights the knob on
  the stored on. The flip that follows is one single-field `PUT {companyMode: false}`.
- Agent API: the server stores **off** while the component starts from **on**; the same held read,
  the same press — no "关闭 Agent API？" card, no write, no move — then the knob arrives on the
  stored off.
- Counter-evidence in two phases, each rebuilt once and restored byte-for-byte afterwards:
  ① dropping the `stored === null` half of both `disabled` expressions turned both tests red at
  `toBeDisabled` (received enabled); ② under the same break, temporarily dropping the two
  `toBeDisabled` lines so the presses really dispatch turned the company test red at "no write"
  (a `PUT {companyMode: true}` left from a value nobody had read) and the Agent API test red at
  "no question card" (the card appeared). Each line of the three has its own teeth.
- Visual check: real server and mock at 390×844, both pages screenshotted held and arrived; the
  knob stayed inside the sheet (516px above its bottom edge), the rail was one 18-row strip, and
  the probe reported `afterPress {cards:0,writes:0,checked:true}` / `{writes:0,checked:false}`;
  console 0 errors, `pageerror` 0.

## Compatibility

No source, interface or stored-data change; a new browser spec and its changelog only.
