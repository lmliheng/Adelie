# 魔搭授权失败的原因说成应用自己的话

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `web`

[English](2026-12-15-modelscope-auth-refusals-in-app-words.md)

模型页的魔搭授权对话框把启动、状态查询与重试的失败交给公共错误文案映射，但中转层的五个错误码
（`modelscope_unreachable`、`modelscope_rate_limited`、`modelscope_start_failed`、
`modelscope_auth_not_retryable`、`modelscope_auth_flow_used`）没有进词典，中文对话框里就落着
服务端的英文句子。

- 词典补上这五个错误码（中英各一份），每条说清出了什么事、下一步做什么；措辞与 Penguin Go
  中转那组码一样按不同处境分开。
- 测试：`api-error-text.test.ts` 的授权一组补上它们，中英各验一遍。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
