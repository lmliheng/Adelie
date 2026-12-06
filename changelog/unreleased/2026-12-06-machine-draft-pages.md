# Pages opened in a new conversation's draft go with it to the conversation it starts

- **Date:** 2026-12-06
- **Type:** feature
- **Scope:** `web`, `server`
- **PR:** [#1917](https://github.com/Prism-Shadow/penguin-harness/pull/1917)

[中文版](2026-12-06-machine-draft-pages.zh.md)

Pages opened in the browser panel of a new conversation before its first message used to stay with the draft once the message was sent, leaving the conversation's panel empty. A draft now keeps its pages under its own route id, and the first send hands them to the Session it creates — re-opened in that Session's own scope, which is the machine-qualified one when the Session runs on a remote machine. The draft's pages are closed.

- A site's login does not travel: one scope is one conversation, and that separation is deliberate.
- `POST /api/builtin-browser/tabs/session` carries the hand-over; a failure leaves the new conversation with no pages rather than failing a send that already wrote its message.
