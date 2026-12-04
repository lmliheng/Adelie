# Deleting an Agent: the card that follows the removal of its files entered the browser suite

- **Date:** 2026-12-05
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-05-agent-delete-progress.zh.md)

A delete answers "the Agent is off every list"; the folder itself goes away in the background, on a
card that says where that removal stands. That card is the only thing that speaks while it runs, and
it is exactly the kind of line a reader acts on before something moved: a count while the folder is
walked (no amount yet, so no share on the bar), removed-out-of-total while it is emptied, a finished
title once it is gone, and a removal that stops short keeps its card — at the last reading, in the
danger tone, with the operating system's reason and when the rest goes — until it is read and
closed. All four had unit tests against the pure follower and the card store only (node-only), never
a browser.

Two browser tests now hold them. One: the card reports what has been found while it counts, then the
share removed out of the total, then the finished title with the bar full whatever the last reading
was, and it leaves on its own — after which the reads have stopped. Two: a removal that stops short
names what happened, keeps the reason and the last reading in the danger tone, does not leave on its
own, and stops being followed once its cross is pressed.

## Details

- `packages/web/e2e/agent-delete-progress.spec.mjs` — new: two tests. The delete's answer and the
  reads of its removal are stubs (a fixture folder that small is emptied before the card's 600ms
  reveal, so the readings a real large folder produces are handed over instead); the page, the
  confirmation, the list reload and the card are the real application.
- No source, route, reply-shape or copy change.

## Compatibility

Nothing user-visible changed; the tests read the card the way a reader does.
