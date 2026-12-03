# The workflow tab strip, page and two-step remove entered the browser suite

- **Date:** 2026-12-03
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-03-workflow-tabs-e2e.zh.md)

A workflow is a plugin package an Agent writes into its own folder, and its pages show on tabs beside
the chat: a bar with the package name, its version, the revision this load came from, and four
actions — fill the app, reload, history, remove; below it the page in its own frame, which becomes
the whole app on "fill the app" with the command palette as the only way back. History opens as one
row per recorded version with an older one restorable, and Remove asks twice. The server side
(loading, transpiling, versions, removal) has tests of its own, but none of these actions had a
browser test — a tab that stopped appearing, a restore that put back the newest version, or a Remove
that fired on the first click would not have turned anything red.

Three tests now hold that layer: the strip lists its one page beside the chat, the tab opens it and
closing it puts the chat back; "fill the app" makes the address the full-page route with no strip
and no composer, and the palette still opens from inside the page and leads back to the chat; one
edit plus Reload changes the page and the history grows to two rows with the newest marked current,
and Restore on the older row brings back both the page and the file on disk; Remove's first click
only asks and cancels, and the second click is what takes the tab and the folder.

## Details

- `packages/web/e2e/workflow-tabs.spec.mjs` — new: three tests; the workflow is written into the data
  root as files the way an Agent makes one, with the Session and the model seeded through the API.
- No source, route, answer shape or copy changed.

## Compatibility

The workflow itself is unchanged; the tests read the app the way a reader does.
