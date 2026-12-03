# The Benchmark detail page entered the browser suite

- **Date:** 2026-12-03
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-03-benchmark-detail.zh.md)

A Benchmark's own page is where a question bank is read: the cases it holds, the two materials
behind each case, the score over time, and the evaluation table with every recorded round. Only
the routes around it had browser coverage — the manual create form, its delete refusal, and the
Use dialog that hands a Benchmark to an agent — so the page that answers "what is in here, and how
did it go" was measured by nothing. Every number on it is one the scoreboard stores, printed as
stored: a wrong column, a case title that no longer follows its statement, or a dropped Run would
not have turned anything red.

Two tests now cover the reading side. Each case is one row, named by the title its statement's
heading carries and by the directory id an evaluation reports it as; opening one lands on the
statement's own README without a click, with the rubric beside it marked as the material the
tested agent never sees, and both a file below a material and the rubric's README read in the
preview under their own header.

The second test writes one evaluation into the scoreboard and reads it back: the table's runtime
columns and its three stored numbers, then the row's dialog with the series label, the Agent State
version, the summary and the per-case averages. Expanding a case shows every Run with the Session
it ran in. A case title inside that dialog opens the materials above it, and Escape peels that
dialog off first and the evaluation second.

## Details

- `packages/web/e2e/benchmark-detail.spec.mjs` — new: two tests, seeding the Benchmark through the
  API, its extra rubric file and its `scoreboard.yaml` under the data root.
- No source, route, answer shape or copy changed.

## Compatibility

Nothing outside the page changes; the tests read the app the way a reader does.
