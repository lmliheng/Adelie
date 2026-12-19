# 插件文档翻译的默认模型缺失，说成应用自己的话

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

[English](2026-12-19-plugin-translation-default-model-missing-in-app-words.md)

插件详情的在线翻译把失败作为 SSE `error` 事件流回来。当当前项目的默认模型指向模型列表里
已不存在的那一条时，`ProjectConfigService.completeText` 答 `{ code: "no_model", message:
"The default model <provider>/<id> is not in this Project's model list." }`。翻译面板经
`pluginTranslationErrorText` → `apiErrorText` 显示它，而那里只认更早的
`no_translation_model` / `no_default_model` 两个码，中文界面就把服务端英文印在 `翻译失败：` 后面。

- 两本词典各补 `plugins.translateDefaultMissing`：由应用说明当前项目的默认模型不在模型列表里，
  并指向「设置 › 模型」。
- `pluginTranslationErrorText` 把流里的 `no_model` 映射到这句，且不带 `翻译失败：` 前缀
  （它和缺少翻译模型一样是配置状态，不是一次调用失败）。
- 测试：`plugin-translation.test.ts` 断言两种语言都用应用自己的句子、不落回服务端原话。
- 无接口改动、无新依赖。
