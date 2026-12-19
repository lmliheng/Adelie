# 忽略提醒的写入被拒时，原因留在提醒旁边，不再只弹通知

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `ui`, `web`

四个可忽略的更新提醒（用量 / 模型 / Agent / 插件页的 `TodoNotice`）把整份忽略标记经
`PUT /api/me/prefs` 写回；写入被拒时，唯一的说明是一条几秒后自己消失的 toast，而提醒本身照旧
挂在页面上。

- `packages/ui` 的 `TodoNotice` 增加可选的 `refusal`，画在提醒正文下面。
- `packages/web` 的 `dismissTodo` 改为返回本地化后的拒绝句子（经 `refusalText`）、失败时不改
  标记以便重试，四个页面把这句话留在提醒旁边直到下一次尝试或切换 Project。
- 测试：新增 `todo-dismissal-refusal` 单测走真实的 prefs 读写与整表合并；UI 的提醒用例断言
  拒绝槽只在有句子时出现。
- 无接口改动、无新依赖。
