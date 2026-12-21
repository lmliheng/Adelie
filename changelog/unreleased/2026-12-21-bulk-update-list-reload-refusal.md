# a failed Agent-list reload after a bulk update keeps its reason above the list

- **Date:** 2026-12-21
- **Type:** fix
- **Scope:** `web`

After the Agents page's bulk kernel update or the Plugins page's bulk plugin update, the page
re-reads the Agent list so the update trail's dot goes down. When that read failed, the writes
had already settled and the list stayed exactly as it was before the press — but the only notice
was a toast that dismissed itself after six seconds.

- A danger notice (`role="alert"`) now sits above the list on both pages, reading "After the batch
  update, the Agent list could not be refreshed; the page still shows the list from before:
  <reason>". It stays until the next batch attempt starts or the Project is switched.
- The new `bulkReloadRefused` helper reads the reason through the app-wide `refusalText` rule, so
  server codes show their localized sentence instead of the English original.
- Tests: `bulk-reload-refusal.test.ts` covers a server code, a locally raised sentence, the empty
  fallback and English; `bulk-reload-refusal.spec.mjs` stubs the bulk writes to succeed and the
  Agent-list GET to fail once, then checks both pages keep the sentence past seven seconds with
  an empty notification area and clear it when a retry's reload lands.
- No API change, no new dependency.
