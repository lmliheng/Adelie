# Evaluation Center: a Benchmark package carries its version and origin, the format of PenguinHarness 0.2.22

- **Date:** 2026-12-14
- **Type:** feat
- **Scope:** `evaluation`

[中文版](2026-12-14-benchmark-manifest-version-origin.zh.md)

A Benchmark's manifest (`benchmark_config.toml`) used to hold only the title, the description, the
per-case run count and the status: importing a package written in upstream 0.2.22's benchmark
package layout lost its version and where it came from. Now the manifest is read and written in
that same format — a new Benchmark records its `id`, the day's version and its origin (a hand-made
one `manual`, one designed by the AI `agent`, a built-in example `builtin`), and an imported
package keeps its semantic version and git commit.

The Benchmark page shows the version and origin beside the case count (for example "版本
2026.12.14.1 · 手动创建"). The two evaluation Skills now also spell out how the caller pins the
model, which files and credentials must not be read, and how the version moves when cases or the
status change.

## Details

- `packages/core/src/benchmark-format/` — upstream 0.2.22's manifest and scoreboard format, taken
  into the core as it is (`manifest.ts`, `scoreboard.ts`, `dates.ts`, `atomic-write.ts`,
  `plain-file.ts`).
- `packages/server/src/services/benchmark-service.ts` — a new Benchmark writes the new manifest;
  reads accept the older keys too, and a manifest whose `id` contradicts its directory degrades
  like any corrupt manifest.
- `packages/web/src/features/benchmark/benchmark-detail.tsx`, `packages/web/src/lib/strings{,-en}.ts`
  — the page's meta line gains the version and the origin.
- `plugins/agent-tuning/skills/{agent-evaluation,benchmark-design}/SKILL.md` — the calling
  conventions and the version rule.
