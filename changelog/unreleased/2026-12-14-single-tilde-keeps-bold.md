# Chat Markdown: a single tilde no longer swallows the bold between two ranges

- **Date:** 2026-12-14
- **Type:** fix
- **Scope:** `chat-markdown`

[中文版](2026-12-14-single-tilde-keeps-bold.zh.md)

A reply's Markdown is parsed as GFM, but a strikethrough is never rendered: every host turns a
`delete` node back into the tildes the model typed. The trouble was that a *single* `~` paired as
a strikethrough too, so two ranges in one paragraph pulled everything between them into the span:

```
耗时 3~5 天，进度 **10~20%**，其余照旧
```

The `**10` was read as text inside the strikethrough, nothing could pair with `**` afterwards, and
the reader got asterisks where the bold was. The dialect now parses `~~` only (`singleTilde:
false`); a single `~` stays text, `~~` still parses and still comes back as two tildes, and
`~30 秒`, `3~5 天` and `~d~` read exactly as before. The Web App's transcript and all four chat
channels share the rule.

## Details

- `packages/ui/src/components/content/prose/markdown-plugins.ts` — `remarkGfm` is now
  `[remarkGfm, { singleTilde: false }]`.
- `packages/server/src/runtime/messaging/markdown.ts` — the shared messaging processor passes
  `{ singleTilde: false }` as well.
- Both `remark-literal-tildes` docstrings are reworded: remark-gfm is not missing a switch for
  strikethrough itself, but one to turn it off while keeping the rest of GFM; a single tilde was
  never meant to open a span.
- Regression: one case each in `packages/ui/test/remark-literal-tildes.test.ts` and the server's
  `test/messaging-markdown.test.ts` — the bold between two ranges stays bold, `~d~` and `~30 秒`
  stay text, and `~~gone~~` still shows as two tildes.
