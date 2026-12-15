# 组织与频道的拒绝说成应用自己的话

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `web`

[English](2026-12-15-organization-refusals-in-app-words.md)

组织服务与它的频道、工单、手册路由答的码，会被频道对话框、频道输入框以及员工 / 工单 / 手册页面
交给公共错误文案映射显示。其中十二个码没有进词典，中文页面就印出服务端的英文句子 —— 包括频道
归档后输入框无法发送、频道 id 重名、@ 了非成员，以及工单不是本人所有。

- 词典补上这十二个码（中英各一份），每条说清处境与下一步：`channel_not_found`、
  `channel_exists`、`channel_archived`、`not_a_member`、`mention_not_member`、
  `invalid_principal`、`not_employee_session`、`not_ticket_owner`、`all_hands_immutable`、
  `slug_required`、`invalid_workspace`、`invalid_path`。
- 测试：`api-error-text.test.ts` 补一组组织拒绝的中英用例；频道拒绝的两份单测与
  `channel-send-refusal.spec.mjs` 原先钉着旧的英文回退，改为期待本地化句子。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
