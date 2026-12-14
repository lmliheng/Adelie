/**
 * The Project's App Center, mounted at /api/projects/:projectId/app-center:
 *
 *   GET  /          the tiles, what could not be offered, and the viewer's arrangement
 *   GET  /hidden    the same, for the workflows whose manifest says `show: false`
 *   PUT  /layout    the viewer's own arrangement (`null` restores the server's order)
 *
 * Arranging is anyone's who may open the page: it changes only what they see. The layout is
 * kept per account in `ui_prefs.appCenterLayouts`, by Project id, and is bounded on write —
 * a layout that breaks a bound is refused whole, and one stored that no longer holds up
 * reads as none (the server's order). Its app keys are not compared with the shortcuts
 * there are: the list changes with every Agent's files, and the page drops what it is not
 * shown.
 */
import { Hono, type Context } from "hono";
import { Bind, Component, Use } from "@adelie/core/kernel";
import type { AppEnv } from "../auth/middleware.js";
import { badRequest, readJson } from "../http/validate.js";
import type { Access, Projects } from "../mechanisms/projects.js";
import type { UiPrefsStore } from "../mechanisms/settings.js";
import type { AppCenterLayout, AppCenterLayoutItem, Workflows } from "../mechanisms/workflows.js";
import type { AppCenterLayoutResponse, AppCenterResponse } from "../api/types.js";

const MAX_ITEMS = 500;
const MAX_FOLDER_APPS = 500;
const MAX_APPS = 1000;
const APP_KEY_MAX = 200;
const FOLDER_ID = /^[A-Za-z0-9_-]{1,32}$/;
const FOLDER_NAME_MAX = 40;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** `<agentId>/<workflowId>`: one `/`, both sides non-empty, at most 200 characters. */
function isAppKey(value: unknown): value is string {
  if (typeof value !== "string" || value.length > APP_KEY_MAX) return false;
  const parts = value.split("/");
  return parts.length === 2 && parts.every((part) => part !== "");
}

const APP_KEY_RULE = `an app key "<agentId>/<workflowId>" of at most ${APP_KEY_MAX} characters`;

/** The item as stored, or the rule it breaks. */
function checkItem(value: unknown, at: string): AppCenterLayoutItem | string {
  if (isRecord(value) && value["type"] === "app") {
    const app = value["app"];
    return isAppKey(app) ? { type: "app", app } : `${at}.app must be ${APP_KEY_RULE}.`;
  }
  if (!isRecord(value) || value["type"] !== "folder") {
    return `${at} must be { "type": "app", "app" } or { "type": "folder", "id", "name", "apps" }.`;
  }
  const { id, name, apps } = value;
  if (typeof id !== "string" || !FOLDER_ID.test(id)) {
    return `${at}.id must be 1 to 32 letters, digits, "_" or "-".`;
  }
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (trimmed === "" || Array.from(trimmed).length > FOLDER_NAME_MAX) {
    return `${at}.name must be a string of 1 to ${FOLDER_NAME_MAX} characters once trimmed.`;
  }
  if (!Array.isArray(apps) || apps.length > MAX_FOLDER_APPS) {
    return `${at}.apps must hold at most ${MAX_FOLDER_APPS} app keys.`;
  }
  const bad = apps.findIndex((app) => !isAppKey(app));
  if (bad >= 0) return `${at}.apps[${bad}] must be ${APP_KEY_RULE}.`;
  return { type: "folder", id, name: trimmed, apps: apps as string[] };
}

/** The layout as stored (only its known fields, folder names trimmed), or the rule it breaks. */
function checkLayout(value: unknown): AppCenterLayout | string {
  if (!isRecord(value)) return "layout must be { v: 1, items: [...] }, or null.";
  if (value["v"] !== 1) return "layout.v must be 1.";
  const items = value["items"];
  if (!Array.isArray(items) || items.length > MAX_ITEMS) {
    return `layout.items must be a list of at most ${MAX_ITEMS} items.`;
  }
  const out: AppCenterLayoutItem[] = [];
  const apps = new Set<string>();
  const folders = new Set<string>();
  let count = 0;
  for (const [i, raw] of items.entries()) {
    const item = checkItem(raw, `layout.items[${i}]`);
    if (typeof item === "string") return item;
    if (item.type === "folder") {
      if (folders.has(item.id)) return `layout has two folders with the id "${item.id}".`;
      folders.add(item.id);
    }
    for (const app of item.type === "app" ? [item.app] : item.apps) {
      if (apps.has(app)) return `layout names the app "${app}" twice; an app appears once.`;
      apps.add(app);
    }
    count += item.type === "app" ? 1 : item.apps.length;
    if (count > MAX_APPS) return `layout must hold at most ${MAX_APPS} app keys in all.`;
    // A folder of one is that one app: stored as such, so what is read back is what is drawn.
    if (item.type === "folder" && item.apps.length < 2) {
      const survivor = item.apps[0];
      if (survivor !== undefined) out.push({ type: "app", app: survivor });
    } else {
      out.push(item);
    }
  }
  return { v: 1, items: out };
}

