/**
 * The built-in browser's round trips to the server, each paired with the local change that
 * makes it feel immediate. Components call these; none of them throws.
 *
 * Every call names the conversation it acts in (its `scope`): the tabs, the cookies and the
 * actions of one conversation never reach another's. The default scope `""` is the browser
 * used with no conversation (a draft), and the Caller's own conversation otherwise (scope.ts).
 */
import type { BuiltinBrowserTab } from "@adelie/server/api";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import { openPanel } from "../dock/dock-state";
import { dispatchBrowser } from "./browser-store";
import type { BrowserGuest } from "./browser-state";
import { openTabRefused } from "./open-refusal";
import { browserScope } from "./scope";

/**
 * Reads availability and `scope`'s registry. A refusal — an older server without the route, an
 * account that is not an admin — means the browser cannot be used from here; a network failure
 * says nothing either way and keeps what is known.
 */
export async function refreshBrowserStatus(scope: string): Promise<void> {
  try {
    dispatchBrowser({
      type: "status",
      scope,
      status: await api.getBuiltinBrowserStatus(scope),
    });
  } catch (err) {
    if (err instanceof ApiError && err.status !== 0) dispatchBrowser({ type: "unreachable" });
  }
}

/**
 * Reads the browser's settings (its homepage). A refusal or a network failure keeps what is
 * known: an older server without the route simply has no homepage to offer.
 */
export async function refreshBrowserSettings(): Promise<void> {
  try {
    dispatchBrowser({ type: "settings", settings: await api.getBuiltinBrowserSettings() });
  } catch {
    // Nothing to do: the toolbar goes on without a Home button.
  }
}

/**
 * Opens a tab in `scope` and brings it to the front: at `url`, or else at the new-tab page the
 * server picks, the homepage, or a blank page without one. The tab once it exists, else null.
 * While the request is on its way the store counts it, so the panel does not open the new-tab
 * page beside it. A refusal is kept in the store for the panel to draw (`openRefusal`, keyed by
 * `scope`) — the panel is where the button that retries it stays, and a toast would be gone
 * while that button sits there looking untouched.
 */
export async function openBrowserTab(
  url?: string,
  scope = browserScope(),
): Promise<BuiltinBrowserTab | null> {
  // A sentence from the last attempt belongs to that attempt.
  dispatchBrowser({ type: "open-refusal", scope, text: null });
  dispatchBrowser({ type: "opening", delta: 1 });
  try {
    const { tab } = await api.openBuiltinBrowserTab(
      url === undefined ? { activate: true } : { url, activate: true },
      scope,
    );
    // Another attempt may have failed while this one was on its way; this tab is an answer too.
    dispatchBrowser({ type: "open-refusal", scope, text: null });
    return tab;
  } catch (err) {
    dispatchBrowser({ type: "open-refusal", scope, text: openTabRefused(err) });
    return null;
  } finally {
    dispatchBrowser({ type: "opening", delta: -1 });
  }
}

/**
 * A link from the conversation, opened in the built-in browser: the Browser panel comes up in
 * the dock of the conversation on screen, and the link opens in a new tab of that conversation —
 * the same request as the panel's own new tab, so the page joins that conversation's tabs.
 */
export function openLinkInBrowser(url: string): void {
  openPanel("builtin-browser");
  void openBrowserTab(url, browserScope());
}

/** Brings a tab of `scope` to the front here at once; the server's next registry snapshot confirms it. */
export function activateBrowserTab(tabId: number, scope = browserScope()): void {
  dispatchBrowser({ type: "activated", tabId });
  void api.activateBuiltinBrowserTab(tabId, scope).catch(() => undefined);
}

/**
 * Closes a tab of `scope`. The page leaves this window at once — removing its element ends the
 * guest, and the shell reports that to the server itself — so the request only tells the server
 * (and any other window) sooner; a 404 means the server had already dropped it.
 */
export function closeBrowserTab(tabId: number, scope = browserScope()): void {
  dispatchBrowser({ type: "closed", tabId });
  void api.closeBuiltinBrowserTab(tabId, scope).catch(() => undefined);
}

/**
 * A guest attached and knows its tab id: record it, then claim the open request it answers.
 * Another window claiming first (409) removes this copy. Any other failure keeps the page —
 * the shell has registered it as a tab either way, it just answers no request.
 */
export async function claimGuest(guest: BrowserGuest, tabId: number): Promise<void> {
  dispatchBrowser({ type: "attached", key: guest.key, tabId });
  try {
    await api.claimBuiltinBrowserTab(guest.requestId, tabId);
  } catch (err) {
    if (err instanceof ApiError && err.status === 409)
      dispatchBrowser({ type: "rejected", key: guest.key });
    return;
  }
  // Activating is idempotent server-side, and asking here does not depend on whether the
  // request that opened the tab already made it active.
  if (guest.activate) activateBrowserTab(tabId, guest.scope);
}
