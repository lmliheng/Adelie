# 插件部署的拒绝说成应用自己的话

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[English](2026-12-17-plugin-deployment-refusals-in-app-words.md)

项目的插件部署（`/api/projects/:p/plugins/installed`）在请求的插件没有随当前构建提供时答 400
`plugin_not_shipped`，在项目的插件表读不出来时（例如 `.project_config.toml` 被改坏）答 400
`invalid_plugins_file`。插件页的安装确认框与沙箱卡片的安装提示都经 `apiErrorText` / `refusalText`
显示，而词典里两个码都没有，中文界面就印出服务端英文（里面还带着包名或解析报错）。

- 两本词典各补 `plugin_not_shipped` 与 `invalid_plugins_file`：各说处境与下一步，不把内部路径或
  解析报错念给用户。
- 测试：`api-error-text.test.ts` 覆盖两个码的中英句子；`sandbox-backend-refusal.test.ts` 钉住
  被拒的安装请求按码读出本地句子。
- 无接口改动、无新依赖。
