# A scan-login address that cannot be opened no longer answers with the previous page's code, or with "signed in"

- **Date:** 2026-12-01
- **Type:** fix
- **Scope:** `server`

[中文](2026-12-01-scan-login-unreachable-address.zh.md)

The Scan to sign in panel keeps one browser per conversation while a code is being scanned. Asking
for another address reuses that browser, and when the address could not be opened the answer was
read from the page still on screen — the previous site's. Two things followed from that: the old
site's QR code was handed back as the new address's code, and, when the old page had lost its own
code in the meantime, it was reported as a finished sign-in. Either way the panel spoke about one
site while the person was asking about another.

A failed navigation now puts that conversation's browser down and answers with the address that
failed — "could not open http://… : ERR_…" on the panel's no-code card. The next attempt starts a
fresh browser rather than inheriting a page nobody asked about.

## Details

- `packages/server/src/runtime/browser/scan.ts` — the `page.goto` failure branch returns a
  `ScanStatus` of its own (`no_qr`, the requested address, no image, the "打不开 …" note) and
  removes the Session's entry from `scans` after stopping its browser, instead of returning
  `statusOf(scan)`, which reads the page still drawn and keeps `hadQr` from the previous address.
- `packages/server/test/browser-scan-routes.test.ts` — the stand-in page can now fail a
  navigation; a new case starts on an address that works, asks for one that cannot be opened,
  and pins that the answer is `no_qr` for the requested address, the browser was put down, and a
  later poll reports `none` rather than the old page's answer.

## Compatibility

Behavior only — the routes, the answer shape and the panel are unchanged. `ScanStatus` still has
the same five states; the failure keeps using `no_qr` with the note already shown under it.
