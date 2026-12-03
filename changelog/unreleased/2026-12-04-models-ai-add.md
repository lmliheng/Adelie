# The Models page's "Create with AI" dialog entered the browser suite

- **Date:** 2026-12-04
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-04-models-ai-add.zh.md)

The Models page's header offers the two ways to add a model group: "用 AI 创建" hands a listing
page or a service description to an agent, "手动创建" opens the group form. The dialog behind the
first one comes from the same kit as the Agents page's — and a shared kit is exactly where a
surface gets the wrong words: this page passes its own title, lead, placeholder, four model
examples and a tail that reads the Project's id and ends in `penguin config model list`. The kit
itself has unit tests, and the Agents page's trip through it has a browser test, but nothing
pressed the button on this page. Had the page fallen back to the kit's agent-shaped defaults, or
built the tail from another Project's id, no test would have gone red.

Two browser tests now hold it. The first walks the dialog: this page's title, lead,
placeholder and four model examples (none of the Agents page's), whitespace not counting as a
prompt, an example filling the box and marking itself until the first edit, the fold showing the
draft + blank line + the penguin-config tail that names this Project's id and lists the
`model add` / `model list` commands, its copy control putting that same text on the clipboard, and
the exit landing that exact string in a new conversation's composer with no request written at
all. The second pins why this surface keeps the AI half of the pair live while "手动创建" greys
out: with the models table's read refused, the manual path has no table to open a form on, while
the prompt the AI half hands to a conversation is often what repairs that configuration — so it
still opens its own dialog, still carries this Project's id, and still lands its text in a
composer; and once the table reads again, each half opens its own dialog rather than the other's.

## Details

- `packages/web/e2e/models-ai-add.spec.mjs` — new: two tests; the user and the Project's model
  (a `custom` provider pointing at the repo's own mock) are prepared through the API, and the
  refused table read of the second test is a route interception at the network edge.
- No source, route, reply-shape or copy change.

## Compatibility

Nothing user-visible changed; the tests read the app the way a reader does.
