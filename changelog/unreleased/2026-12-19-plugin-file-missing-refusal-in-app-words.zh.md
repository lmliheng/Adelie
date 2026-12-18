# 插件里已经不存在的文件，拒绝说成应用自己的话

- **Date:** 2026-12-19
- **Type:** fix
- **Scope:** `web`

[English](2026-12-19-plugin-file-missing-refusal-in-app-words.md)

翻译插件文档（`POST /api/plugins/:plugin/translate`）时，若读者打开的那份文件已不在插件包里
（插件库每次请求都从磁盘重读，插件更新后可能不再有这一份），服务端答 404 `unknown_file`，英文
原话是 `File is not part of the plugin: skills/demo/guide.md`。插件详情的翻译面板经
`pluginTranslationErrorText` → `apiErrorText` 显示这句，而词典里没有这个码，中文界面就印出了
`翻译失败：File is not part of the plugin: …`。

- 两本词典各补 `unknown_file`：由应用自己说明这个文件已经不在插件里（插件可能刚更新过），
  关掉插件详情再重新打开、从文件列表里再选一次就是重试。
- 测试：`api-error-text.test.ts` 断言两种语言都本地化、不落回服务端原话；`plugin-translation.test.ts`
  钉住翻译面板那条带前缀的句子。
- 无接口改动、无新依赖。
