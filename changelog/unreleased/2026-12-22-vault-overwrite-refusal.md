# a refused "Overwrite existing secret" keeps its reason inside the confirmation

- **Date:** 2026-12-22
- **Type:** fix
- **Scope:** `web`

Both vault tables — an Agent's own keys (Agent settings › Vault) and the account's global ones
(the account menu's "User secrets") — ask before re-adding a key that already exists, since the
overwrite cannot be recovered. The confirmation closed before the write returned: when the PUT
was refused, the key kept its old value on the server while the reason was drawn on the add
form underneath the card, on its key field — a field that was itself valid and whose error
cleared on the next keystroke.

- The confirmation now closes only once the overwrite lands; a refusal leaves it open with the
  server's words in its own `refusal` slot (`role="alert"`), under its question and above the
  button that retries it, until the next attempt. Closing and reopening clears the reason (one
  attempt, one reason), and a retry that lands closes both the confirmation and the add form.
- The reason uses the existing `S.common.refused` lead-in, the same one the delete confirmations
  in these tables already use (7.31).
- Tests: `vault-overwrite-refusal.spec.mjs` (two: the Agent's table and the account's) stubs the
  PUT to fail once, checks the reason is inside the open card rather than on the add form or in a
  toast, checks cancel + reopen clears it, then lets the same button retry and checks both cards
  close and the write carries the new value.
- No API change, no new dependency, no new copy.
