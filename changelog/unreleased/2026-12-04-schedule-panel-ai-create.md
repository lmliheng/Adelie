# The chat dock's schedules panel "Create with AI" dialog entered the browser suite

- **Date:** 2026-12-04
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-04-schedule-panel-ai-create.zh.md)

The "Create with AI" kit builds the prompt from what each surface hands it, and no surface hands it
anything more different than this one: the chat dock's scheduled-tasks panel sends into the
conversation on screen instead of a new one. Its description says the agent creates the task "in
this conversation", the lead line says 「在本对话中完成」, the exit's label says 「在本对话中编辑」,
the four examples use the in-conversation phrasings ("昨天这段对话里的进展"), and the tail asks for
a task bound to this Session — `session_id` takes this conversation's id — where the Agent
schedule tab's tail names an agent and passes `--agent-id`. Handed the tab's tail instead, the task
would land on an agent in a new conversation, and nothing would go red. The kit has unit tests and
the Agents, Models, Vault pages and the Agent schedule tab each have a browser test for their own
trip, but nothing pressed this panel's button.

Two browser tests now hold it. The first walks the whole trip on a real conversation: the panel's
title, subtitle, create pair, empty state and suggestions; the dialog's description, its
in-conversation lead line and no agent picker; whitespace not counting as a prompt; the
in-conversation example filling the box, marking itself and unmarking on the first edit; the
reopened dialog starting empty; the manual half opening the form pinned to this Session; a
suggestion row seeding the dialog; the fold showing the draft + blank line + the in-conversation
tail (and never the tab's `--agent-id` tail or any other surface's tail), its copy control putting
that text on the clipboard; and the exit leaving the address on the same conversation and filling
its composer with exactly that text — replacing a half-typed draft, with no write request at all.
The second pins the pair's gate on this surface: a member reads the conversation's tasks and may
ask (the AI half is a message), but the manual half and the per-row actions write, so they are
absent — and the prompt a member hands over is still bound to this conversation.

## Details

- `packages/web/e2e/schedule-panel-ai-create.spec.mjs` — new: two tests; the user, the Project's
  model (a `custom` provider pointing at the repo's own mock), the Session and the seeded task are
  prepared through the API, and the member test logs in as the member it adds to the Project.
- No source, route, reply-shape or copy change.

## Compatibility

Nothing user-visible changed; the tests read the app the way a reader does.
