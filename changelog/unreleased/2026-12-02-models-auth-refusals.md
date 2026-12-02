# The Models page's authorization refusals speak the reader's language

- **Date:** 2026-12-02
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-02-models-auth-refusals.zh.md)

The Models page authorizes a key group by handing the browser to the provider and polling the
server-side flow: Penguin Go through its own relay, ModelScope through the harness's bridge, and
the PKCE providers through their own authorization pages. A failed attempt in any of those three
chains reached the dialog — and the chat, for a key that has gone stale — through
`apiErrorText`, which derives its sentence from the error **code**. None of their codes was in
the table, so a Chinese dialog ended in the server's English line: after the box could not reach
the relay, the dialog read "Penguin Go could not be reached."

Each of those refusals now has its own sentence in both locales, saying what went wrong and what
to do next — the network, the platform refusing, an answer this version cannot read, a result
that can no longer be written, and a flow that has expired or already been used.

## Details

- `packages/web/src/lib/strings.ts`, `packages/web/src/lib/strings-en.ts` — `errors.byCode` gains
  the eight codes the authorization chains answer with (`platform_unreachable`,
  `platform_start_failed`, `platform_sync_failed`, `platform_reauthorization_required`,
  `platform_auth_not_retryable`, `platform_auth_flow_used`, `platform_auth_flow_not_found`,
  `modelscope_auth_flow_not_found`) and the PKCE dialog's two (`model_oauth_flow_not_found`,
  `model_oauth_flow_used`). `bad_request` stays on the server's own words, as it does for the
  device and machine families: a 400 from these routes names the field it wanted.
- `packages/web/test/api-error-text.test.ts` — one case pinning that every code in both
  dictionaries reads as a sentence of its own (ten distinct texts, Chinese in the Chinese
  dictionary), so a later code added to a chain without a sentence fails here rather than in a
  user's dialog.

## Compatibility

Behavior only — no route, answer shape or component changed. A code that is still unmapped keeps
falling back to the server's message, exactly as before.
