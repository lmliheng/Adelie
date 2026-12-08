# A child settings group's own live head — its notices and its action — is held by the browser suite

- **Date:** 2026-12-08
- **Type:** test
- **Scope:** `web`

[中文](2026-12-08-plugin-config-nested-heading.zh.md)

A settings group drawn inside another card (a backend declared with `parent: "sandbox"`) is a
whole group there, not just fields: its live notices sit under its own title — the attention
strip, the quiet line, and the details a notice discloses behind its fold — and the actions it
offers draw their buttons in its head, ask through the one shared confirmation named by the
child's own action, and answer the machine's groups back into the cards. `ConfigHeading` also
hides all of that while the group's switch is off, leaving only its title. The suite already held
the child's fields and Save (7.291); this half had nothing watching it, and this package's vitest
has no DOM. A development data root declares no such child, so the settings read and the action
write are served from a fixture while the page itself is real code.

Three tests: the child's attention notice, quiet notice and action button are drawn inside the
parent's card, the notice's details disclose on request and fold back; the action asks in the one
confirmation (naming the child's action), sends one `POST` naming the child, and a started run
closes it, raises the answer's toast and replaces the cards with the answered groups (the
attention notice gone, a progress line in its place, the button not drawn). A refused `POST`
keeps the confirmation open with its reason and the card untouched, the group's own `ok: false`
keeps it open with the group's words, and the same button then starts it. With the child's own
switch off, only its title is drawn — no notice, no fold, no button, no field — while the
parent's own notice stays; turning it on draws the head back and writes nothing.

## Details

- `packages/web/e2e/plugin-config-nested-heading.spec.mjs` — new: three tests, a parent card with
  its own notice and one child entry (a switch, a field, two notices, one action) served from
  `page.route`, the rest of the page against the real server and a real data root.
- Counter-proofs, each with a web rebuild and the restored files' sha256 checked byte for byte
  (`e497dcd4…` / `0388ecc3…`): ignoring the switch when drawing a group's head turns the third
  test red on the notice it should not draw; running the child's action as the card's turns the
  first red on the confirmation naming the parent; not adopting the action's groups turns the
  first red on the progress line that never arrives.
- The server's own half (settling the card after an action, refusing an undeclared group) stays
  covered by `packages/server/test/plugin-config.test.ts`.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
