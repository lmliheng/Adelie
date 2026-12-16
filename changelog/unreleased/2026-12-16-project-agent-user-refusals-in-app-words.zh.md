# 项目、Agent 与用户管理的拒绝说成应用自己的话

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[English](2026-12-16-project-agent-user-refusals-in-app-words.md)

新建 / 删除项目、新建 / 删除 Agent 与新增用户时，拒绝都交给公共错误文案映射显示（落在字段旁或
确认框的拒绝槽里）。有七个码词典里没有句子，中文界面就会印出服务端英文：`invalid_project_id`、
`project_id_prefix_required`、`cannot_delete_default_project`、`owner_required`、
`invalid_agent_id`、`cannot_delete_builtin_agent`、`invalid_user_id`。

- 词典补上这七个码（中英各一份）。
- 测试：`api-error-text.test.ts` 补这七个码的中英用例。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
