# 管理员专属的回滚操作，拒绝说成应用自己的话

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

[English](2026-12-19-admin-only-rollback-refusal-in-app-words.md)

命令面板里的 Harness 历史浮层对所有登录用户都能打开，回滚按钮也照常显示。非管理员按下后
发送 `POST /api/version/history/rollback`，服务端答 403 `forbidden`，英文原话是
`Rollback is admin-only.`（`/api/hmr/*` 的升级路由也答同一个码）。浮层经 `refusalText` →
`apiErrorText` 显示这句拒绝，而词典里没有这个码，中文界面就印出服务端英文。

- 两本词典各补 `forbidden`：由应用自己说明这个操作只有管理员可以执行、请让管理员来操作。
- 测试：`api-error-text.test.ts` 断言两种语言都本地化、不落回服务端原话。
- 无接口改动、无新依赖。
