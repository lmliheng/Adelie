# 命令策略保存的拒绝说成应用自己的话

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[English](2026-12-16-command-policy-refusals-in-app-words.md)

项目设置的安全策略页把整块 `[command_policy]` 一次 PUT 上去；服务端对规则列表、规则正则与
拦截开关的校验答 400，错误码是 `invalid_rules` / `invalid_rule_pattern` / `invalid_enabled`，
英文句子里带着路由的常量或规则名。页面经 `commandPolicySaveRefused` → `refusalText` 显示，
但词典里没有这三个码的句子，中文界面就印出了服务端英文。

- 词典补上 `invalid_rules` / `invalid_rule_pattern` / `invalid_enabled`（中英各一份）。页面的
  规则编辑器本来就在本地校验正则、并镜像了路由的条数与长度上限，所以这三条只是兜底。
- 测试：`api-error-text.test.ts` 补三个码的中英用例；`command-policy-save-refusal.test.ts`
  补拒绝槽取本地句子的用例，原来那条「规则编辑的拒绝不改写开关」的用例改用未映射的码。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
