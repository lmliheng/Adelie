# GLM-5.4 joins the TokenDance presets

- **Date:** 2026-12-05
- **Type:** feat
- **Scope:** `core`

[中文版](2026-12-05-tokendance-glm-5-4.zh.md)

Ported from upstream PenguinHarness (#1868, commit `d12c0ea87`).

The TokenDance presets gain `glm-5.4` (display name `GLM-5.4`): a one-million-token context window, image input, and the gateway's 2026-11-25 list price — CNY 2 cache hit / 8 input / 28 output per million tokens, no promotion. Its only protocol is Chat Completions, so it pins `openai-chat` like the rest of the group.

## Getting it

A new Project includes it; an existing Project adds it through **Add new models** in the model library, keeping its current connections.

## Compatibility

One data row, no route change, no stored data touched and no new dependency; the model-catalog tests pin its context window, image flag and CNY rates.
