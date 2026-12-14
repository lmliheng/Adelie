# Speech input check failures say why in the app's words

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `settings`

[中文版](2026-12-15-asr-probe-refusal-in-app-words.zh.md)

"Test connection" under Settings → Server → Speech input answers `ok: false` when the probe
ran and could not connect. The probe result carried only the message, so failures the product
named itself — unreachable, refused credential, timeout — showed their English sentences under
a Chinese settings page, even though the dictionary already had the same codes localized for
recording failures. A provider's own refusal still has only the provider's words to go on.

The probe now also returns the failure's code, and the settings page answers a known code in
the reader's language (the same `byCode` table `apiErrorText` reads) while a provider's own
sentence, or an unknown code, keeps the message as it came.

## Details

- `packages/server/src/services/asr.ts` — `AsrProbe` carries `code` for an `AsrError`, and
  `probeAsr` includes it on `ok: false`.
- `packages/server/src/api/types.ts` — `AsrTestResponse` gains an optional `code`
  (`AsrErrorCode`, shared with the transcribe route).
- `packages/web/src/features/settings/asr-probe.ts` — `speechProbeFailureText` picks the
  localized sentence for a known code, otherwise the server's message.
- `packages/web/src/features/settings/asr-section.tsx` — the check's verdict uses it.
- Tests: `packages/server/test/asr.test.ts` asserts the codes on provider refusal, unreachable
  site and refused credential; new unit tests in `packages/web/test/asr-probe.test.ts`; the
  existing check test in `packages/web/e2e/asr-page.spec.mjs` covers a coded refusal in Chinese.
