# Terminal refusals say why in the app's words: create, attach, and the status line

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `terminal`

[中文版](2026-12-14-terminal-refusal-in-app-words.zh.md)

When the terminal API refuses a request — a shell that could not spawn, the per-user limit,
a working directory that is gone or not a directory, a terminal that already exited, or a
shell the page tried to reattach to after it had been reaped — the dock picker, its toast,
and the standalone terminal page's status line printed the server's English message (or the
raw `METHOD /path → status <json>` line). In the Chinese UI that left English in the place
that was supposed to say what happened.

Those refusals now take their words from the same dictionary the rest of the app uses:
each terminal error code has a sentence in both languages, the JSON body is read back out
of the wire detail (both the nested `error` shape and the flat one), and an unmapped code
still falls back to the server's message. `terminal is gone` and the attach-only
"terminal no longer exists" detail are localized too.

## Details

- `packages/web/src/features/terminal/terminal-refusal.ts` — reads a refusal's code and
  message out of a wire detail and returns the localized sentence when the code is mapped.
- `packages/web/src/lib/strings{,-en}.ts` — sentences for `terminal_limit_reached`,
  `terminal_exited`, `terminal_spawn_failed`, `cwd_not_absolute`, `cwd_not_found`,
  `cwd_not_a_dir` (the existing `terminal_not_found` is reused for a gone terminal).
- `packages/web/src/features/dock/dock-terminal.ts`,
  `packages/web/src/features/terminal/terminal-connection.ts`, and
  `packages/web/src/features/terminal/terminal-view-pool.tsx` — use the helper instead of
  showing `err.message` or the English status literal.
- Tests: a unit test for the helper, dictionary coverage in both locales, updated dock /
  connection tests, and updated end-to-end expectations.
