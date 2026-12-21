# a failed compaction under "compact, then switch" keeps its sentence above the input card

- **Date:** 2026-12-22
- **Type:** fix
- **Scope:** `web`

The mid-chat thinking-level confirmation offers "compact, then switch": the compaction is only
started there (202) and the pick is held until it settles. When that compaction ended without
completing (failed or aborted), the switch was applied anyway — as designed — but the notice
only arrived as a toast that dismissed itself after six seconds, over a composer whose picker
already read the new level and a transcript whose compaction row was left behind.

- The sentence now stays above the input card, in the same slot a refused thinking-level write
  uses (`thinking-refusal`, `role="alert"`), until the next pick replaces it; it is no longer
  raised as a notification. If the follow-up PATCH itself is refused, that refusal replaces the
  sentence, as before.
- Tests: `thinking-switch-compact-failed.spec.mjs` drives a real Session, has the mock reject
  only the compaction request (the one carrying the default compaction prompt) with 400, and
  checks the sentence is above the card rather than in the notification stack, is still there
  past six seconds, and the picked level was pinned.
- No API change, no new dependency, no new copy.
