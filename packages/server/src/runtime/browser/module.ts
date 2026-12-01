/**
 * The scan-login feature's place in the platform tree: one node, one route group.
 *
 * `ScanBrowserRoutes` owns the process-lifetime half of it — the Session-keyed browsers — and
 * mounts them under the Session routes' prefix. The browsers are put down with the generation,
 * so a hot swap does not leave a Chromium running with nobody holding it.
 */
import { Bind, Component, Module, Use } from "@adelie/core/kernel";
import type { ClassCtx } from "@adelie/core/kernel";
import type { Hono } from "hono";
import type { AppEnv } from "../../auth/middleware.js";
import { browserScanRoutes } from "../../http/routes/browser-scan.js";
import type { Log, Paths } from "../../hmr/capabilities.js";
import type { Access } from "../../mechanisms/projects.js";
import type { SessionIndex } from "../../mechanisms/sessions.js";
import { ScanService } from "./scan.js";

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
  @Bind("ScanBrowserRoutes.routes") routes!: Hono<AppEnv>;

  setup({ effect }: ClassCtx) {
    const log = this.log;
    const scan = new ScanService({
      root: this.paths.root,
      log: (line) => log.line(line),
    });
    this.routes = browserScanRoutes({
      scan,
      sessionsRepo: this.sessionsRepo,
      access: this.access,
    });
    effect(() => {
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
