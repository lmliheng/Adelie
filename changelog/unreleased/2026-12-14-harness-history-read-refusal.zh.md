# Harness 历史的读取被拒时，原因用应用自己的话说：版本列表、两次表之间的变化、一个版本的模块树

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `harness`

[English](2026-12-14-harness-history-read-refusal.md)

命令面板里的「Harness 历史」读三样东西：这台服务器提交过的版本列表、两次记录之间的接口表变化、
一个版本的整棵模块树。三者被拒时（登录过期、服务端 500、那个版本的表已被清掉）都原样印出服务端的
消息 —— 而服务端的消息只有英文，中文界面上因此出现 `Internal server error`；没走到服务端的失败还会
印出 JavaScript 的原始错误文本。

现在这些句子都走应用其余地方同一条规则：按错误码说成本地语言（`lib/api-error.ts` 的 `refusalText`），
页面自己发现的条件保留它自己的话。

## 细节

- `packages/web/src/features/harness/harness-history-overlay.tsx` —— 版本列表首读与重读、回滚那次写、
  以及两次表之间的变化，四处改为报 `refusalText(err)`。
- `packages/web/src/features/harness/module-tree-view.tsx` —— 模块树的读取同样。
- 回归：`packages/web/e2e/harness-history-read-refusal.spec.mjs` 三条 —— 三处各桩一个带英文消息
  `RAW ENGLISH SERVER MESSAGE` 的 500，界面都必须显示「服务器内部错误，请稍后重试。」，且屏幕上不
  出现那句英文。
- 未改：回滚被拒时那一句来自运行时记下的 `lastRollback.error`（平台自己的话，不是一次请求的答复），
  它没有错误码可依，仍照原文显示。
