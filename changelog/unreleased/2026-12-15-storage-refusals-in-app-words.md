# Storage ledger refusals and per-entry reasons speak the app's language

- **Date:** 2026-12-15
- **Type:** fix
- **Scope:** `web`

[中文版](2026-12-15-storage-refusals-in-app-words.zh.md)

The Storage ledger page routes its cleanup-mode, scan, apply, pin and trash refusals through the
shared error-text mapping, but this family's server codes (`storage_mode_off`, `plan_expired`,
`pinned_path`, `trash_not_found`, …) were missing from the dictionary, so a Chinese page showed
the server's English sentence; failed apply rows and skipped restore items also printed raw
identifiers such as `path_not_allowed` and `target_exists`.

- The dictionary gains the storage family's 17 codes (Chinese and English), each stating the
  situation and the next step.
- New `storageItemReason`: when a failed apply row's or skipped restore item's `reason` is one of
  the product's own identifiers, it is shown in the reader's language through the same table or
  the trash's two lines; an operating-system error text (a refused rename, say) stays verbatim,
  since that is what tells two failures on the same path apart.
- Tests: a new `storage-item-reason.test.ts` (4 cases), the storage family added to
  `api-error-text.test.ts` (both locales), and two cases in `storage-trash-refusal.spec.mjs`
  (a coded refusal and a skipped restore reason).
- No API change, no new dependency, nothing structural beyond the copy.
