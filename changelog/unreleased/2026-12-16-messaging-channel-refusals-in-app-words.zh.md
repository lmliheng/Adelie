# 渠道绑定与扫码的拒绝说成应用自己的话

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[English](2026-12-16-messaging-channel-refusals-in-app-words.md)

渠道绑定卡与两张扫码连接卡把保存、测试连接、开关与测试消息的拒绝交给公共错误文案映射显示。
词典此前只收过飞书与 Telegram，QQ、微信、邮箱三个渠道剩下的错误码会让中文界面印出服务端英文：
尚未绑定或尚未收到消息、测试消息发送失败、缺少凭证，以及扫码失败或扫码任务已结束。

- 词典补上十六个码（中英各一份）：`qq_not_bound`、`qq_no_chat`、`qq_send_failed`、
  `qq_secret_required`、`qq_scan_failed`、`qq_scan_task_unknown`，微信的六个（`wechat_not_bound`、
  `wechat_no_chat`、`wechat_send_failed`、`wechat_token_required`、`wechat_scan_failed`、
  `wechat_scan_task_unknown`），以及邮箱的四个（`email_not_bound`、`email_no_chat`、
  `email_send_failed`、`email_auth_code_required`）。`*_send_failed` 只作兜底 —— 平台自己的
  原话在时，测试消息一行仍显示那句原话。
- 测试：`api-error-text.test.ts` 补一组渠道拒绝的中英用例；QQ / 微信扫码步进单测与测试消息拒绝
  单测原先钉着英文回退或空详情时的通用句，改为期待本地化句子。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
