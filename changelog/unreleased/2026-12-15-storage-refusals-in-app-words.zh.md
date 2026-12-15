# 存储台账页的拒绝与条目原因说成应用自己的话

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `web`

[English](2026-12-15-storage-refusals-in-app-words.md)

存储台账页把清理模式、扫描、执行、固定与回收站的拒绝交给公共错误文案映射，但服务端这一族的
错误码（`storage_mode_off`、`plan_expired`、`pinned_path`、`trash_not_found` 等）没有进词典，
中文页面上一出错就印出英文句子；执行失败的行与恢复跳过的条目也直接摆出 `path_not_allowed`、
`target_exists` 这样的标识符。

- 词典补上存储台账这一族的 17 个错误码（中英各一份），每条说清处境与下一步。
- 新增 `storageItemReason`：执行失败与恢复跳过的 `reason` 是产品自己的标识符时按同一张表/
  回收站的两句话显示成读者的语言；操作系统自己的报错文本（例如 rename 失败）逐字保留，
  因为同一路径的两种失败要靠它区分。
- 测试：新增 `storage-item-reason.test.ts`（4 条）、`api-error-text.test.ts` 补存储一族
  （中英各一遍）、`storage-trash-refusal.spec.mjs` 补两条（带码拒绝与恢复跳过原因）。
- 无接口改动、无新依赖、没有新文案之外的结构改动。
