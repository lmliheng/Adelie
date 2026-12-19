# 被限流的请求在重试行里说明原因

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`, `cli`

服务商答 429 时，`request_end.error_code` 记为 `rate_limited`（5.42），与 `network` 分开。
Web 聊天的重连提示与 CLI 的重试行已按 `timeout` / `malformed` / `network` 选择措辞，却没有
`rate_limited` 的分支，被限流的请求便落回「请求失败」这句笼统的话。

- 两本词典（`packages/web/src/lib/strings.ts` / `strings-en.ts`）与 CLI 的 `reconnectLabel`
  （`packages/cli/src/i18n.ts`）现在说出模型服务限流或配额用尽。
- 测试：Web 的重连文案测试与 CLI 的 i18n 测试都断言了两种语言。
- 无接口改动、无新依赖。
