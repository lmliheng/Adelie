/**
 * The scan-login feature's place in the platform tree: one node, one route group, and the
 * hand-over the `browser_scan` tool needs.
 *
 * `ScanBrowserRoutes` owns the process-lifetime half of it — the Session-keyed browsers — and
 * mounts them under the Session routes' prefix. It also installs itself as the process's
 * scanner (runtime/browser/registry.ts), so the Agent's `browser_scan` tool can drive the very
 * same browsers: it loads the site, the tool waits, and every state change is published on the
 * Session's channel (`browser_scan`) for the open conversation's dialog to show. The browsers are
 * put down with the generation, so a hot swap does not leave a Chromium running with nobody
 * holding it.
 */
import type { BrowserScanHost } from "@adelie/core";
import { Bind, Component, Module, Use } from "@adelie/core/kernel";
import type { ClassCtx } from "@adelie/core/kernel";
import type { Hono } from "hono";
import type { AppEnv } from "../../auth/middleware.js";
import { browserScanRoutes } from "../../http/routes/browser-scan.js";
import type { Channels, Log, Paths } from "../../hmr/capabilities.js";
import type { Access } from "../../mechanisms/projects.js";
import type { SessionIndex } from "../../mechanisms/sessions.js";
import { createScanHost } from "./host.js";
import { ScanService } from "./scan.js";
import type { ScanStatus } from "./scan.js";
import { setSessionScans } from "./registry.js";

@Component({
  contributes: {
    "HttpModule.routes": [
      {
        id: "ScanBrowserRoutes.routes",
        // The Session-scoped prefix the lookup in the routes resolves against; the group's own
        // path is /:sessionId/browser/qr, so nothing outside /api/sessions is touched.
        prefix: "/api/sessions",
        auth: "user",
        order: 285,
      },
    ],
  },
})
export class ScanBrowserRoutes {
  @Use() private readonly paths!: Paths;
  @Use() private readonly log!: Log;
  @Use() private readonly access!: Access;
  @Use() private readonly sessionsRepo!: SessionIndex;
  @Use() private readonly channels!: Channels;
  @Bind("ScanBrowserRoutes.routes") routes!: Hono<AppEnv>;

  setup({ effect }: ClassCtx) {
    const log = this.log;
    const channels = this.channels;
    const scan = new ScanService({
      root: this.paths.root,
      log: (line) => log.line(line),
    });
    this.routes = browserScanRoutes({
      scan,
      sessionsRepo: this.sessionsRepo,
      access: this.access,
    });

    // What each Session's dialog was last told, so only changes are announced.
    const told = new Map<string, ScanStatus["state"]>();

    // The Agent side of the same browsers: `browser_scan` reaches this through the Environment.
    // Bound to the calling Session, so a tool can only ever sign in on its own Session's browser.
    setSessionScans({
      hostFor: (sessionId): BrowserScanHost =>
        createScanHost({
          scan,
          sessionId,
          told,
          publish: (event) => channels.get(sessionId).publish(event, "server_event"),
        }),
    });

    effect(() => {
      told.clear();
      setSessionScans(null);
      void scan.closeAll();
    });
  }
}

/** Signing into a third-party site with the server's own browser (扫码登录). */
@Module({
  children: [ScanBrowserRoutes],
  exports: [],
})
export class ScanBrowserModule {}
