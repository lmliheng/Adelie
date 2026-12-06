# The Speech input page entered the browser suite

- **Date:** 2026-12-07
- **Type:** test
- **Scope:** `web`

[中文](2026-12-07-speech-input-page.zh.md)

The Speech input page of Settings (`admin` only, server-global) is where the provider's site, the
model and the key behind every composer's microphone are set. Its rules have a node-only unit test
for where a refusal is slotted (`asr-save-refusal`), and `asr-refusal-once` already covers what the
page says when a save or a check is refused. What none of them watch is the page being *used*: this
package's vitest has no DOM, so a form that showed the compiled defaults instead of the stored pair,
a key box that came back filled from a stored key (the read never carries one), a Save that sent an
empty `apiKey` and wiped it, a "no changes" Save that still wrote, a check that probed the stored
fields instead of the ones on screen, or a check verdict that outlived the edit it is about would
all have stayed green.

Three browser tests now hold what a reader acts on. The fields open on the stored site and model,
the key box empty with "A key is stored" drawn under it (that line is the one thing the write-only
field cannot show); a Save with nothing changed writes nothing and says so; an edited model is one
`PUT` with no `apiKey` in it, the save follows itself with one check of what it just stored, and the
next mount starts from the new pair. The connectivity check probes the fields on screen before any
save — typed values go on the wire with zero `PUT`s, an edit clears the verdict it is about, and a
provider that does not accept the fields comes back as its own sentence under the key. A site the
server refuses (`ftp://…`) lands under that field alone — nothing else marked, no section sentence,
nothing written — and the corrected site is the next `PUT` that lands.

## Details

- `packages/web/e2e/asr-page.spec.mjs` — new: three tests. The connectivity check is stubbed
  (`POST /api/asr/test`): what is under test is the page's behaviour with an answer, and a real
  check would open a WebSocket to whichever site is stored.
- Counter-proofs, each with a web rebuild: dropping the "no changes" short-circuit turns the first
  test red (a `PUT` is sent and no notice is raised); probing the stored pair instead of the on-screen
  fields turns the first and second red (the recorded bodies carry the stored values); slotting every
  refusal into the section turns the third red (the field never gets `aria-invalid`). Restoring the
  source (sha256 checked against the copy kept aside) and rebuilding turns all three green again.
- Neighbouring regression, same process and data root: `asr-refusal-once` 3 tests, 6 passed together.

## Compatibility

No source, interface or stored-data change: this adds a browser test and its changelog entry only.
