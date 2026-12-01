# A refused batch that includes a host without an image now says where images come from, beside the reasons

- **Date:** 2026-12-01
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-01-machines-image-source.zh.md)

With no install image to push, the Machines page carries a notice saying where an image comes from at
all (a packaged or tarball install carries one; a source checkout gets one from its first hot push).
The moment a "use these N" is refused, that notice gave way to the per-machine reasons — and one of
those reasons is exactly "this host does not carry the program yet, and this server has no install
image to push": the reader learns which host and what is missing, but not what would ever make an
image appear, which is the question that sentence walks them into. Those reasons now keep one line
per machine and the where-images-come-from sentence follows them in the same block, in a smaller
line. A batch refused for something else (this server's own machine, an alias the ssh config does not
have) does not get it: that would answer a question nobody asked.

## Details

- `packages/web/src/features/machines/use-refusal.ts` — new pure function
  `refusalMentionsImage(refused)`: whether this batch has a machine refused for want of an image.
- `packages/web/src/features/machines/machines-page.tsx` — the refusals used to be kept as sentences
  alone (`refusedLines`); they are now `{ lines, mentionsImage }` (`refusal`), which records with the
  sentences whether this batch had such a machine instead of deciding again at render time. The strip
  adds one line of `S.machines.imageSource` after the reasons. With nothing refused, the header's
  full notice is unchanged.
- `packages/web/src/lib/strings.ts` / `strings-en.ts` — new `machines.imageSource`: the short form of
  `noImage`, keeping only the half the reasons do not say (where an image comes from).
- `packages/web/test/use-refusal.test.ts` — three cases for `refusalMentionsImage`: one machine in a
  batch lacks an image → yes; only other causes → no; nothing refused → no.
- `packages/web/e2e/machines-without-image.spec.mjs` — the two-machine case gains an assertion (the
  strip says "a packaged or tarball install" of where the image comes from); a new case: a batch
  refused for this server's own machine shows that reason and nothing about images.

## Compatibility

Presentation only — the API, the request shape and stored data are unchanged.
