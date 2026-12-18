# 导入 Trace 的拒绝说成应用自己的话

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

[English](2026-12-18-trace-import-refusal-in-app-words.md)

在设置里导入 Trace（`POST /api/projects/:p/agents/:a/traces/import`）时，文件不是合法 JSONL、
首条不是 `session_meta`、会话 ID 不合法、分片版本 / 数量 / 顺序不对或某一片属于别的会话等
十几种具体原因，服务端都用 400 `invalid_trace` 作答，具体是哪一种只写在服务端英文原话里（还
可能带着「Shard 3 of 7」或期望 / 实到的分片号）。词典此前只给了这个码一句泛泛的「该文件不是
有效的 Trace 文件。」，把具体原因整条丢掉。

- 两本词典把 `invalid_trace` 改成说明处境与下一步的主句。
- `apiErrorText` 对这个码同样把服务端原话用 `errors.detailNote`（「服务器原话：…」）接在本地主句
  后面，保留「哪一部分不对」。
- 测试：`api-error-text.test.ts` 覆盖中英句子的主句加附注与空原话情形；`trace-import-refusal`
  的 e2e 多一条畸形文件的拒绝，钉住导入行里的本地主句与服务器原话附注。
- 无接口改动、无新依赖。
