# The account menu's update row entered the browser suite, state by state

- **Date:** 2026-12-04
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-04-update-row-states.zh.md)

The update row in the account menu is the only place the update flow speaks outside the modal, and
it is what a reader looks at before opening that modal: the release on offer with an accent dot, a
background download with its percentage and a spinner, "重启以更新到 v…" once it has landed, "无法
在线更新" when this install cannot do it at all. Its wording and its busy / dot flags had unit tests
on the pure model only, and the three existing browser tests around the flow all press the row in
the offered state — the states a reader acts on after something moved had never been drawn in front
of a browser. That is exactly where the row can go quiet: a download that stops at its percentage, a
finished run that never asks for the restart, an install this backend refuses while the row claims
to be checking.

Three browser tests now hold them. One: an offered release is named on the row with its version chip
and its dot, and opening it starts no second check — a refused re-check would replace the offer with
nothing. Two: a running download is named with the installer's percentage and carries the spinner
but no dot, and when the run ends while the menu is open the row moves on to the restart, its dot
comes back, and the outcome is announced where the flow announces what it finished on its own.
Three: a run without a percentage says it is downloading (never 0%), and one this backend cannot
perform settles on "无法在线更新" — still an entry, still opening the modal, which is where the flow
says why.

## Details

- `packages/web/e2e/update-row-states.spec.mjs` — new: three tests. The release lookup and the
  self-update job's status reads are stubs (a real run would download a release and restart the
  service); no `POST` is made, nothing is downloaded, installed or restarted.
- No source, route, reply-shape or copy change. One wording difference is left as found: the row
  says 「无法在线更新」 while the toast that lands with it says 「当前安装方式不支持在线更新」.

## Compatibility

Nothing user-visible changed; the tests read the menu the way a reader does.
