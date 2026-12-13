# 聊天 Markdown：单个波浪号不再吞掉两个区间之间的粗体

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `chat-markdown`

[English](2026-12-14-single-tilde-keeps-bold.md)

回复里的 Markdown 按 GFM 解析，但删除线从不渲染：各端都把 `delete` 节点还原成模型敲的波浪号。
问题在于**单个** `~` 也会配成删除线，于是同一段里的两处区间写法把中间的一切都并进那个跨度：

```
耗时 3~5 天，进度 **10~20%**，其余照旧
```

`**10` 在删除线内部被读成正文，粗体配不上对，读者看到的是星号。现在只解析 `~~`（`singleTilde:
false`），单个 `~` 按正文处理；`~~` 照旧解析、照旧还原成两个波浪号，`~30 秒`、`3~5 天` 与 `~d~`
的显示与以前一致。Web App 的对话记录与四个聊天渠道共用这条规则。

## 细节

- `packages/ui/src/components/content/prose/markdown-plugins.ts` —— `remarkGfm` 改为
  `[remarkGfm, { singleTilde: false }]`。
- `packages/server/src/runtime/messaging/markdown.ts` —— 消息渠道那个共享处理器同样传
  `{ singleTilde: false }`。
- 两处 `remark-literal-tildes` 的说明改了措辞：remark-gfm 不是「没有开关」，而是没有「关掉删除线、
  留着其余 GFM」的开关；单个波浪号本来就不该开一个跨度。
- 回归：`packages/ui/test/remark-literal-tildes.test.ts` 与服务端
  `test/messaging-markdown.test.ts` 各加一条——两处区间之间的粗体保持粗体，`~d~` 与 `~30 秒`
  保持正文，`~~gone~~` 仍按两个波浪号显示。
