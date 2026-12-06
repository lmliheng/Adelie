# Connecting a machine waits for its server to finish starting, and says why it refuses

- **Date:** 2026-12-06
- **Type:** fix
- **Scope:** `server`
- **PR:** [#1891](https://github.com/Prism-Shadow/penguin-harness/pull/1891)

[中文版](2026-12-06-machine-starting-503.zh.md)

Connecting a machine could fail at the Model sync step with "Models not synced — it answered 503 when asked its projects". The cause was a race with the server that had just started: it binds its port and reads as running before its App exists, and until then every request gets a 503 asking for a retry. The questions a job asks a machine's server now wait that out — between 250 ms and 5 s per ask, for up to a minute — and only then report the last answer.

- When a machine refuses for another reason, the job now says the reason the server gave instead of the status alone.
- A restart is done when the restarted App answers, so "Restarted on port N" means the machine can be used at once.
