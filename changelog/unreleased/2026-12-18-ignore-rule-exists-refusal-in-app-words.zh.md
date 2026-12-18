# 重复忽略规则的拒绝说成应用自己的话

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

[English](2026-12-18-ignore-rule-exists-refusal-in-app-words.md)

在成本中心的异常面板里添加忽略规则（`POST /api/projects/:p/usage/errors/ignores`），若已有
同一条规则（来源、错误码与消息片段都相同），服务端答 409 `ignore_rule_exists`，英文原话是
`This Project already ignores [http] auth.`。忽略确认框经 `apiErrorText` 显示这句，而词典里
没有这个码，中文界面就印出了服务端的英文。

- 两本词典各补 `ignore_rule_exists`：由应用自己说明这条规则已经存在，并指向「已忽略」视图。
- 测试：`api-error-text.test.ts` 断言两种语言都本地化、不落回服务端原话。
- 无接口改动、无新依赖。
