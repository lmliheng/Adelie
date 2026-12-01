# The ModelScope group's presets now match what that endpoint really serves: nine added, one dead id replaced

- **Date:** 2026-12-01
- **Type:** feat
- **Scope:** `core`, `docs`

[中文](2026-12-01-modelscope-presets.zh.md)

The ModelScope group in the model library held three presets: DeepSeek V4.1 Flash, Qwen 3.8 27B and
Qwen 3.8 Flash Next. Probing each with an account token showed that one of them no longer answers —
ModelScope replies `has no provider supported` for DeepSeek V4.1 Flash, and no spelling of that id
gets past it.

The group now follows the inference endpoint's live model listing:

- Added `deepseek-ai/DeepSeek-V4-Pro-0813`, `mistralai/Mistral-Large-Instruct-2407`,
  `Qwen/Qwen3.5-27B`, `Qwen/Qwen3.5-35B-A3B`, `Qwen/Qwen3.5-122B-A10B`, `Qwen/Qwen3.5-397B-A17B`,
  `Shanghai_AI_Laboratory/Intern-S2-Preview`, `XingChen-AGI/Xing4.1-Preview` and `ZhipuAI/GLM-5.2`.
- Replaced the dead `deepseek-ai/DeepSeek-V4.1-Flash` with the dated build that answers:
  `deepseek-ai/DeepSeek-V4.1-Flash-1017`.

Every row was called through `/chat/completions` and `/responses` with a token before it was written
down; windows come from each repo's `config.json`, vision flags from the model API's `Tasks`. Ids in
that listing that answered `has no provider supported` or `does not exist or you do not have access`
(Kimi K3.1 Pro, the Step rows, the ERNIE rows, MiniMax M3, Nex, Intern-S1 and others) are not here.

## Details

- `packages/core/src/state/model-catalog.ts` — the ModelScope cluster grows from three rows to twelve,
  in id dictionary order; every row still pins the `openai-responses` protocol (the new rows were
  checked against `/responses` and answer). Pricing stays absent group-wide: api-inference bills, but
  publishes no readable rate, and three zeroes would badge it "Free".
- `packages/core/test/model-catalog.test.ts` — the group's id / window / vision / protocol pin and the
  deliberately-unpriced whitelist follow the new list.
- `packages/docs/content/models.zh.md`, `models.en.md` — the preset list and the group's paragraph
  describe the new rows and how they were verified.

## Compatibility

Existing Projects do not pick these up on their own: **Sync presets** on that group in the model page
adds them. No new dependency, and no other group changed.