/** A layout sent to be stored, as it will be stored; a 400 naming the rule it breaks. */
export function parseAppCenterLayout(value: unknown): AppCenterLayout {
  const checked = checkLayout(value);
  if (typeof checked === "string") throw badRequest(checked);
  return checked;
}

interface StoredPrefs {
  appCenterLayouts?: unknown;
  [key: string]: unknown;
}

/** The prefs document; one that does not parse reads as empty, as GET /api/me/prefs reads it. */
function readPrefs(store: UiPrefsStore, userId: string): StoredPrefs {
  try {
    const parsed: unknown = JSON.parse(store.get(userId) ?? "{}");
    return isRecord(parsed) ? (parsed as StoredPrefs) : {};
  } catch {
    return {};
  }
}

/** The viewer's arrangement of the Project's App Center; null when they have none that holds up. */
export function readAppCenterLayout(
  store: UiPrefsStore,
  userId: string,
  projectId: string,
): AppCenterLayout | null {
  const layouts = readPrefs(store, userId).appCenterLayouts;
  if (!isRecord(layouts) || !Object.hasOwn(layouts, projectId)) return null;
  const checked = checkLayout(layouts[projectId]);
  return typeof checked === "string" ? null : checked;
}

/**
 * Replaces the viewer's arrangement of one Project (null removes it), and lets go of the
 * ones kept for Projects that no longer exist. Read and written with nothing awaited
 * between, so a concurrent prefs write is not lost to this one.
 */
export function writeAppCenterLayout(
  store: UiPrefsStore,
  userId: string,
  projectId: string,
  layout: AppCenterLayout | null,
  projectExists: (projectId: string) => boolean,
): void {
  const { appCenterLayouts: stored, ...prefs } = readPrefs(store, userId);
  const kept: Record<string, AppCenterLayout> = {};
  for (const [id, value] of Object.entries(isRecord(stored) ? stored : {})) {
    if (id !== projectId && projectExists(id)) kept[id] = value as AppCenterLayout;
  }
  if (layout !== null) kept[projectId] = layout;
  const next: StoredPrefs = { ...prefs };
  if (Object.keys(kept).length > 0) next.appCenterLayouts = kept;
  store.set(userId, JSON.stringify(next));
}

export interface AppCenterRouteDeps {
  access: Access;
  workflows: Workflows;
  prefs: UiPrefsStore;
  projects: Pick<Projects, "findById">;
}

export function appCenterRoutes(deps: AppCenterRouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  const list = (hidden: boolean) => async (c: Context<AppEnv>) => {
    const projectId = c.req.param("projectId") ?? "";
    const { userId } = c.var.user;
    deps.access.requireProjectAccess(userId, projectId);
    const listing = await deps.workflows.appCenter(projectId, hidden);
    return c.json({
      ...listing,
      layout: readAppCenterLayout(deps.prefs, userId, projectId),
    } satisfies AppCenterResponse);
  };
  app.get("/", list(false));
  app.get("/hidden", list(true));

  app.put("/layout", async (c) => {
    const projectId = c.req.param("projectId") ?? "";
    const { userId } = c.var.user;
    deps.access.requireProjectAccess(userId, projectId);
    const body = await readJson(c);
    if (body.layout === undefined) {
      throw badRequest("Request body must name layout (null restores the server's order).");
    }
    const layout = body.layout === null ? null : parseAppCenterLayout(body.layout);
    const exists = (id: string) => deps.projects.findById(id) !== null;
    writeAppCenterLayout(deps.prefs, userId, projectId, layout, exists);
    return c.json({ layout } satisfies AppCenterLayoutResponse);
  });

  return app;
}

@Component({
  contributes: {
    "HttpModule.routes": [
      {
        id: "WorkflowsModule.appCenterRoutes",
        prefix: "/api/projects/:projectId/app-center",
        auth: "user",
        order: 20,
      },
    ],
  },
})
export class AppCenterRoutes {
  @Use() private readonly access!: Access;
  @Use() private readonly workflows!: Workflows;
  @Use() private readonly prefs!: UiPrefsStore;
  @Use() private readonly projects!: Projects;
  @Bind("WorkflowsModule.appCenterRoutes") routes!: Hono<AppEnv>;
  setup() {
    this.routes = appCenterRoutes({
      access: this.access,
      workflows: this.workflows,
      prefs: this.prefs,
      projects: this.projects,
    });
  }
}
