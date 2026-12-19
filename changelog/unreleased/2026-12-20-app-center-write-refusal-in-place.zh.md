# 应用中心的写入被拒时，原因留在页面上，不再只弹通知

- **Date:** 2026-12-20
- **Type:** fix
- **Scope:** `web`

应用中心页（/apps）有两类写入：读者自己的应用排列（`PUT …/app-center/layout`）与隐藏 / 重新
显示一个工作流（`PUT …/app-center/:agent/:workflow`）。被拒时原先只有一条几秒后自己消失的
toast 说明，页面上的网格照旧不变。

- 新增 `appsWriteRefused` 纯函数，经 `refusalText` 把错误变成页面自己的句子，说明是排列、隐藏
  还是重新显示失败，以及是哪一张应用。
- `apps-page.tsx` 把这句话放在页面顶部的危险色 `Notice` 里，留到下一次尝试或切换 Project；
  排列被拒时仍重新读取服务端保存的顺序。
- 测试：新增 `apps-write-refusal` 单测，覆盖中英两种语言、本地自己抛出的句子与兜底文本。
- 无接口改动、无新依赖。
