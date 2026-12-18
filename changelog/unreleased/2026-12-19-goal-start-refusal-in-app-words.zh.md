# 目标模式没能启动，拒绝说成应用自己的话

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

[English](2026-12-19-goal-start-refusal-in-app-words.md)

目标模式下发送消息（带 `goal` 的 `POST /api/sessions/:id/tasks`）时，若 goal 插件的
`user_prompt` 钩子没有给出第一轮上下文（插件装着，但钩子没返回可发的内容），服务端答 500
`goal_start_failed`，英文原话是 `The goal plugin's user_prompt hook gave no round-1 context.`。
这条发送由发送框经 `sendRefusalLine` → `apiErrorText` 显示，而词典里没有这个码，中文界面就印出
服务端英文。

- 两本词典各补 `goal_start_failed`：由应用自己说明目标模式没能启动、goal 插件没有给出第一轮
  内容，检查插件是否完整并确认钩子包启用后再试一次。
- 测试：`api-error-text.test.ts` 断言两种语言都本地化、不落回服务端原话；
  `message-send-refusal.test.ts` 钉住发送框那条拒绝句。
- 无接口改动、无新依赖。
