/**
 * The hub's side of a machine's browser: the machine's request re-entered into THIS server's
 * routes, in the person's own browser.
 *
 * The machine hands over the path, method and body it received (hub-protocol.ts); this file
 * turns that into a request this server's `/api/builtin-browser` answers, and runs it through
 * the routes unchanged. Two things it owns, and nothing else:
 *
 * - The scope. Pages are per-conversation (partitions.ts), and this is where a machine's
 *   conversation id is qualified with the machine running it — two machines' conversations
 *   that happen to share an id are two independent logins, and a machine cannot name a
 *   conversation of this hub's own.
 * - The identity. The request already passed this server's admin gate at the machine's
 *   channel (the hub dials with the admin session it minted there); inside, it acts as the
 *   built-in admin — the same person. Nothing from the machine is trusted beyond the path,
 *   the body and the id.
 *
 * Every action a local conversation has (tabs, navigate, scan, exec, click, type, screenshot,
 * cdp, settings, history) is available here too, including the 503 `browser_unavailable`
 * reasons when this server cannot host a browser.
 */
import { Hono } from "hono";
import type { AppEnv } from "../auth/middleware.js";
import { ADMIN_USER_ID } from "../auth/service.js";
import type { UserRow } from "../db/repos/users.js";
import { handleError } from "../http/errors.js";
import { BUILTIN_BROWSER_PREFIX, machineBrowserScope } from "./hub-protocol.js";
import { builtinBrowserRoutes } from "./routes.js";
import type { BuiltinBrowser } from "./service.js";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The request as this server sees it: same method, headers and body, with the machine's
 * conversation id folded into its scope in the query and, when the body names one, in the
 * body. The path is the one the machine was asked for.
 */
export async function rewriteForMachine(
  request: Request,
  machineId: string,
  remotePath: string,
): Promise<Request> {
  const url = new URL(request.url);
  url.pathname = remotePath;
  const fromQuery = url.searchParams.get("sessionId");
  if (fromQuery !== null && fromQuery !== "") {
    url.searchParams.set("sessionId", machineBrowserScope(machineId, fromQuery));
  }

  let text: string | null = null;
  let rewritten: Record<string, unknown> | null = null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    text = await request.text();
    if (text.trim() !== "") {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = undefined;
      }
      if (isRecord(parsed) && typeof parsed.sessionId === "string" && parsed.sessionId !== "") {
        rewritten = {
          ...parsed,
          sessionId: machineBrowserScope(machineId, parsed.sessionId),
        };
      }
    }
  }

  const headers = new Headers(request.headers);
  // The rebuilt body is a string; a stale length or type would be wrong under it.
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  return new Request(url, {
    method: request.method,
    headers,
    ...(text !== null ? { body: rewritten === null ? text : JSON.stringify(rewritten) } : {}),
  });
}

/** The routes as a machine's request reaches them: no cookie, the machine's dial already proved the admin. */
export function machineBrowserApp(browser: BuiltinBrowser): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  // The machine reads this answer as its own (a bad body reads as 400 there too), so the
  // routes' errors leave in the API's usual shape rather than as Hono's plain 500.
  app.onError((err, c) => handleError(err, c));
  app.use("*", async (c, next) => {
    c.set("user", { userId: ADMIN_USER_ID, isAdmin: true } as UserRow);
    c.set("sessionVia", "desktop");
    await next();
  });
  app.route(BUILTIN_BROWSER_PREFIX, builtinBrowserRoutes(browser));
  return app;
}
