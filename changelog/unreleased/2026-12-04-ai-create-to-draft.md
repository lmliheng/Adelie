# The Agents page's "Create with AI" dialog entered the browser suite

- **Date:** 2026-12-04
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-04-ai-create-to-draft.zh.md)

"Create with AI" is how a one-line wish reaches a conversation: a dialog collects it, previews the
prompt that will actually be sent — the draft plus the surface's fixed agent-initialization tail —
and its single exit opens a new conversation with that exact text in the composer, unsent, in the
Project's default Agent. The panel, the prompt composer, the bridge and the default-Agent rule each
have unit tests, and the Benchmark page's Use dialog pins the same exit shape for its own surface —
but nothing pressed "用 AI 创建" on the Agents page, which is the only way that page's AI path
reaches a conversation. If an example stopped filling the box, the fold previewed something other
than what is sent, the exit stopped appending the tail, a prefill nobody edited outlived its draft,
or it clobbered a half-typed one, no test would go red.

Two browser tests now hold that trip. The first walks the dialog itself: its name and lead line
naming the Project's built-in Agent, whitespace not counting as a prompt, an example filling the
box and marking itself until the first edit, the fold showing draft + blank line + the fixed tail
and its copy control putting that same text on the clipboard, and the exit landing that exact
string in the new conversation's composer with no request sent — then leaving it untouched and
opening a new conversation again starts empty, and Cancel writes nothing. The second walks the
lifecycle around the seeded text: a half-typed draft is parked as a sidebar draft row, the composed
prompt takes the active slot, and the parked row resumes the typed text whole.

## Details

- `packages/web/e2e/ai-create-to-draft.spec.mjs` — new: two tests; the user, the Project's model
  (a `custom` provider pointing at the repo's own mock) and nothing else are prepared through the
  API.
- No source, route, reply-shape or copy change. Leaving the draft page in the tests is an in-app
  move: a full page load restores the same prefilled draft on purpose, so only the unmount rule
  drops it.

## Compatibility

Nothing user-visible changed; the tests read the app the way a reader does.
