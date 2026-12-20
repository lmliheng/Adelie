# a refused tab open keeps its reason in the browser panel

- **Date:** 2026-12-21
- **Type:** fix
- **Scope:** `web`

In the built-in browser's panel, when opening a tab failed, only a six-second toast said so; the
tab strip, the toolbar and the page already on screen stayed exactly as they were, as if the press
had never happened.

- A refusal line now appears above the page (`data-testid="builtin-browser-open-refusal"`), keyed
  by the conversation it belongs to; the next attempt clears the old sentence first and a tab that
  did open clears it too. The new `openTabRefused` helper reads the reason through the app-wide
  `refusalText` rule.
- The refusal lives in the browser store (`openRefusal`, per conversation), so the panel can draw
  it for every path that opens a tab — the "+" button, an address typed with no tab, the
  conversation's link menu and the empty panel's own new-tab page.
- Tests: `builtin-browser-open-refusal.test.ts` covers a server code, a locally raised sentence,
  the empty fallback and English; the reducer test pins the per-conversation key and clearing;
  `builtin-browser-open-refusal.spec.mjs` stubs the desktop shell's `<webview>` and the browser
  routes against the real server, and checks the sentence stays in the panel with an empty
  notification area past seven seconds and clears on a retry that succeeds.
- No API change, no new dependency.
