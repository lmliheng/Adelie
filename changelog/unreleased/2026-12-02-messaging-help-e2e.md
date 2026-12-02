# The Email help folds entered the browser suite

- **Date:** 2026-12-02
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-02-messaging-help-e2e.zh.md)

The previous round made the Messaging panel's three help folds read per-channel copy — email no
longer falls through to Feishu. It was checked once with a one-off probe on the real panel, but
nothing pinned it: a later edit to that table, or an inline `channel === …` growing back in the
editor, could quietly restore Feishu's words under the email form and no test would turn red.

This adds it to the browser suite: with 邮箱 selected, the setup fold is titled 如何准备邮箱, its
body talks about SMTP and the authorization code and contains no 飞书; the other two folds
(绑定后会发生什么, 常见问题) are read the same way; switching back to 飞书 brings its own fold
back — so a pass cannot come from a fold that always shows one channel's copy.

## Details

- `packages/web/e2e/messaging-help-per-channel.spec.mjs` — one new test. Each fold's body is
  located through its trigger's `aria-controls`, and read after opening it.

## Compatibility

Tests only. No route, answer shape, component contract or UI copy changed.
