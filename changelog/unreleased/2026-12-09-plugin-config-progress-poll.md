# A settings group's progress poll is held by the browser suite — the head it re-reads, the draft it leaves alone, and the failure it survives

- **Date:** 2026-12-09
- **Type:** test
- **Scope:** `web`

[中文](2026-12-09-plugin-config-progress-poll.zh.md)

While any settings group reports work in progress, the plugin settings page reads the machine's
groups again every couple of seconds — and takes only their `notices` and `actions` from that
read, so a draft being typed elsewhere on the page is not replaced. Two things could go wrong
there and nothing in this package's vitest (no DOM) watched either: a read that adopted the whole
entry would put the saved value back into a box being typed in, and a read that failed would end
the schedule that is what eventually shows a finished install. A development data root declares
no group that reports progress, so the settings read is served from a fixture while the page
itself is real code.

Two tests: a progress notice makes the page read again on its own (no click), the finished answer
replaces the head (the progress line and its button gone, the quiet line in their place) while the
box keeps the text the person typed, and the schedule ends once nothing reports progress. A poll
that is refused leaves the card's head and button as they were, announces nothing, and reads again
— the retry is what brings the finished head.

## Details

- `packages/web/e2e/plugin-config-progress-poll.spec.mjs` — new: two tests, the settings read
  served from `page.route` (`reads` counted, `finished` / `refuseNext` driven by each test), the
  rest of the page against the real server and a real data root.
- Counter-proofs, each with a web rebuild and the restored file's sha256 checked byte for byte
  (`e497dcd4…`): a disabled schedule turns both tests red where they wait for the next read;
  adopting the whole entry on a poll turns the first red on the draft the box no longer holds;
  not re-arming after a failed poll turns the second red where the finished head never arrives.
- Only the page's own polling is held here; the server's group documents and the per-card save
  stay covered by `packages/server/test/plugin-config.test.ts` and 7.291 / 7.292.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
