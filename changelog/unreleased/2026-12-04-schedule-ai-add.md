# The Schedule tab's "Create with AI" dialog entered the browser suite

- **Date:** 2026-12-04
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-04-schedule-ai-add.zh.md)

The "Create with AI" kit behind the Agents, Models and Vault surfaces builds the prompt from what
the caller hands it, and the Schedule tab hands it a surface where getting the ids wrong writes a
file instead of a message: its own title and description, the **agent** phrasings of the four
everyday schedules (the dock panel's dialog uses the in-conversation ones), and a tail that runs
`penguin schedule add … --agent-id <this agent>` — while the work is done by the Project's default
agent in a new conversation. Without `--agent-id` the task lands on the executing agent instead,
and nothing would go red. The kit has unit tests and the other surfaces have browser tests for
their own trips, but nothing pressed this tab's button, nor the suggestion rows an empty table
offers.

Two browser tests now hold it. The first walks the dialog on a second Agent of the user's own: the
empty table and its suggestions, this surface's title and description, the lead naming the
Project's default Agent as the one who does the work and no agent picker, whitespace not counting
as a prompt, the agent-phrased example filling the box and marking itself until the first edit,
the reopened dialog starting empty, the manual half opening its own form, a suggestion row seeding
the dialog, the fold showing the draft + blank line + the `penguin schedule add` tail that names
**that** agent (never `default_agent`) and the file form as the other route, its copy control
putting that text on the clipboard, and the exit landing that exact string in a new conversation's
composer with no write request at all. The second pins the pair's gate: a member may read this tab
and may ask — the AI half is a message — but the manual half writes the file, so it and the per-row
actions are absent.

## Details

- `packages/web/e2e/schedule-ai-add.spec.mjs` — new: two tests; the user, the Project's model (a
  `custom` provider pointing at the repo's own mock), the second Agent and the seeded task are
  prepared through the API, and the member test logs in as the member it adds to the Project.
- No source, route, reply-shape or copy change.

## Compatibility

Nothing user-visible changed; the tests read the app the way a reader does.
