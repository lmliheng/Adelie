# The Plugins page holds a child settings group inside its parent's card

- **Date:** 2026-12-08
- **Type:** test
- **Scope:** `web`

[中文](2026-12-08-plugin-config-nested.zh.md)

A settings group may name a `parent` — a sandbox backend's own options are declared with
`parent: "sandbox"` — and the page then draws it inside that card instead of a card of its own,
saves it with that card's one Save, and does not draw it at all while the parent's switch is off.
Nothing in the browser suite watched that half: the page's happy-path spec covers the parent
group, and every refusal spec stubs the configuration. A development data root ships no module
plugin (`shipped` is empty until a build lays a plugin prefix, and the install route does not
offer a hand-placed package), so this spec serves the parent card and one child group from a
fixture and exercises the page's own code against them.

Two tests: with the parent's switch stored on, the page holds one card, the child's title and
store name are inside the sandbox card, its field opens on the stored value (not the declared
default), and the card has the only Save. Editing that field and saving sends exactly one `PUT`
— the child's, carrying only the field that changed — and an untouched parent is not sent. A
refused save leaves its reason on the card that sent it (the child has no card to hold it) with
the typed value still in the box, and the same Save retries it. With the parent's switch off,
the child is not drawn; turning the switch on draws it from that moment (the draft decides, no
save in between) and writes nothing, and turning it back off puts it away again.

## Details

- `packages/web/e2e/plugin-config-nested.spec.mjs` — new: two tests, one parent card and one
  child entry served from `page.route`, the rest of the page against the real server and a real
  data root.
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte
  (`e497dcd4…`): drawing the child as a card of its own turns the first test red on the card
  count; saving the card without its children turns it red on the `PUT` that never leaves;
  drawing the child while the parent's switch is off turns the second test red.
- The server's own half of `parent` (settling the card's status after a child save, refusing an
  undeclared group) stays covered by `packages/server/test/plugin-config.test.ts`.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
