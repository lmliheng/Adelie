/**
 * QR sign-in routes: /api/sessions/:sessionId/browser/qr — the one surface that puts a login
 * code from a third-party site in front of the person using the page.
 *
 * Three verbs, one resource:
 *   - POST { url } loads (or re-loads) the site in this Session's own server-side browser and
 *     answers with the code as a PNG data URL;
 *   - GET asks where the sign-in has got to — the panel polls it while a code is on screen;
 *   - DELETE puts the browser down.
 *
 * Authorization is the sessions routes' lookup-and-authz shape: any Project member may sign in
 * on their own Session's browser, and a Session the caller cannot see answers 404 without
 * leaking its existence. The browser visits only the address the caller typed — there is no
 * endpoint here that drives the page anywhere else.
 */
import { Hono } from "hono";
import type { Context } from "hono";
import type { BrowserScanResponse } from "../../api/types.js";
import type { AppEnv } from "../../auth/middleware.js";
import type { SessionRow } from "../../db/repos/sessions.js";
import type { Access } from "../../mechanisms/projects.js";
import type { SessionIndex } from "../../mechanisms/sessions.js";
import type { ScanService, ScanStatus } from "../../runtime/browser/scan.js";
import { HttpError } from "../errors.js";

export interface BrowserScanRouteDeps {
  scan: ScanService;
  sessionsRepo: SessionIndex;
  access: Access;
}

/**
 * A scan answer as both callers send it: the routes (HTTP) and the browser module (the
 * `browser_scan` server event, so an open conversation can show the code the tool is waiting on).
 */
export function scanResponse(status: ScanStatus, available: boolean): BrowserScanResponse {
  return { ...status, available };
}

/** Session-level entry: /api/sessions/:sessionId/browser/qr. */
export function browserScanRoutes(deps: BrowserScanRouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const base = "/:sessionId/browser/qr";

  /** Same lookup-and-authz shape as the sessions routes: 404 without leaking existence. */
  const resolveSession = (c: Context<AppEnv>): SessionRow => {
    const sessionId = c.req.param("sessionId");
    const row = sessionId ? deps.sessionsRepo.findById(sessionId) : null;
    if (!row) {
      throw new HttpError(
        404,
        "session_not_found",
        "Session does not exist or you do not have access.",
      );
    }
    try {
      deps.access.requireProjectAccess(c.var.user.userId, row.projectId);
    } catch {
      throw new HttpError(
        404,
        "session_not_found",
        "Session does not exist or you do not have access.",
      );
    }
    return row;
  };

  const answer = (status: ScanStatus): BrowserScanResponse =>
    scanResponse(status, deps.scan.available());

  app.post(base, async (c) => {
    const row = resolveSession(c);
    const body = (await c.req.json().catch(() => ({}))) as { url?: unknown };
    const raw = typeof body.url === "string" ? body.url.trim() : "";
    if (raw === "") throw new HttpError(400, "url_required", "请填写要登录的网址。");
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new HttpError(400, "bad_url", "这个地址读不出来，要带上 http:// 或 https://。");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new HttpError(400, "bad_url", "只支持 http:// 或 https:// 开头的地址。");
    }
    if (!deps.scan.available()) {
      throw new HttpError(
        503,
        "no_browser",
        "这台机器上没有找到 Chromium 或 Chrome，服务端浏览器起不来。",
      );
    }
    const status = await deps.scan.start(row.sessionId, url.toString());
    return c.json(answer(status));
  });

  app.get(base, async (c) => {
    const row = resolveSession(c);
    return c.json(answer(await deps.scan.poll(row.sessionId)));
  });

  app.delete(base, async (c) => {
    const row = resolveSession(c);
    await deps.scan.close(row.sessionId);
    return c.json({ ok: true, available: deps.scan.available() });
  });

  return app;
}
