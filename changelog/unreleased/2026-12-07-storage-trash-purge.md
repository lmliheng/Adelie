# The trash's two deletions entered the browser suite — and its buttons stopped hiding behind a scrollbar

- **Date:** 2026-12-07
- **Type:** test
- **Scope:** `web`

[中文](2026-12-07-storage-trash-purge.zh.md)

The Storage ledger's trash holds the one deletion in the app ("彻底删除"), with two faces: one entry
a person names, and a batch that takes everything past the retention. The service's rules are
covered by node-only unit tests, and a refused write has a browser spec of its own, but nothing
watched either deletion actually happen: a button that deleted nothing, a named purge that took the
whole trash, a batch that also took the entries still inside the retention, a page that kept
drawing an entry whose tree is gone, or a report left quoting the size of what was just removed
would all have stayed green.

Two browser tests now walk both chains on the real server and the real data root. The first moves
a fixture tree into the trash through the page's own bill, presses "彻底删除" on its row and holds
the result on three sides at once — the page's sentence, the disk (the entry's directory under
`.trash` is gone) and the server's own listing. The second gets two entries into the trash, ages
one by the only clock the server reads for it (the manifest's `createdAtMs`; the retention's
minimum is a day, so waiting is not an option), and presses "彻底删除已过保留期的": the expired
entry is gone from the page, the disk and the listing, while the retained one is still listed as
retained, still on disk, and still restorable — and the batch button is gone with the entry that
offered it.

Looking at the page for that batch found a defect those tests had clicked straight past: the trash
table forced a 720px minimum, and at the dialog's own widest its six columns need 540, so the
action column — the only place the app deletes anything — sat past the dialog's edge behind a
horizontal scrollbar that shows no sign of existing. The trash table no longer sets that minimum;
the columns fit, the buttons are on screen, and a narrower dialog still scrolls inside the table.

## Details

- `packages/web/e2e/storage-trash-purge.spec.mjs` — new: two tests, real server, mock model, real
  disk. Fixtures are real temporary Workspaces on the data root; every test turns the cleanup mode
  off and takes its own fixtures off the disk, including whatever is still in the trash, so a rerun
  on the same root starts from an untouched install.
- `packages/web/src/features/settings/storage-section.tsx` — the trash table drops
  `tableClassName="min-w-[720px]"`, with the measurement written where the table is.
- Counter-proofs, each with a web rebuild: sending the named purge without its id turns the first
  test red on the missing sentence; skipping the re-read after a purge turns both red on the rows
  that should be gone; drawing the batch button whenever any entry exists turns the second red on
  the button that must be gone with its entry.
- Neighbouring regression on one clean data root: the storage page's failure, settings-refusal,
  trash-refusal and page specs beside it — eleven tests in all.

## Compatibility

No interface or stored-data change. The trash table draws the same columns and cells; what changed
is that they fit the dialog, so "恢复" and "彻底删除" no longer need a horizontal scroll to reach.
