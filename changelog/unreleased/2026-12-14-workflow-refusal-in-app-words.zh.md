# 插件自带页被拒时，原因用应用自己的话说：重新加载、恢复、移除与整页加载

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `workflows`

[English](2026-12-14-workflow-refusal-in-app-words.md)

插件自带的页面在聊天旁边，上面那条栏负责重新加载、翻版本历史、移除它。这些动作被拒时 ——
目录在别处被删掉、服务端答 500、登录过期 —— 栏下面那条红字原样印出服务端的消息：中文界面上
一句英文。整页那条路上也一样，而且连没走到服务端的失败都会印出 JavaScript 的原始错误文本。

现在这些句子都走应用其余地方同一条规则：按错误码说成本地语言（`lib/api-error.ts`），页面
自己发现的条件则保留它自己的话。

## 细节

- `packages/web/src/features/workflows/workflow-tabs.tsx` —— 重新加载、恢复、移除与历史读取
  改为报 `refusalText(err)`，不再是 `err.message`。
- `packages/web/src/features/workflows/workflow-app-page.tsx` —— 整页路线的列表读取同样。
- 回归：`packages/web/e2e/workflow-tabs.spec.mjs` 加一条 —— 桩一个带英文消息
  `Internal server error` 的 500，两处都必须显示「服务器内部错误，请稍后重试。」，且屏幕上
  不出现那句英文。
