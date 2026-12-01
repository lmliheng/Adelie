# The gallery's demo answers the QR sign-in routes, and main's three-platform CI is green again

- **Date:** 2026-12-01
- **Type:** fix
- **Scope:** `ui-gallery`

[中文](2026-12-01-gallery-qr-signin-routes.zh.md)

Committing the QR sign-in as an Agent tool added three wrappers to the Web App's endpoint module —
`startBrowserScan`, `pollBrowserScan`, `closeBrowserScan` — and the gallery's demo API had no routes
for them. The gallery's own guard ("routes every endpoint the app's wrappers name") therefore named
all three as gaps, and `main`'s CI went red on every platform — `test (rest)`, `test-windows (rest)`
and `test-macos (rest)` all stopped on the same line. The demo now answers the three the way a real
server with no Chromium answers: nothing is open (`state: "none"`, `available: false`), starting a
sign-in is refused with `no_browser`, and putting the browser down is a plain 204. That is the same
shape the demo already uses for the built-in browser's `503 browser_unavailable`: the gallery's
server is a server without the thing the route needs.

## Details

- `packages/ui-gallery/src/app/mock/routes.ts` — three routes for
  `/api/sessions/:sessionId/browser/qr` (GET / POST / DELETE), next to the devices group, as
  `endpoints.ts` orders them; one `noBrowser()` helper for the "nothing open" answer. The dialog
  itself is opened by the tool's stream events, which the demo never publishes, so these answers
  are what a request arriving anyway meets.
- `packages/ui-gallery/test/mock-api.test.ts` — one case: the poll answers `none` / unavailable,
  the start is refused with 503 `no_browser`, the close resolves with nothing.

## Compatibility

Developer tooling only — the Web App, the server and the API are untouched; no new dependency.
