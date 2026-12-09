# A child settings group's options this machine cannot honour are held by the browser suite — two switches, each with its own reason, and a select and table drawn from the child's own list

- **Date:** 2026-12-09
- **Type:** test
- **Scope:** `web`

[中文](2026-12-09-plugin-config-child-unavailable.zh.md)

A settings read carries, per machine, the choices this host cannot honour: an enum option or a
switch position named with its reason, drawn greyed out and unmovable. A backend plugin declares
its own group with `parent`, and that group's list is its own — the browser suite watched only the
parent's list being drawn (7.294), and never the child's; this package's vitest has no DOM, so an
option the machine cannot take left pickable in the child, a switch position not held, or the two
cards swapping one another's reasons were all invisible.

This test draws the parent (the sandbox card the platform declares, schema and values read from
the real server) and one child (`sandbox-bwrap`, declared by the fixture) on one page, each with
its own list: the parent's preset table greys `Localhost only` with the parent's reason; the
child's select greys `Slow` with the child's reason, its switch is held with the child's second
reason — not the parent's sentence — and its table's speed column greys `Slow` with the child's
third. Both greyed choices are unpickable (pressing them keeps the menu open and the value as it
was), nothing is written in between; a choice the machine honours is then picked and saved — the
PUT carries only the one field the child changed.

## Details

- `packages/web/e2e/plugin-config-child-unavailable.spec.mjs` — new: one test. Reads and the one
  save are served from `page.route`; the parent's declaration and values come from the real
  server, while the child and both `unavailable` lists are written by the fixture (a development
  data root declares no child, and the list is what the machine decides), so the page renders the
  real schema and nothing is left in the shared data root.
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte:
  the enum no longer consulting `unavailable` turns the test red where it expects `Slow` greyed;
  reversing the switch's held direction turns it red on the parent's own switch (the same code
  path the child's uses).
- The child's fields, its save and the shared confirmation are 7.291 / 7.292; the parent's own
  list is 7.294; the server's half — refusing a save that chooses an unsupported option — stays
  covered by `packages/server/test/plugin-config.test.ts`.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
