# A refused batch of machines reads one line per machine

- **Date:** 2026-12-01
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-01-machines-refusal-lines.zh.md)

Pressing "use these N" over a few hosts gets an answer from the server, per machine id, about which
ones will not come in. The page joined all the reasons with spaces into one block. Two reasons are
two answers to two machines — this server's own machine, and a host that would need an install this
server has no image for — and run together they became one long sentence about "the batch", leaving
the reader unable to tell which sentence was about which host. They now take one line each; a single
refusal is still one sentence.

## Details

- `packages/web/src/features/machines/use-refusal.ts` — `useRefusalText` became `useRefusalLines`,
  returning one sentence per machine in the server's order instead of `join(" ")`.
- `packages/web/src/features/machines/machines-page.tsx` — refusals are kept in their own state
  (`refusedLines`) rather than borrowed from the error strip: they answer a request that read the
  list successfully (202). One refusal is plain text, several are a list; the header's
  where-images-come-from notice still appears only when nothing was refused. A new request clears
  the previous refusals (a new question is not answered by the last one), and the new ones are set
  after the request returns — the ordering the 378th round fixed.
- `packages/web/test/use-refusal.test.ts` — the last case is now "a batch stays apart, one sentence
  per machine, in the server's order".
- `packages/web/e2e/machines-without-image.spec.mjs` — the fixture gained a second host nobody
  installed on, and a case: when both need an install, the strip is two list items, each naming its
  own host.

## Compatibility

Presentation only. The API, the request shape and stored data are unchanged.
