# Agent API 密钥删除的拒绝说成应用自己的话

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[English](2026-12-17-agent-api-key-refusal-in-app-words.md)

删除 Agent API 密钥（`DELETE …/api/keys/:keyId`）时，如果这条密钥已经不在了（在别的标签页删过，
或列表已经过期），服务端答 404 `key_not_found`。API 标签页的删除确认框经 `apiErrorText` 显示
这条拒绝，而词典里没有 `key_not_found`，中文界面就印出服务端的英文句子（「This Agent has no key
with that id.」）。

- 两本词典各补 `key_not_found`：一句说这个 Agent 已经没有这条密钥，并指向关掉对话框、刷新页面看
  当前列表。
- 测试：`api-error-text.test.ts` 覆盖这个码的中英句子；`agent-api-tab.test.ts` 钉住被拒的删除会
  交出本地句子而不是线上原话。
- 无接口改动、无新依赖。
