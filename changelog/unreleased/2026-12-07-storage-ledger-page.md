# The Storage ledger page entered the browser suite — and the run's own result stopped vanishing with its bill

- **Date:** 2026-12-07
- **Type:** test
- **Scope:** `web`

[中文](2026-12-07-storage-ledger-page.zh.md)

The Storage ledger of Settings (admin only, server-global) is the one page where the app moves
something on disk and the one place where it deletes anything at all ("彻底删除" in the trash). Its
rules have node-only unit tests (`storage-review` / `storage-labels` / `storage-failure` and the two
refusal modules), and its three failure paths have browser specs of their own. What none of them
watched was the page being *used* against a real disk: this package's vitest has no DOM, so a
report opening on the compiled defaults instead of the server's walk, a candidate row losing the
rule that put it there, a mode switch offering the scan while off, a bill's box moving a row this
version may not touch, or an approval moving the wrong path would all have stayed green.

Three browser tests now hold the chain a person actually walks. With the mode off the page is the
report it promises to be — the server's root, every class with its own figures, each candidate with
the rules it matched and the reference the scan saw, and the scan disabled with the reason beside
it. With the mode on, a scan writes a bill out of a fixture tree on the real data root, ticking its
row is one selection, and "执行清理" renames the tree into `.trash` — asserted on the disk as well
as on the page — after which the trash lists the entry and "恢复" puts the tree back and empties
the trash. A pin keeps its path off the next bill (the row stays on the bill it was read on with an
inert box; a fresh scan lists it under "已固定" instead), and unpinning lets a later scan offer it
again.

Writing those tests found a defect they would otherwise have papered over: an approval spends its
bill and the page drops it, and the result ("已移动 1 个条目，回收 …" with the trash entry's id) was
drawn *inside* the bill's branch — so when the spent bill left the screen the account of the run
went with it, leaving whoever pressed the button with nothing about where their entries went. The
result is now drawn outside that branch; the second test fails if it moves back in.

## Details

- `packages/web/e2e/storage-page.spec.mjs` — new: three tests on the real server and the real data
  root. The fixtures are a temporary Workspace under an Agent's `workspaces/` and an orphaned draft
  under its `scratchpad/`; every test leaves the cleanup mode off and takes its own fixture out of
  the trash, so a rerun on the same root starts from the state an untouched install has. The bills
  an earlier run left are removed first, because the page adopts the newest usable bill and would
  otherwise put a spent one back on screen.
- `packages/web/src/features/settings/storage-section.tsx` — the approval's result moved out of the
  bill's own branch, with the reason written where it lives.
- Counter-proofs, each with a web rebuild: the candidate table's rule column hard-wired turns the
  first test red; a pin no longer removing its row from the executable set turns the third red;
  dropping the re-read after a restore turns the second red on the empty trash; and moving the
  result back inside the bill's branch turns the second red on the result itself.
- Neighbouring regression, same process and data root: the storage page's failure, settings-refusal
  and trash-refusal specs beside it — nine tests in all.

## Compatibility

No interface or stored-data change. The page draws the same sentence in the same place after an
approval; what changed is that it now survives the bill it is about.
