# 会话历史加载失败时，原因用应用自己的话说

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `chat`

[English](2026-12-14-session-history-refusal.md)

会话历史被拒时（会话已不存在、服务端拒绝了请求，或服务端内部出错），对话区会印出
`历史消息加载失败：<服务端的英文消息>`。中文界面上，本该说明发生了什么的位置于是留下了
服务端的英文句子；往上滚动补拉更早历史时的 `older.error` 里也留着同一条英文原文。

两处现在都走 `refusalText(err)` —— 应用里其它每一处拒绝都遵循的规则：服务端给出的答复按错误码
说成读者的语言，页面自己发现的条件保留它自己的话，没有收录的码仍退回服务端消息。

## 细节

- `packages/web/src/lib/omni/stream-controller.ts` —— 首次加载与往上补拉都把 `e.message` 换成
  `refusalText(e)`。
- 测试：`packages/web/test/stream-controller.test.ts` 补两条单测，分别覆盖首次加载与补拉时服务端
  拒绝在中英文两种语言里的措辞。
