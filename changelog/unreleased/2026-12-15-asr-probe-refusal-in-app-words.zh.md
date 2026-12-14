# 语音输入的连通性检查失败时，原因用应用自己的话说

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `settings`

[English](2026-12-15-asr-probe-refusal-in-app-words.md)

「设置 → 服务器 → 语音输入」里的「测试连通性」在检查跑过但连不通时回 `ok: false`。
检查结果里只有 `message`，于是产品自己命名的失败（连不上、密钥被拒、超时）在中文设置页里
印出的是英文句子 —— 尽管同一批错误码在词典里早就为录音失败写好了本地化句子。服务商自己的
拒绝仍然只有服务商的原话可依。

现在检查结果还会带回失败的错误码，设置页遇到认识的码就用读者的语言说（与 `apiErrorText`
读同一张 `byCode` 表），服务商自己的原话或没收录的码仍保留原消息。

## 细节

- `packages/server/src/services/asr.ts` —— `AsrProbe` 为 `AsrError` 带上 `code`，`probeAsr`
  在 `ok: false` 时一并返回。
- `packages/server/src/api/types.ts` —— `AsrTestResponse` 多一个可选 `code`
  （`AsrErrorCode`，与转写路由共用）。
- `packages/web/src/features/settings/asr-probe.ts` —— `speechProbeFailureText` 认识的码取本地化
  句子，否则退回服务端的消息。
- `packages/web/src/features/settings/asr-section.tsx` —— 检查的结论改用它。
- 测试：`packages/server/test/asr.test.ts` 断言服务商拒绝、连不上与密钥被拒时的错误码；新单测
  `packages/web/test/asr-probe.test.ts`；`packages/web/e2e/asr-page.spec.mjs` 既有的检查用例补上
  一条带码的拒绝在中文界面里的显示。
