# 会话的沙盒权限拒绝说成应用自己的话

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[English](2026-12-17-sandbox-permission-refusals-in-app-words.md)

创建会话或改会话的权限档（`PATCH /api/sessions/:id`）时可能答两个沙盒错误码——非管理员把文件
或网络权限放宽到超过服务器的沙盒设置是 `sandbox_forbidden`，服务器没有能把网络限制为本机的
沙盒后端是 `sandbox_unsupported`。权限菜单与草稿的首条发送都经 `refusalText` / `apiErrorText`
显示，而词典里两个都没有，中文界面就印出了服务端的英文句子（还带着 `danger-full-access` /
`localhost` 之类的取值）。

- 两本词典各补这两个码：一句说需要管理员、并指向更严格的权限档；另一句说这台服务器没有那样的
  后端、并指向另一个网络选项。
- 测试：`api-error-text.test.ts` 覆盖两个码的中英句子；`permission-refusal.test.ts` 钉住被拒的
  权限切换会把 `sandbox_forbidden` 说成本地句子而不是线上原话。
- 无接口改动、无新依赖。
