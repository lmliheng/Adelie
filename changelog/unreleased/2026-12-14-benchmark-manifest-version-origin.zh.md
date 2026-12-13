# 评估中心：基准包带上版本与来源，与 PenguinHarness 0.2.22 同格式

- **Date:** 2026-12-14
- **Type:** feat
- **Scope:** `evaluation`

[English](2026-12-14-benchmark-manifest-version-origin.md)

基准的清单 `benchmark_config.toml` 以前只有标题、说明、每题跑几次与状态：从别处按上游 0.2.22 的
benchmark package 格式搬一个包进来，版本与出处就丢了。现在清单按同一份格式读写 —— 新建基准写
`id`、当天的版本号与来源（手动创建 `manual`、AI 设计 `agent`、内置示例 `builtin`），导入的包认得
它的语义版本与 git 提交。

基准详情页在题目数后面显示版本与来源（例如「版本 2026.12.14.1 · 手动创建」）。两套评测技能的说明
补上了调用方怎么确定模型对、哪些文件与凭据不许读，以及改题或改状态时怎么升版本。

## 细节

- `packages/core/src/benchmark-format/` —— 上游 0.2.22 的清单 / 记分板格式，原样收进内核
  （`manifest.ts`、`scoreboard.ts`、`dates.ts`、`atomic-write.ts`、`plain-file.ts`）。
- `packages/server/src/services/benchmark-service.ts` —— 新建基准按新格式写清单；读取时新旧键都认，
  目录名与清单 `id` 冲突的那份按损坏清单处理。
- `packages/web/src/features/benchmark/benchmark-detail.tsx`、`packages/web/src/lib/strings{,-en}.ts` ——
  详情页元信息行加上版本与来源。
- `plugins/agent-tuning/skills/{agent-evaluation,benchmark-design}/SKILL.md` —— 调用约定与版本规则。
