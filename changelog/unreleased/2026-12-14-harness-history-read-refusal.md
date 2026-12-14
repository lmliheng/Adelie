# Harness history's reads say why in the app's words: the version list, the changes between two tables, a version's module tree

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `harness`

[中文版](2026-12-14-harness-history-read-refusal.zh.md)

"Harness history" in the command palette reads three things: the versions this server has
committed, what changed between two recorded interface tables, and one version's whole module
tree. Each drew a refusal as the server wrote it — and the server's messages are English-only,
so a Chinese screen printed `Internal server error`; a failure that never reached the server
printed raw JavaScript error text.

Every one of those sentences now goes through the same rule the rest of the app uses: text by
the error's code (`refusalText` in `lib/api-error.ts`), with a condition the page raised itself
keeping its own words.

## Details

- `packages/web/src/features/harness/harness-history-overlay.tsx` — the list's first read and
  reload, the rollback write, and the diff between two tables report `refusalText(err)`.
- `packages/web/src/features/harness/module-tree-view.tsx` — the module tree's read does the same.
- Regression: three cases in `packages/web/e2e/harness-history-read-refusal.spec.mjs` each stub a
  500 with the English message `RAW ENGLISH SERVER MESSAGE` and hold the overlay to
  `服务器内部错误，请稍后重试。`, with the English message absent from the screen.
- Not changed: a refused rollback's sentence comes from the runtime's recorded
  `lastRollback.error` (the platform's own words, not a request's answer); it has no code to
  localize by and still shows as written.
