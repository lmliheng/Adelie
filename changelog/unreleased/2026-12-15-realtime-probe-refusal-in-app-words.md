# Real-time voice check failures say why in the app's words

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `settings`

[中文版](2026-12-15-realtime-probe-refusal-in-app-words.zh.md)

"Test connection" under Settings → Server → Real-time voice answers `ok: false` when the probe
ran and could not connect. The probe result carried only the message, so failures the product
named itself — unreachable, refused credential, timeout — showed their English sentences under
a Chinese settings page, even though the dictionary already had the same codes localized elsewhere.
A provider's own refusal still has only the provider's words to go on.

The probe now also returns the failure's code, and the settings page answers a known code in
the reader's language (the same `byCode` table `apiErrorText` reads) while a provider's own
sentence, or an unknown code, keeps the message as it came.

## Details

- `packages/server/src/services/realtime.ts` — `RealtimeProbe` carries `code` for the failures
  this product names, and `probeRealtime` includes it on `ok: false`.
- `packages/server/src/api/types.ts` — `RealtimeTestResponse` gains an optional `code`
  (`RealtimeErrorCode`).
- `packages/web/src/features/settings/realtime-probe.ts` — `realtimeProbeFailureText` picks the
  localized sentence for a known code, otherwise the server's message.
- `packages/web/src/features/settings/realtime-section.tsx` — the check's verdict uses it.
- `packages/web/src/lib/strings.ts` / `strings-en.ts` — the three named realtime failures in `byCode`.
- Tests: `packages/server/test/realtime.test.ts` asserts the codes on provider refusal and
  unreachable site; new unit tests in `packages/web/test/realtime-probe.test.ts`; the existing
  check test in `packages/web/e2e/realtime-page.spec.mjs` covers a coded refusal in Chinese.
