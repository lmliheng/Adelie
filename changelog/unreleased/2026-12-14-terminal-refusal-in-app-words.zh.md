# 终端被拒时，原因用应用自己的话说：创建、连接与状态行

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `terminal`

[English](2026-12-14-terminal-refusal-in-app-words.md)

终端接口拒绝请求时 —— shell 起不来、每个用户的终端数到了上限、工作目录不存在或不是目录、
终端已经退出、或者页面想重新连上一个已经被回收的终端 —— 停靠面板的选择器、它的通知，以及独立
终端页的状态行会印出服务端的英文消息（或者整行 `METHOD /path → status <json>`）。中文界面上，
本该说明发生了什么的位置于是留下了英文。

现在这些拒绝都走应用其余地方同一本词典：每个终端错误码在中英文里各有一句；从 HTTP 失败详情里
把 JSON 响应体读回来（既认嵌套的 `error` 形状，也认扁平的形状）；没有收录的码仍退回服务端消息。
`terminal is gone` 与只连接既有终端时那句「终端已不存在」也一并本地化。

## 细节

- `packages/web/src/features/terminal/terminal-refusal.ts` —— 从 HTTP 失败详情里读出拒绝的
  错误码与消息；码在词典里就返回本地化句子。
- `packages/web/src/lib/strings{,-en}.ts` —— 补上 `terminal_limit_reached`、`terminal_exited`、
  `terminal_spawn_failed`、`cwd_not_absolute`、`cwd_not_found`、`cwd_not_a_dir` 的中英文句子
  （终端已不存在复用既有的 `terminal_not_found`）。
- `packages/web/src/features/dock/dock-terminal.ts`、
  `packages/web/src/features/terminal/terminal-connection.ts` 与
  `packages/web/src/features/terminal/terminal-view-pool.tsx` —— 改用这个助手，不再直接显示
  `err.message` 或那句英文状态字面量。
- 测试：助手的新单测、两种语言的词典覆盖、更新过的停靠栏 / 连接单测，以及更新过的端到端期望。
