# The preset table's pin column is held by the browser suite — pressed on the stored value, drafted by a press, saved with its row

- **Date:** 2026-12-09
- **Type:** test
- **Scope:** `web`

[中文](2026-12-09-plugin-config-pin-column.zh.md)

The sandbox group declares its presets table with `pin: { column: "enabled", on, off }`, which draws
that cell as a pin rather than the switch a boolean field gets: a button with `aria-pressed`, pressed
while the row is offered by the composer's permission menu, its tooltip the declaration's own two
sentences. Nothing in the suite watched that column against the real server — plugin-config-page holds
one table cell (a preset's name) and the "(Default)" marker — and this package's vitest has no DOM. A
pin drawn as an ordinary switch, a pressed state read from the declared default instead of the stored
value, a tooltip that does not follow the draft, a press that saves by itself, or a save that leaves
out the row it just changed would all have stayed green.

Both tests run against the real server (the group and its table are the platform's own `sandbox`; only
the switch is turned on over the API, so the table is drawn). The first: a row in the menu and one out
of it stand side by side, one pin pressed and one not, each tooltip the declaration's own sentence, and
no switch in that cell; pressing the unpressed one flips both and sends no request; Save sends the
`presets` field alone, and the server stores only the cell that differs from the declared row
(`{enabled: true}`); a second Save has nothing to send; reopening a fresh read comes back with the pin
still pressed. The second: a row added through "Add preset" carries the same pin (unpressed to start);
pressing it and saving stores the new row whole under `$added` — only the pin was touched, but an added
row travels entire — with `enabled: true`.

## Details

- `packages/web/e2e/plugin-config-pin-column.spec.mjs` — new: two tests. The group and table come from
  the real server and the save really writes to it; each test restores the group's declared defaults in
  a `finally` (the whole suite shares one data root, and a sandbox left on with no backend would refuse
  every command of every later spec).
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte: the pin
  branch drawn as a switch turns both tests red where they look for the button; the pressed state read
  from the declaration turns both red after the press (an added row then never reads pressed); the
  tooltip always the "pinned" sentence turns both red on the unpressed row's tooltip.
- Neighbouring regression: the page's seven specs in one run, 14 passed.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
