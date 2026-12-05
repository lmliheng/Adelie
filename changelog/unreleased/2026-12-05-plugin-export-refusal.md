# A user plugin's export that failed: its reason entered the browser suite

- **Date:** 2026-12-05
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-05-plugin-export-refusal.zh.md)

A plugin's "Export plugin" is a plain fetch of the plugin's directory: nothing is written on the
server and no client state moves, so a refusal leaves the card, the plugin and the same button on
screen — and that is where the reason belongs. It used to arrive as a notification that dismissed
itself after six seconds. The sentence on the card had unit tests over its pure builder only
(`plugin-export-refusal.test.ts`, node-only); its rendering had never been drawn in a browser.
This is the third of the family, after the Skills and Hooks rows, which already have one.

Two browser tests now hold it. One: the reason names the plugin, says the export only reads, keeps
the server's code's own localized sentence rather than the wire text, adds exactly one line to a
card that otherwise reads as it did, is not a notification, and is still there past six seconds.
Two: the retry is the same button, the real archive comes back as `…-v<version>.zip`, and only
that new attempt clears the sentence.

## Details

- `packages/web/e2e/plugin-export-refusal.spec.mjs` — new: two tests. A real user plugin directory
  is written into the served data root (`<data root>/plugins`, which the server reads on every
  request) and removed afterwards, so the listing, the card and the retry's archive are the real
  application's; only the refused download is stubbed.
- No source, route, reply-shape or copy change.

## Compatibility

Nothing user-visible changed; the tests read the card the way a reader does.
