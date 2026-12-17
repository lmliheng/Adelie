# 从回复分叉对话的拒绝说成应用自己的话

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

[English](2026-12-18-fork-position-refusal-in-app-words.md)

从某条回复分叉对话（`POST /api/sessions/:id/fork`）时，选中的位置不再是已完成的任务边界就答
400 `invalid_fork_position`。`services/trace-service.ts` 的 `forkSessionTrace` 用这一个码覆盖九种
具体原因（回复不在了、不是最终的助手回复、落在压缩摘要里、属于未完成的请求、还没完成、Trace 缺
元数据等），是哪一种只在服务端英文原话里。回复页脚的分叉确认框经 `refusalText` 显示这句拒绝，
而词典里没有这个码，中文界面就只印出那句英文。

- 两本词典各补 `invalid_fork_position`。
- `apiErrorText` 对这个码同样把服务端原话用 `errors.detailNote`（「服务器原话：…」）接在本地主句
  后面。
- 测试：`api-error-text.test.ts` 覆盖中英句子的主句加附注与空原话情形；`session-fork` 的 e2e 也
  钉住确认框里的本地主句。
- 无接口改动、无新依赖。
