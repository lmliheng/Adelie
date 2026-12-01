# 魔搭分组的预置模型按它现在的真实可用清单重排：9 条新增，一条已经调不通的换掉

- **Date:** 2026-12-01
- **Type:** feat
- **Scope:** `core`, `docs`

[English](2026-12-01-modelscope-presets.md)

模型库里 ModelScope 那一组原先只有三条：DeepSeek V4.1 Flash、Qwen 3.8 27B、Qwen 3.8 Flash Next。
拿账号令牌逐个试过之后，其中 DeepSeek V4.1 Flash 这条已经调不通了——魔搭对它的回答是
`has no provider supported`，而这个 id 也没有别的拼法能绕过去。

现在这一组按魔搭推理服务的实时模型清单重排：

- 新增 `deepseek-ai/DeepSeek-V4-Pro-0813`、`mistralai/Mistral-Large-Instruct-2407`、
  `Qwen/Qwen3.5-27B`、`Qwen/Qwen3.5-35B-A3B`、`Qwen/Qwen3.5-122B-A10B`、`Qwen/Qwen3.5-397B-A17B`、
  `Shanghai_AI_Laboratory/Intern-S2-Preview`、`XingChen-AGI/Xing4.1-Preview`、`ZhipuAI/GLM-5.2`。
- 把调不通的 `deepseek-ai/DeepSeek-V4.1-Flash` 换成能调的 `deepseek-ai/DeepSeek-V4.1-Flash-1017`。

每条都是拿令牌实际调过 `/chat/completions` 与 `/responses` 才写进来的；上下文窗口读各自仓库的
`config.json`，视觉标志读模型接口的 `Tasks`。清单里那些回「has no provider supported」或
「does not exist or you do not have access」的 id（Kimi K3.1 Pro、Step 系列、ERNIE 系列、MiniMax M3、
Nex、Intern-S1 等）一律没有收进来。

## 细节

- `packages/core/src/state/model-catalog.ts`——ModelScope 那一组从三行变成十二行，按 id 的字典序排；
  每行照旧固定 `openai-responses` 协议（实测三条新模型走 `/responses` 都能答）。价格仍然整体缺席：
  魔搭 api-inference 是计费的，但它不公布可读的费率，写成三个 0 会被当成免费档。
- `packages/core/test/model-catalog.test.ts`——这一组的 id / 窗口 / 视觉 / 协议钉子按新清单重写，
  未定价白名单跟着换。
- `packages/docs/content/models.zh.md`、`models.en.md`——预置清单与说明改成新的一组，并写清这些 id
  是怎么核实的。

## 兼容性

既有 Project 不会自动多出这些预置：在模型页对该分组点一次**同步预置**即可补上。没有引入新依赖，
也没有改动其他分组。
