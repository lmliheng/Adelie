# 输入框一次附很多张图片时，逐张上传而不是攒成一个巨大的请求

- **Date:** 2026-12-15
- **Type:** feat
- **Scope:** `web`, `server`

[English](2026-12-15-staged-composer-image-uploads.md)

以前发送带一批图片的消息时，每张图都以 base64 塞进 task（或 steering）请求，二十张照片
合成一个几兆到几十兆的请求体：浏览器拼起来就慢，还可能在请求体上限处整条被拒。现在每张
图片各自上传到新的暂存路由，消息里只用 id 引用；服务端在校验之前把这些 id 解析回原来的
内联部分，所以下游（草稿箱、模型请求、轨迹）都不用改。

- **暂存路由。** `POST /api/me/uploads?kind=image|file&name=…&type=…` 接收原始字节，沿用
  与内联部分相同的单文件上限，把副本放在该用户的暂存目录下保留 24 小时（每人最多 100 个），
  返回 `{ uploadId, size }`；`DELETE /api/me/uploads/:uploadId` 删除一个。消息被接受后，
  它消费的暂存副本随即删除；被拒绝的发送会保留副本，重试还能用。
- **消息引用。** task 输入的部件可以带 `{ type: "image_url", uploadId }`（或暂存文件），
  steering 消息的 `images` / `files` 条目也可以带 `{ uploadId }`。服务端在原有校验之前把每个
  引用解析成它代表的 data URL，解析出的字节计入单条消息的附件合计上限；副本已删除、过期或
  属于别人时返回 `upload_missing`。
- **图片数量上限。** 一条消息最多 20 张图片：输入框在选图时即拒绝超出部分，task 与 steer
  路由超出时返回 `400 too_many_images`，该上限经 `/api/me` 的 `uploadLimits.imageMaxCount`
  下发。
- **旧版服务端照常可用。** 服务端没有暂存路由（这次改动之前的版本）时，输入框自动退回
  原来把图片内联发送的方式。

## 细节

- `packages/server/src/services/upload-staging.ts` —— 暂存存储（按用户哈希分目录、流式
  限制大小、过期清理、`resolveTaskInput` / `resolveSteer`）。
- `packages/server/src/http/routes/uploads.ts` —— `/api/me/uploads` 路由组，挂在
  `packages/server/src/http/routes/me.ts` 下面。
- `packages/server/src/http/routes/sessions.ts` —— task 与 steer 路由入口解析暂存引用，接受
  后消费它们；`packages/server/src/api/types.ts` 增加引用形状与 `UploadLimits.imageMaxCount`。
- `packages/web/src/api/upload-staging.ts` —— 把输入框的 data URL 解码成 `Blob` 上传（失败
  时清理）；`packages/web/src/features/chat/message-upload-progress.ts` 在发送前把消息的图片
  暂存到会话所在机器，并用角落进度卡片跟踪字节。
- `packages/web/src/features/chat/chat-input.tsx`、`attachment-refusal.ts`、`lib/strings*.ts`
  —— 单条消息图片数量的拒收提示。
- 测试：`packages/server/test/upload-staging.test.ts`（8 条）、
  `packages/web/test/upload-staging.test.ts`（9 条）、
  `packages/web/test/message-upload-progress.test.ts` 新增 6 条暂存用例、
  `packages/web/test/attachment-refusal.test.ts` 新增 2 条。
