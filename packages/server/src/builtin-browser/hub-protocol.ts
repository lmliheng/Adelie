/**
 * What a machine and its hub agree on, when the browser a machine's conversations use
 * lives on the hub.
 *
 * A conversation can run on a machine; the desktop app that started the server there has no
 * browser to host (that browser lives in the person's own window, on the hub). The machine's
 * browser routes therefore do not act — they hand each request to the hub over the channel
 * the hub already holds, and the hub runs it in its browser.
 *
 * The channel is the machine's own HTTP API: the hub long-polls `GET <prefix>/hub/queue` for
 * the machine's pending requests, executes each in the browser, and answers
 * `POST <prefix>/hub/results`. Both sides are the SAME server build, so the two end points
 * are route names rather than a protocol version, and a request travels as the path, method
 * and body it came in as — the hub re-enters its own routes unchanged.
 *
 * The scope is the one thing the hub imposes. Pages are per-conversation partitions
 * (partitions.ts), and a machine must not be able to name another machine's conversation —
 * nor this hub's own. So a machine's conversation id is qualified with the machine that runs
 * it (`machine-<id>-<session>`), the same string the Web App computes for its window
 * (features/builtin-browser/scope.ts), and the hub rewrites every request to it.
 */

/** The path every built-in browser route lives under, on the hub and on a machine. */
export const BUILTIN_BROWSER_PREFIX = "/api/builtin-browser";

/** Where a machine's pending browser requests wait for the hub (long-poll, admin only). */
export const HUB_QUEUE_PATH = `${BUILTIN_BROWSER_PREFIX}/hub/queue`;

/** Where the hub leaves the answers (admin only). */
export const HUB_RESULTS_PATH = `${BUILTIN_BROWSER_PREFIX}/hub/results`;

/** How long one queue poll is held open; a shorter wait makes an idle machine a busy one. */
export const HUB_POLL_HOLD_MS = 20_000;

/** The longest wait a queue poll may ask for. */
export const HUB_POLL_WAIT_MAX_MS = 25_000;

/**
 * A hub counts as attached this long after its last poll began. A hub that dies leaves no
 * close to read (it is a poll held on its side); the absence of the next poll is the signal.
 */
export const HUB_FRESH_MS = 60_000;

/** How long a machine's own request may wait for the hub's answer before giving up. */
export const HUB_ANSWER_TIMEOUT_MS = 120_000;

/** The longest scope a partition name can carry (partitions.ts's own bound). */
export const MAX_SCOPE = 160;

const INVALID_SCOPE = /[^A-Za-z0-9_-]+/g;

/**
 * The partition scope a machine conversation's pages run in. The same conversation on the
 * same machine is always the same scope; a value the partition alphabet cannot carry (an
 * odd machine id, a test's session id) is folded to it, never truncated away — the session
 * id keeps its whole length, so two conversations cannot fold into one.
 */
export function machineBrowserScope(machineId: string, sessionId: string): string {
  const folded = (value: string) => value.replace(INVALID_SCOPE, "-");
  const tail = folded(sessionId);
  const head = `machine-${folded(machineId)}-`;
  if (head.length + tail.length <= MAX_SCOPE) return `${head}${tail}`;
  // The id is what tells two conversations apart; cut the machine half, not the session.
  const keep = Math.max(1, MAX_SCOPE - head.length);
  return `${head}${tail.slice(0, keep)}`;
}

/** One pending browser request, as the machine hands it over. */
export interface HubBrowserRequest {
  id: string;
  method: string;
  /** Path and query of the original request (`/api/builtin-browser/…`). */
  path: string;
  /** The body as text, or null for none. */
  body: string | null;
}

/** The hub's answer, to be returned to the machine's caller unchanged. */
export interface HubBrowserResponse {
  id: string;
  status: number;
  headers: Record<string, string>;
  body: string;
}
