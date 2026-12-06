# The Upload limits page entered the browser suite

- **Date:** 2026-12-06
- **Type:** test
- **Scope:** `web`

[中文](2026-12-06-upload-limits-page.zh.md)

The Upload limits page of Settings (`admin` only, server-global) is the one place the two attachment
ceilings — per file and per message — are set, and the composer is where they are enforced before a
file is read. The page's own rules have node-only unit tests for the refusals it slots
(`uploads-save-refusal`, `readServerSettings`), and three specs already cover what it says when a
read or a save is refused. What none of them watch is the page being *used*: this package's vitest
has no DOM, so fields that showed the compiled defaults instead of the stored pair, a Save that
wrote one number of the two, a local shape check that let an emptied field become a `NaN` in the
request body, or a composer that kept refusing files at the old cap because `refresh()` was never
called after the save would all have stayed green.

Three browser tests now hold what a reader acts on. The fields open on the pair the server stores
(not on the compiled defaults) with the server's own bounds under them; a Save with nothing changed
writes nothing and says so; a pair another admin moved while the page is open is picked up by
leaving and coming back — the mount, since the page never polls. A saved raise reaches the composer
without a reload: at the stored 1MB cap a 1.5MB file is turned away above the card, the same file
lands once the dialog raises the cap, `/api/me` carries the new pair, and the next load starts from
it. A field the local shape check refuses never leaves the tab — one sentence, both fields marked,
no `PUT` — and the corrected pair is one `PUT` that lands.

## Details

- `packages/web/e2e/uploads-page.spec.mjs` — new: three tests. The stored pair is a server-global
  setting, so the spec puts it back to the defaults a fresh data root starts with after every test.
- Counter-proofs, each with a web rebuild: dropping the `refresh()` after a save turns the second
  test red on the file chip (0 instead of 1); dropping the `adopt()` on a successful read leaves the
  fields disabled and turns all three red. Restoring the source (sha256 checked against the copy
  kept aside) and rebuilding turns all three green again.
- The dist the round started on had been built from the previous attempt's counter-proof patch (it
  had no `refresh()` after the save), which the first run caught: the second test failed exactly as
  this spec is meant to catch.

## Compatibility

No source, interface or stored-data change: this adds a browser test and its changelog entry only.
