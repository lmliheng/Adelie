# A page that cannot be looked at no longer reads as a finished sign-in in the scan-login panel

- **Date:** 2026-12-02
- **Type:** fix
- **Scope:** `server`

[中文](2026-12-02-scan-login-unreadable-page.zh.md)

The Scan to sign in panel judges a finished sign-in from the page: a code was on screen, and now
it is gone. Both halves of that are read from the page, and when the browser is killed, crashes,
or loses its CDP connection neither can be read at all — the screenshot fails, and the failure
was folded into "there is no code". With a code seen earlier in the same conversation, the panel
then reported **登录成功** (signed in) while the browser it was talking about no longer existed.
The sign-in had not happened; only the picture of it had gone away.

A page that cannot be read is now its own answer: the conversation's browser is put down, and the
panel's no-code card says 读不到页面 (could not read the page) with the reason. The same failure
during the first request — the address opens but the page cannot be looked at — no longer escapes
as a 500 with a browser left in memory either; it answers the same way.

## Details

- `packages/server/src/runtime/browser/scan.ts` — `probe` no longer turns a failed capture into
  `null`: "the page has no code" and "the page cannot be read" are different answers. `poll`
  catches the latter, removes the Session, stops its browser and returns `no_qr` with a
  `读不到页面：…` note (the helper `unreadable`, also used by `start` when `revealLoginQr` throws
  after a successful navigation). The three "give up on this browser" paths now share one private
  `putDown`.
- `packages/server/test/browser-scan-routes.test.ts` — the stand-in page can fail a screenshot;
  two cases pin that (1) a poll that cannot read a page after a code was seen answers `no_qr` with
  the reason, puts the browser down, and is `none` on the next poll, and (2) a start whose page
  cannot be looked at answers the same instead of throwing, with the requested address kept.

## Compatibility

Behavior only — the routes, the answer shape and the panel are unchanged. `ScanStatus` still has
the same five states; an unreadable page keeps using `no_qr` with the note already shown under it.
