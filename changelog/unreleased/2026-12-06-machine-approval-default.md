# New conversations on another machine start from that machine's approval default

- **Date:** 2026-12-06
- **Type:** fix
- **Scope:** `web`
- **PR:** [#1862](https://github.com/Prism-Shadow/penguin-harness/pull/1862)

[中文版](2026-12-06-machine-approval-default.zh.md)

Fixed: a new conversation on another machine never asked for tool approval, even when that machine's default sandbox preset asks first. The draft page sent the approval mode it had read from this server's Sandbox settings with every create request; it now reads the permission menu and defaults from the server the Session will run on. The create request names an approval mode only when it is a choice — the person's pick, or the Project's own `[default_chat]` setting — and otherwise leaves it to that machine's default preset.

## Details

- Until the machine's settings answer, the draft's permission button shows "…" and stays shut, rather than showing a mode borrowed from another server.
- A draft no longer saves an approval mode nobody picked.
- More… in the permission menu opens the Sandbox settings of the machine the conversation is on — from the draft page, a conversation and the sub-agent panel alike.
