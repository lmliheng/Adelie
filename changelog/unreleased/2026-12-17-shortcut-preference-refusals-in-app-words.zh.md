# 快捷键与快捷指令保存的拒绝说成应用自己的话

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[English](2026-12-17-shortcut-preference-refusals-in-app-words.md)

`PUT /api/me/prefs` 会校验账号的 `keybindings` 与 `draftShortcuts`，不合规时答 400
`invalid_keybindings` / `invalid_draft_shortcuts`。快捷键页经 `refusalText` 显示保存被拒的原因，
草稿页的快捷指令编辑器经 `apiErrorText` 显示；词典里原本没有这两个码，中文界面就印出了带着
内部字段名（`keybindings.linux.…`）的服务端英文句子。

- 词典补上 `invalid_keybindings` / `invalid_draft_shortcuts`（中英各一份）。两个编辑器本来就在
  本地按同一套规则校验、并镜像了服务端的条数与长度上限，所以这两句只是兜底、不丢页面上看不到
  的细节。
- 测试：`api-error-text.test.ts` 补两个码的中英用例；`shortcut-save-failure.test.ts` 钉住快捷键
  页的拒绝句取本地句子、而不是服务端的字段名。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
