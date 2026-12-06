# The Real-time voice page entered the browser suite

- **Date:** 2026-12-07
- **Type:** test
- **Scope:** `web`

[中文](2026-12-07-realtime-voice-page.zh.md)

The Real-time voice page of Settings (`admin` only, server-global) is where the site, the model,
the voice and the key behind the desktop pet's call are set. Its rules have a node-only unit test
for where a refusal is slotted (`realtime-save-refusal`). What none of them watch is the page
being *used*: this package's vitest has no DOM, so a form that showed the compiled defaults instead
of the stored triple, a key box that came back filled from a stored key (the read never carries
one), a Save that sent an empty `apiKey` and wiped it, a "no changes" Save that still wrote, a
check that probed the stored fields instead of the ones on screen, or a check verdict that outlived
the edit it is about would all have stayed green.

Three browser tests now hold what a reader acts on. The fields open on the stored site, model and
voice, the key box empty with "A key is stored" drawn under it; a Save with nothing changed writes
nothing and says so; an edited voice is one `PUT` with no `apiKey` in it, the save follows itself
with one check of what it just stored, and the next mount starts from the new triple. The
connectivity check probes the fields on screen before any save — typed values go on the wire with
zero `PUT`s, an edit clears the verdict it is about, and a provider that does not accept the fields
comes back as its own sentence under the key. A site the server refuses (`ftp://…`) lands under
that field alone — nothing else marked, no section sentence, nothing written, no check run — and
the corrected site is the next `PUT` that lands.

Writing those tests exposed a gap they would otherwise have papered over: the four
`invalid_realtime_*` codes and `realtime_not_configured` had no entry in the interface dictionary,
so a Chinese dialog showed the server's English sentence under the field. The app's own sentences
for those five codes are added to both dictionaries, with the slot-and-language unit test beside
them.

## Details

- `packages/web/e2e/realtime-page.spec.mjs` — new: three tests. The connectivity check is stubbed
  (`POST /api/realtime/test`): what is under test is the page's behaviour with an answer, and a
  real check would open a WebSocket to whichever site is stored.
- `packages/web/src/lib/strings.ts` / `strings-en.ts` — five `errors.byCode` entries each:
  `invalid_realtime_base_url` / `_model` / `_voice` / `_api_key` and `realtime_not_configured`,
  worded like the speech-input ones beside them.
- `packages/web/test/realtime-save-refusal.test.ts` — new: the four field codes land under their
  fields, `realtime_not_configured` lands on the section, a non-api failure keeps its own message,
  and every sentence follows the active dictionary.
- Counter-proofs against the new spec, each with a web rebuild: dropping the "no changes"
  short-circuit turns the first test red; probing the stored triple instead of the on-screen fields
  turns the first and second red; slotting every refusal into the section turns the third red.
- Neighbouring regression, same process and data root: `asr-page` and `asr-refusal-once` beside it.

## Compatibility

No interface or stored-data change. The only source change is display text for five error codes
that previously fell back to the server's English message.
