# The Vault tab's "Create with AI" dialog entered the browser suite

- **Date:** 2026-12-04
- **Type:** chore
- **Scope:** `web`

[中文](2026-12-04-vault-ai-add.zh.md)

The "Create with AI" kit behind the Agents, Models and Vault surfaces builds the prompt from what
the caller hands it, and the Vault hands it the most: its own title, an attention-toned warning
onto a form whose values never leave the data root, its own placeholder, three key-name examples,
and a tail built from **two** ids — the agent whose vault this is, and the Project. The kit has
unit tests, and the Agents and Models pages each have a browser test for their own trip through
it, but nothing pressed the button on the Vault tab. Had the page fed the tail the executing
agent's id (`default_agent`, the one that carries the canned prompts' skills) instead of the
vault's owner, every command in the prompt would have written another agent's vault — and no test
would have gone red.

Two browser tests now hold it. The first walks the dialog on a second Agent of the user's own:
this surface's title, the warning sentence drawn with the warning tone, the lead naming the
Project's default Agent as the one who does the work, its placeholder, whitespace not counting as
a prompt, an example filling the box and marking itself until the first edit, the reopened dialog
starting empty, the manual half opening its own form, the fold showing the draft + blank line + the
penguin-config tail that names **that** agent and this Project (never `default_agent`) and runs
`vault set` / `vault list`, its copy control putting that text on the clipboard, and the exit
landing that exact string in a new conversation's composer with no write request at all. The
second pins the pair's gate: adding is owner-only, so a member viewing the same tab reads the table
but gets no add pair and no delete buttons.

## Details

- `packages/web/e2e/vault-ai-add.spec.mjs` — new: two tests; the user, the Project's model (a
  `custom` provider pointing at the repo's own mock), the second Agent and the seeded key are
  prepared through the API, and the member test logs in as the member it adds to the Project.
- No source, route, reply-shape or copy change.

## Compatibility

Nothing user-visible changed; the tests read the app the way a reader does.
