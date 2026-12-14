# A workflow page's refusals: reload, restore, remove and the full-page load say why in the app's language

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `workflows`

[中文版](2026-12-14-workflow-refusal-in-app-words.zh.md)

A plugin's own page sits beside the chat, and the bar above it reloads it, opens its version
history and removes it. When one of those was refused — the folder was removed elsewhere, the
server answered 500, the session had expired — the red line under the bar printed the server's
message as it came: English, on a Chinese screen. The full-page route did the same in the
middle of the page, and even printed raw JavaScript error text for a failure that never
reached the server.

Every one of those sentences now goes through the same rule the rest of the app uses: text by
the error's code (`lib/api-error.ts`), with a condition the page raised itself keeping its own
words.

## Details

- `packages/web/src/features/workflows/workflow-tabs.tsx` — reload, rollback, remove and the
  history read report `refusalText(err)` instead of `err.message`.
- `packages/web/src/features/workflows/workflow-app-page.tsx` — the full-page route's list read
  does the same.
- Regression: a case in `packages/web/e2e/workflow-tabs.spec.mjs` stubs a 500 with the English
  message `Internal server error` and holds both places to `服务器内部错误，请稍后重试。`, with the
  English message absent from the screen.
