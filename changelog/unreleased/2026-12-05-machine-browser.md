# A conversation on a machine can use the desktop app's browser

- **Date:** 2026-12-05
- **Type:** feature
- **Scope:** `builtin-browser`, `machines`, `web`, `docs`

[中文](2026-12-05-machine-browser.zh.md)

A conversation can live on a machine reached over SSH; its server has no browser to host —
the browser is in the person's desktop window, here. Until now `penguin browser` there
answered `browser_unavailable`, so an agent on a machine could not look at a page. It can
now: the commands travel back over the same ssh connection the desktop app already holds to
that machine, run in this window's browser, and the pages they open appear in that
conversation's Browser panel, exactly as a local conversation's do.

## How it gets there

When a server has no shell of its own, its `/api/builtin-browser` requests no longer answer
straight away: they join a queue on that machine and wait. The desktop app looks over each
connected machine every few seconds and asks for the queue — a long poll through the held
session, the same dial every other request to a machine's API makes — then runs each request
in the browser and leaves the answer back there. Nothing new listens on either side: the
channel is the machine's own API, and the requests are the same routes any local
conversation uses.

A machine's conversation is qualified with the machine's own id
(`machine-<machine id>-<session id>`) before it becomes a browser partition. The Web App
computes the same string for the panel, so what the agent opens is what the panel shows, and
two machines whose conversation ids happen to match never share a sign-in. A machine may
only ask for `/api/builtin-browser/…`; anything else is refused there, not executed here.

## Limits

- The desktop app must be running and its connection to that machine held; otherwise
  `penguin browser` over there answers `browser_unavailable`, as before.
- Both ends run this build: an older machine install has no queue and is not relayed to.
- The rules themselves are the browser's own — raw CDP, cookies and stored data are not
  reachable from a machine any more than from a local conversation.
- A server used through a browser window (`penguin web`) or in Docker still has no browser,
  and no desktop app to relay to.

## Compatibility

No route, request shape or stored data changed. The machine's browser routes gained two
admin-only endpoints (`/hub/queue`, `/hub/results`) and a forwarding step that only applies
when the server has no shell. The Web App's browser scope gains the machine qualifier for
conversations that live on a machine; local conversations' scopes are unchanged, so their
existing tabs and sign-ins stay where they are.
