# a failed ignore-rules read stays in the rule box instead of reading as "no rules yet"

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

On the cost center's 已忽略 view, when the request that lists the Project's ignore rules failed,
the rule box showed the same "No ignore rules yet." line as a Project that has none, and only a
six-second toast mentioned the failed read. For those seconds the page declared the Project
rule-less — and with it that nothing was being held back — for a list that never arrived.

- `IgnoreRulesBox` gains a `loadRefusal` slot (drawn in place of the empty state, with the server's
  reason and a Retry button beside it) and an optional `onRetry` handler; the panel keeps that
  sentence in state instead of calling `toastError`, clears it when a read succeeds, and Retry
  bumps the same rules version the add/undo path uses to re-read.
- New copy `usage.errorsIgnoreRulesRefused` in both dictionaries; the empty state is now drawn
  only when the list really answered with no rules.
- Tests: `errors-panel.test.ts` covers the refusal in place of the empty state, the Retry button
  only when a handler is passed, and both locales; `errors-rules-read-refusal.spec.mjs` refuses
  the GET against the real server and checks the sentence outlives a toast, the empty state is
  not claimed, and Retry lets the read through and clears the sentence.
- No API change, no new dependency.
