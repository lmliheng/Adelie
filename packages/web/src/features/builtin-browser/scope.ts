/**
 * The conversation the built-in browser acts in, as the Web App's own scope.
 *
 * `browserScope()` is a real Session's id while a conversation is on screen, and the default
 * scope `""` everywhere else — a draft (whose Session does not exist yet), a page with no docks
 * (settings, login, the standalone terminal), a window showing no conversation. The panel, the
 * pages and every action read it, so one conversation's tabs, cookies and actions never reach
 * another's; the server keeps each scope's tab set and Chromium partition apart.
 *
 * A conversation that lives on a MACHINE is qualified with that machine's own id
 * (`machine-<machineId>-<sessionId>`). The pages are still this window's — the browser is
 * here, not there — but the machine's agent drives the same pages through its own server's
 * queue, and the server qualifies the id the same way. One string, computed in two places:
 * the server's builtin-browser/hub-protocol.ts owns it, and this file must agree with it.
 *
 * The docks' scope is the route's conversation. A Session id always starts with `session-`
 * (chat-page.tsx `DRAFT_SESSION_ID` is `"new"`, a parked draft's route id starts with
 * `draft-`, and a page without docks sits on dock-state's `~none`), so anything else maps to
 * the default scope, which is also where a browser used before a conversation exists belongs.
 */
import { machineForSession } from "../../lib/session-machines";
import { currentDockScope, docksOnScreen } from "../dock/dock-state";

/** The prefix every real Session id has (see the module doc). */
const SESSION_PREFIX = "session-";

/** The longest scope a partition name can carry (the server's own bound). */
const MAX_SCOPE = 160;

const INVALID_SCOPE = /[^A-Za-z0-9_-]+/g;

/**
 * The scope a machine conversation's pages run in — the server's own rule, in this window's
 * hand. The session id keeps its whole length (it is what tells conversations apart); the
 * machine half is cut if anything has to be.
 */
export function machineBrowserScope(machineId: string, sessionId: string): string {
  const folded = (value: string) => value.replace(INVALID_SCOPE, "-");
  const tail = folded(sessionId);
  const head = `machine-${folded(machineId)}-`;
  if (head.length + tail.length <= MAX_SCOPE) return `${head}${tail}`;
  const keep = Math.max(1, MAX_SCOPE - head.length);
  return `${head}${tail.slice(0, keep)}`;
}

export function browserScope(): string {
  if (!docksOnScreen()) return "";
  const scope = currentDockScope();
  if (!scope.startsWith(SESSION_PREFIX)) return "";
  const machine = machineForSession(scope);
  return machine === null ? scope : machineBrowserScope(machine, scope);
}
