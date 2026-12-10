# The plugin market's user-plugin card is in the browser suite in English — its verbs, the update and delete questions, and quick start's pre-filled draft

- **Date:** 2026-12-10
- **Type:** test
- **Scope:** `web`

[中文](2026-12-10-plugin-card-verbs-en.zh.md)

A user plugin's card carries five actions — update the copies the server lists as behind the
library, quick start, manage installs, export and delete — and every one of them is an icon
button whose words live in its accessible name and its tooltip, both taken from the dictionaries.
The two questions the card asks first (reinstall over every outdated Agent; delete the directory
from disk) are built from the same dictionaries. This package's vitest has no DOM, so a verb that
never entered the English half, or a confirmation still glued to a Chinese one, would only be
caught by a browser. `plugin-card-refusal.spec.mjs` already asks the other question in Chinese
(a refused write keeps the question, the reason and the card); this spec asks what an English
reader meets.

Two tests:

1. In English, all five verbs read their English names and tooltips, and none of the Chinese ones
   is reachable under the plugin. The update question is named `Update probe-plugin`, carries the
   "any local edits are lost" warning and one `General Agent` line `2026.10.22.1 → 2026.12.10.2`;
   the delete question says the directory is removed from disk and cannot be recovered. Cancelling
   either sends no write at all.
2. Quick start is disabled with the English "install first" tooltip while the working Agent holds
   none of the plugin's skills; once the install lands, the same button opens the draft and
   pre-fills the English invocation (`use the probe-skill skill`) on `General Agent`.

## Details

- `packages/web/e2e/plugin-card-verbs-en.spec.mjs` — new: two tests. The library, the registry,
  the user plugin directory and the per-Agent install snapshot are served by `page.route` in the
  server's own response shapes; `pluginUpdates` is edited into the real Agent summaries, because
  the server compares against ITS plugin directory, which the stubbed library cannot move. The two
  writes are taken over as well, so a cancel can be shown to send nothing and no fixture lands on
  the data root. The page, login, Agents and the draft quick start opens are real.
- Counter-proofs, each red on its own assertion: the quick-start verb written in Chinese turns
  both tests red on the button's name; the delete question's body written in Chinese turns the
  first red on that sentence. The restored `strings-en.ts` matches its backup's sha256 byte for
  byte.
- Adjacent regression: this file's 2 plus seven neighbouring plugin specs (cards, dialogs, market
  labels, detail page, export and install refusals) — **19 passed**.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
