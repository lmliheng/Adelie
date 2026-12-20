# 在文件夹中显示被拒时，原因留在预览上方

- **Date:** 2026-12-21
- **Type:** fix
- **Scope:** `web`

文件面板里，「在文件夹中显示」没能让系统的文件管理器打开文件所在目录时，原先只有一条六秒后自己
消失的通知；预览、文件头和那颗按钮都原样留在屏幕上，像是什么也没按过。

- 预览上方新增拒绝行（`data-testid="files-reveal-refusal"`，与编辑器打不开、保存失败同一位置），
  按文件路径归属，下一次点击先清旧句子；成功时不画任何东西。
- 两本词典补 `files.revealRefused`；新增纯函数 `revealInFolderRefused`，原因按应用统一的
  `refusalText` 规则读出（`reveal_failed` 用本地化句子，不露出服务端英文原话）。
- 测试：`reveal-in-folder-refusal.test.ts` 覆盖服务端错误码、本地自己抛出的句子、空值兜底与英文；
  `files-reveal-refusal.spec.mjs` 在真服务端上把浏览器伪装成桌面壳窗口并拦下 reveal 请求，
  验证句子落在预览上方、通知区为空、七秒后仍在，放行后重试清掉句子；另一条验证句子只跟着自己的文件。
- 无接口改动、无新依赖。
