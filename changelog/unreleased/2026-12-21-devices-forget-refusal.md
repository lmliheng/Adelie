# a refused "Forget device" keeps its reason inside the confirmation

- **Date:** 2026-12-21
- **Type:** fix
- **Scope:** `web`

The Devices page asks "Forget device" in a confirmation card. When the DELETE was refused the
card stayed open with the phone still listed, but the reason was written into the page-level
error strip above the list — outside the card, behind the modal's scrim, and wiped by the next
list poll — so the card itself looked as though the press had done nothing.

- The reason now stays in the card's own `refusal` slot (`role="alert"`), under its question and
  above the button that retries it, reading "Could not forget this device — it is still listed:
  <reason>", until the next attempt; a retry that lands closes the card and removes the phone.
  Closing and reopening the card clears it (one attempt, one reason).
- The sentence goes through `refusalText` (7.19's rule): a server code is read through its own
  localized sentence, never the server's English message.
- Tests: `devices-forget-refusal.test.ts` covers the localized wording in both languages and the
  fallbacks; `devices-forget-refusal.spec.mjs` stubs the DELETE to fail once, checks the sentence
  inside the dialog past six seconds with the phone still listed and no page strip or toast, then
  lets the same button retry; a second case checks cancel + reopen clears the reason.
- No API change, no new dependency.
