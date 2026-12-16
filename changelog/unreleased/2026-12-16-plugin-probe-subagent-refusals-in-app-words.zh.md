# 插件设置、代理测速与子智能体的拒绝说成应用自己的话

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[English](2026-12-16-plugin-probe-subagent-refusals-in-app-words.md)

插件设置卡、代理连通性测速块与子智能体面板把拒绝交给公共错误文案映射显示。设置组已经不在了
（`plugin_config_unknown`）、测速目标不在列表里（`probe_target_not_found`）、子会话正忙接不了
消息（`subagent_busy`）这三个码词典里都没有句子，中文界面就会印出服务端英文。

- 词典补上三个码（中英各一份）：`plugin_config_unknown`、`probe_target_not_found`、
  `subagent_busy`。
- `plugin_config_invalid` 有意不补：保存框要从服务端句子里取出被拒绝的字段名，补一句会把它盖掉。
- 测试：`api-error-text.test.ts` 补这三个码的中英用例；`plugin-config-save`、`proxy-probe`、
  `subagent-send-refusal` 各钉住自己的本地化句子；子智能体发送拒绝的真浏览器用例改用一个
  未映射码，继续覆盖「服务端原话兜底」。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
