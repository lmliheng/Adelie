# The Network record page entered the browser suite — and the page now redraws when a switch is moved

- **Date:** 2026-12-06
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-06-network-record-page.zh.md)

The Network record page of Settings is where a reader adjusts what the conversation's "网络" panel
keeps and how it reads, and where they export or clear the record as a whole. Its rules — masking,
the ring, the export document — have node-only unit tests (`network-panel.test.ts`), but the page
being operated had none, and this package's vitest has no DOM: a segmented control that wrote
storage without telling the recorder, a toggle that only moved its own handle, a summary that never
counts the next request, an export whose file does not match the count on screen, or a 清空 that
left the buttons live would all have stayed green.

The browser suite found a real defect on its first run: every row wrote the new preference to
`localStorage["penguin.netLog"]` and called the store's listeners directly, so the version counter
every reader subscribes on (`useSyncExternalStore`) never moved — React compared the same snapshot
and skipped the render. A switch snapped back under the finger and the ring size stayed on 300,
while the stored value had already changed. The write now goes through `notify()`, and a node-level
unit test pins that a preference change moves the version.

Three browser tests hold what a reader acts on: the defaults the page opens with (and the three
switches being the page's only ones — masking is shown as facts, not switches); a change of ring
size and switches that is the next load's starting point; 本次记录 counting the requests this page
really sent, 导出 JSON writing a file whose entries are exactly those, 清空 emptying the record and
disabling both actions, and the next request (opening 应用信息, which reads `GET /api/version` once
per mount) landing in the summary again; and 响应体 off keeping no bodies on the next request while
turning it back on keeps them — read from the exported document, the same record the panel draws.

## Details

- `packages/web/e2e/network-record-page.spec.mjs` — new: three tests. Each account is unique to the
  run, its Project is given a model so the onboarding overlay does not cover the shell.
- `packages/web/src/api/net-log.ts` — `setNetLogPrefs` notifies through `notify()`, which bumps the
  version React compares; persisting the value was never the redraw.
- `packages/web/test/network-panel.test.ts` — new test: a preference change notifies once and moves
  the version by one.
- Counter-proof: with the old listener loop back in place, two of the three browser tests turn red
  (the switch stays `aria-checked="true"`, the segment stays on 300) while the export/clear test
  stays green; restoring the fix and rebuilding turns them green again.

## Compatibility

The stored document's shape is unchanged (`{capacity, inlineRow, slowHighlight, recordBody}` under
`penguin.netLog`); only the render after a change differs, which is what the page always meant.
