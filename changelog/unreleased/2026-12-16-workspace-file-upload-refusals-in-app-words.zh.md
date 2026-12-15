# 工作区文件与上传的拒绝说成应用自己的话

- **Date:** 2026-12-16
- **Type:** fix
- **Scope:** `web`

[English](2026-12-16-workspace-file-upload-refusals-in-app-words.md)

工作区文件面板与附件上传路由把拒绝交给公共错误文案映射显示。目录读不出来、文件夹跨文件系统
移动，以及附件上传与发送的几个错误码（等待发送的附件过多、附件已不在服务器上、图片过多、
分片上传不完整、内嵌视频过大）词典里都没有句子，中文界面就会印出服务端英文。

- 词典补上八个码（中英各一份）：`dir_read_failed`、`cross_device`、`too_many_uploads`、
  `upload_missing`、`too_many_images`、`upload_not_found`、`upload_incomplete`、`video_too_large`。
- 预览的三个码（`doc_legacy` / `preview_unavailable` / `docx_unreadable`）有意不补：文件面板
  已经用自己的本地句子回答它们，不走错误码映射。
- 测试：`api-error-text.test.ts` 补一组工作区与上传拒绝的中英用例；`first-send-refusal.test.ts`
  另钉住发送被拒时的附件码读的是本地化句子，而不是服务端原话。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
