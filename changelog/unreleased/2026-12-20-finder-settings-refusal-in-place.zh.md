# 「打开系统设置」被拒时，原因留在「无法读取此文件夹」框里，不再只弹通知

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

Workspace 选择器的「无法读取此文件夹」提示框里，「打开系统设置」会请桌面壳打开隐私与安全性设置
窗格。这个请求本身失败时，原先只有一条几秒后自己消失的 toast 说明，提示框看上去毫无变化。

- 新增 `openSettingsRefused` 纯函数，经 `refusalText` 把错误变成应用自己的句子，说明这个文件夹
  仍然需要手动放行。
- `workspace-finder.tsx` 把这句话留在提示框内、保持不动的按钮旁边，直到下一次尝试或重新读取
  文件夹；拒绝槽与「允许访问」共用，元素标识改为 `finder-box-refusal`。
- 测试：`workspace-finder.test.ts` 覆盖中英两种语言、本地自己抛出的句子与兜底文本；
  `finder-settings-refusal.spec.mjs` 用真服务端摆出 macOS 桌面壳的提示框，验证句子比 toast 活得
  久、壳接受后清掉。
- 无接口改动、无新依赖。
