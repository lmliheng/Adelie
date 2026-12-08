# A settings group's options this machine cannot honour are held by the browser suite — the reason, the switch that does not move, the locked cells

- **Date:** 2026-12-09
- **Type:** test
- **Scope:** `web`

[中文](2026-12-09-plugin-config-unavailable.zh.md)

A settings read carries, per machine, the choices this host cannot honour: an enum option or a
switch position named with its reason, drawn greyed out and unmovable, and a table row's cells
that a declaration locks, drawn as the value's text with no control at all. Nothing in the
browser suite watched those annotations being drawn — this package's vitest has no DOM — so an
option left pickable although the server would refuse it, a switch left on the one position the
machine cannot take, a locked cell drawn as an editable one, or a greyed option that shows no
reason were all invisible.

The first test renders the sandbox card from its real declaration and real stored values (the
switch on, so the preset table is drawn), with only the `unavailable` list written by the
fixture — which is what the host decides. The switch stands on the position it can honour, says
under it why it cannot move, and is dead; the preset's network cell lists the unsupported level
with the server's reason and cannot be picked, while the other choices still move; the Full
Access row's choice cells are plain text carrying the locked note in the tooltip and for a screen
reader. The second test gives a group whose own select and switch carry the same annotations: the
unsupported choice is greyed with its reason and unpickable, and the choices that are honoured
still save — the PUT carries the one field it changed.

## Details

- `packages/web/e2e/plugin-config-unavailable.spec.mjs` — new: two tests. Reads and the one save
  are served from `page.route`; the sandbox group's declaration and values come from the real
  server, so the page renders the real schema and nothing is left in the shared data root.
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte:
  a table cell's unsupported option no longer disabled turns the first test red on it; a switch
  no longer held at its only honour-able position turns both red where they expect it dead; a
  locked cell drawn as a control turns the first red on its count; dropping the reason from a
  greyed row turns the first red where it waits for that text.
- The server's own half — refusing a save that chooses an unsupported option — stays covered by
  `packages/server/test/plugin-config.test.ts`; the happy path and the refusals of this page are
  7.289 / 7.291 / 7.292 / 7.293 and the `plugin-*` refusal specs.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
