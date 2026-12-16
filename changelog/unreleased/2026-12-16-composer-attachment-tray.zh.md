# 输入框选好图片就开始上传，每张图都有进度和重试

- **Date:** 2026-12-16
- **Type:** feat
- **Scope:** `web`

[English](2026-12-16-composer-attachment-tray.md)

选好一批图片后，不用等到点发送才开始干活。每张图片立刻变成一块缩略图，在后台工作线程里解码、
缩小（最多同时处理两张，页面不卡），然后各自用原始字节通过 HTTP 上传到暂存路由。缩略图上会显示
正在处理、上传进度，或者失败的原因——点一下失败的图片就能重试。消息里只用上传 id 引用它们，
所以发送时的请求体很小。

- **工作线程与规范化。** `lib/attachment-tray` 在 `OffscreenCanvas` 工作线程里用
  `createImageBitmap` 解码每张图（没有工作线程时退回页面主线程），发送副本长边不超过 2000px、
  大小约 1.5MB；本来就在这两个界限内、格式通用的图片原样发送。超过 50MB 的原图在打开前就被拒收。
- **逐张状态与重试。** 每张图都显示处理中、上传百分比，或失败原因；上传失败的点击即重试。
  还有图片在上传或失败时按发送会明确提示，不会悄悄漏掉。
- **按单张上传。** 图片传完后消息只带 `{ uploadId }`。交接给别的智能体、草稿换到另一台机器，
  或者服务端不支持暂存时，退回内联 data URL。
- **文件附件保持原路。** 文件仍走本仓已有的大文件直传 / 分片上传：小文件内联，2MB 以上直传
  会话草稿箱，8MB 以上并行分片，发送时显示上传进度卡。这样大文件不会在服务端被再转成一遍
  base64。

## 细节

- `packages/web/src/lib/attachment-tray/` —— 图片托盘存储（`tray.ts`）、图片工作线程与规划
  （`image-plan.ts`、`image-process.ts`、`image-worker.ts`、`prepare-image.ts`），以及用 XHR
  带进度的暂存上传（`stage-upload.ts`）。
- `packages/web/src/features/chat/chat-input.tsx` —— 输入框的图片改由托盘管理；发送和
  steering 按上传 id 引用图片，召回的消息图片也还原进托盘。文件芯片和 `ComposerFile` 路径不变。
- `packages/web/src/features/chat/attachment-refusal.ts`、`packages/web/src/lib/strings*.ts` ——
  图片数量上限与上传状态的提示文案（中英）。
- `packages/web/src/features/chat/chat-page.tsx` —— steering 透传暂存后的图片结构，文件仍先解析
  成草稿箱路径。
- 测试：`packages/web/test/attachment-tray.test.ts`、`packages/web/test/image-plan.test.ts`，
  以及 `attachment-refusal.test.ts` 里新增的托盘超量拒绝用例；`e2e/attachment-refusal.spec.mjs`
  的图片源上限改为 50MB。
