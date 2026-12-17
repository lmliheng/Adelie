# 会话的创建与恢复拒绝说成应用自己的话

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

[English](2026-12-18-session-refusal-in-app-words.md)

创建会话（`POST /api/projects/:p/agents/:a/sessions`）时，core 对模型或工作区的拒绝被服务端收成
400 `session_create_failed`；恢复会话（`runtime/session-manager.ts` 的 `toUnrecoverableError`）时，
对话记录或它引用的配置已经不在了则答 409 `session_unrecoverable`。这两个码把 core 的错误收成一句话，
具体原因（哪个模型、哪个工作区、哪条记录）只在服务端英文原话里，而词典里没有这两个码，中文界面就只
印出那句英文。

- 两本词典各补 `session_create_failed` 与 `session_unrecoverable`。
- `apiErrorText` 对这两个码把服务端原话用 `errors.detailNote`（「服务器原话：…」）接在本地主句后面，
  不丢掉具体原因。
- 测试：`api-error-text.test.ts` 覆盖两码的中英句子；`first-send-refusal.test.ts` 与
  `message-send-refusal.test.ts` 钉住草稿首条发送与会话发送框的拒绝槽里的主句加附注。
- 无接口改动、无新依赖。
