# 通知的拒绝说成应用自己的话

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[English](2026-12-17-notification-refusal-in-app-words.md)

标记一条通知已读（`POST /api/notifications/:id/read`）或管理员撤下一条通知
（`DELETE /api/admin/notifications/:id`）时，如果这条通知已经不在了（别的窗口先处理过，或管理员
刚撤下），服务端答 404 `notification_not_found`。收件箱里已读失败的原因与管理员删除确认框里的
拒绝都经 `apiErrorText` 显示，而词典里没有这个码，中文界面就印出服务端英文（「No notice … for
this account.」）。

- 两本词典各补 `notification_not_found`：说清通知已不在、下一步刷新即可。
- 测试：`api-error-text.test.ts` 覆盖这个码的中英句子；`notifications.test.ts` 钉住收件箱里
  被拒的已读按码读出本地句子、不回显线上英文。
- 无接口改动、无新依赖。
