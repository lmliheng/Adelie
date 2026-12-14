/**
 * The App Center: `penguin.appCenter` in a workflow's own package.json, the Project-wide tile
 * list read from those manifests (nothing loaded), the per-viewer layout, the show switch and
 * the icon route.
 *
 * - Every shown workflow is a tile, the declaration's title/icon/tab winning over the
 *   manifest's first tab; `show: false` keeps one out, and /hidden lists it so it can come
 *   back; a declaration that does not hold up claims nothing and reads as a hint.
 * - The layout is the viewer's own (ui_prefs.appCenterLayouts), bounded on write, and
 *   `null` restores the server's order.
 * - The switch rewrites one key in the file and nothing else; the icon route serves the
 *   declared image only while it still reads clean.
 *
 * The listing compiles nothing: none of these folders is loaded unless a case says so.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { agentDir } from "@adelie/core";
import type {
  AppCenterLayoutResponse,
  AppCenterResponse,
  AppCenterWorkflowResponse,
  WorkflowInfo,
} from "../src/api/types.js";
import { apiClient, createTestApp, provisionUser } from "./helpers.js";
import type { TestApp } from "./helpers.js";

const PROJECT = "owner-ac";
const AGENT = "default_agent";
const BASE = `/api/projects/${PROJECT}`;
const CENTER = `${BASE}/app-center`;

const manifest = (appCenter?: unknown, tabs?: unknown[]) =>
  JSON.stringify(
    {
      name: "Demo",
      version: "1.0.0",
      type: "module",
      penguin: {
        ...(appCenter === undefined ? {} : { appCenter }),
        modules: [
          {
            name: "Workflow",
            requires: { host: { iface: "@adelie/server#WorkflowHost", from: "Host" } },
            provides: { main: "@adelie/server#WorkflowMain" },
            contributes: {
              "WebModule.sessionTabs": tabs ?? [
                {
                  id: "demo.board",
                  key: "board",
                  title: "Board",
                  titleZh: "看板",
                  renderer: { iframe: { src: "ui/index.html" } },
                },
              ],
            },
            children: [],
          },
        ],
      },
    },
    null,
    2,
  );

const HANDLER = `import type { WorkflowPackage } from "@adelie/server/plugin";

export default {
  modules: {
    Workflow: {
      create() {
        return { api: { main: { async handle() { return { body: { ok: true } }; } } } };
      },
    },
  },
} satisfies WorkflowPackage;
`;

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20H2z"/></svg>';

describe("the app center", { timeout: 30_000 }, () => {
  let t: TestApp;
  let owner: ReturnType<typeof apiClient>;
  let member: ReturnType<typeof apiClient>;
  let outsider: ReturnType<typeof apiClient>;

  const dirOf = (agentId: string, id: string) =>
    path.join(agentDir(t.root, PROJECT, agentId), "workflows", id);

  /** One workflow folder as an install (or an Agent's file tools) would leave it. */
  async function writeWorkflow(
    agentId: string,
    id: string,
    opts: { appCenter?: unknown; tabs?: unknown[]; icon?: string } = {},
  ): Promise<string> {
    const dir = dirOf(agentId, id);
    await fs.mkdir(path.join(dir, "ui"), { recursive: true });
    await fs.writeFile(path.join(dir, "package.json"), manifest(opts.appCenter, opts.tabs));
    await fs.writeFile(path.join(dir, "index.ts"), HANDLER);
    await fs.writeFile(path.join(dir, "ui", "index.html"), "<h1>demo</h1>");
    if (opts.icon !== undefined) await fs.writeFile(path.join(dir, "ui", "icon.svg"), opts.icon);
    return dir;
  }

  const listing = async (
    client: ReturnType<typeof apiClient>,
    suffix = "",
  ): Promise<AppCenterResponse> => {
    const res = await client.get(`${CENTER}${suffix}`);
    expect(res.status).toBe(200);
    return (await res.json()) as AppCenterResponse;
  };

  beforeAll(async () => {
    t = await createTestApp();
    const a = await provisionUser(t.app, "owner");
    const b = await provisionUser(t.app, "member_ac");
    const c = await provisionUser(t.app, "stranger_ac");
    owner = apiClient(t.app, a.cookie);
    member = apiClient(t.app, b.cookie);
    outsider = apiClient(t.app, c.cookie);
    const created = await owner.post("/api/projects", { projectId: PROJECT, name: "ac" });
    expect(created.status, await created.text()).toBe(201);
    expect((await owner.post(`${BASE}/members`, { userId: "member_ac" })).status).toBe(201);
  });

  afterAll(async () => {
    await t.cleanup();
  });

  it("lists a shown workflow as a tile, read from its manifest, without loading it", async () => {
    await writeWorkflow(AGENT, "demo", {
      appCenter: { title: "Demo app", titleZh: "演示", icon: "ui/icon.svg", tab: "board" },
      icon: SVG,
    });
    const res = await listing(owner);
    const tile = res.shortcuts.find((s) => s.workflowId === "demo");
    expect(tile).toMatchObject({
      agentId: AGENT,
      workflowId: "demo",
      title: "Demo app",
      titleZh: "演示",
      path: `/app/${PROJECT}/${AGENT}/demo/board`,
      tab: "board",
      build: "ready",
    });
    expect(tile!.icon!.url).toMatch(/\/app-center\/icon\?rev=[0-9a-f]{12}$/);
    expect(res.layout).toBeNull();
    expect(res.unavailable).toEqual({ agents: [] });
    // Nothing was compiled: the listing reads the files, it does not boot them.
    await expect(fs.access(path.join(dirOf(AGENT, "demo"), ".build"))).rejects.toThrow();
  });

  it("falls back to the first tab's titles, and shows a workflow that declares nothing", async () => {
    await writeWorkflow(AGENT, "plain");
    const tile = (await listing(owner)).shortcuts.find((s) => s.workflowId === "plain");
    expect(tile).toMatchObject({
      title: "Board",
      titleZh: "看板",
      path: `/app/${PROJECT}/${AGENT}/plain`,
      tab: "board",
      build: "ready",
    });
    expect(tile!.icon).toBeUndefined();
  });

  it("keeps a show:false workflow out of the tiles, and /hidden lists it so it can return", async () => {
    await writeWorkflow(AGENT, "quiet", { appCenter: { show: false, title: "Quiet" } });
    const shown = (await listing(owner)).shortcuts.map((s) => s.workflowId);
    expect(shown).not.toContain("quiet");
    const hidden = (await listing(owner, "/hidden")).shortcuts.map((s) => s.workflowId);
    expect(hidden).toContain("quiet");
  });

  it("rewrites one key on the switch and leaves the rest of the manifest as it was", async () => {
    const dir = dirOf(AGENT, "quiet");
    const res = await owner.patch(`${BASE}/agents/${AGENT}/workflows/quiet/app-center`, {
      show: true,
    });
    expect(res.status).toBe(200);
    const { workflow } = (await res.json()) as AppCenterWorkflowResponse;
    expect(workflow.appCenter).toEqual({ show: true, title: "Quiet" });
    const pkg = JSON.parse(await fs.readFile(path.join(dir, "package.json"), "utf8"));
    expect(pkg.penguin.appCenter).toEqual({ show: true, title: "Quiet" });
    expect(pkg.penguin.modules).toHaveLength(1);
    expect((await listing(owner)).shortcuts.map((s) => s.workflowId)).toContain("quiet");
  });

  it("refuses a show that is not a boolean, and a stranger with nothing", async () => {
    const bad = await owner.patch(`${BASE}/agents/${AGENT}/workflows/demo/app-center`, {
      show: "yes",
    });
    expect(bad.status).toBe(400);
    expect((await outsider.get(CENTER)).status).toBe(404);
    expect(
      (
        await outsider.patch(`${BASE}/agents/${AGENT}/workflows/demo/app-center`, {
          show: false,
        })
      ).status,
    ).toBe(404);
  });

  it("ignores a declaration that does not hold up, and says why on the workflow", async () => {
    await writeWorkflow(AGENT, "bad-tab", { appCenter: { tab: "nope" } });
    const tiles = (await listing(owner)).shortcuts.map((s) => s.workflowId);
    expect(tiles).not.toContain("bad-tab");
    const wf = (
      (await (await owner.get(`${BASE}/agents/${AGENT}/workflows`)).json()) as {
        workflows: WorkflowInfo[];
      }
    ).workflows.find((w) => w.id === "bad-tab")!;
    expect(wf.appCenter).toBeUndefined();
    expect(wf.appCenterHint).toContain('"tab" must be the key of one of this workflow\'s tabs');
  });

  it("serves the declared icon, and nothing once it stops reading clean", async () => {
    const icon = await owner.get(
      `${BASE}/agents/${AGENT}/workflows/demo/app-center/icon?rev=${"0".repeat(12)}`,
    );
    expect(icon.status).toBe(200);
    expect(icon.headers.get("content-type")).toContain("image/svg+xml");
    expect(await icon.text()).toBe(SVG);

    // A file that no longer is the image its name claims: the route re-checks and refuses.
    await fs.writeFile(path.join(dirOf(AGENT, "demo"), "ui", "icon.svg"), "<html>no</html>");
    const broken = await owner.get(`${BASE}/agents/${AGENT}/workflows/demo/app-center/icon`);
    expect(broken.status).toBe(404);
  });

  it("keeps the layout per viewer, bounded, and restores the server's order on null", async () => {
    const layout = {
      v: 1,
      items: [
        { type: "app", app: `${AGENT}/demo` },
        { type: "folder", id: "f1", name: "  Later  ", apps: [`${AGENT}/plain`, `${AGENT}/quiet`] },
      ],
    };
    const put = await member.put(`${CENTER}/layout`, { layout });
    expect(put.status).toBe(200);
    const stored = (await put.json()) as AppCenterLayoutResponse;
    expect(stored.layout).toEqual({
      v: 1,
      items: [
        { type: "app", app: `${AGENT}/demo` },
        { type: "folder", id: "f1", name: "Later", apps: [`${AGENT}/plain`, `${AGENT}/quiet`] },
      ],
    });
    expect((await listing(member)).layout).toEqual(stored.layout);
    // The owner never asked for one: arranging is each viewer's own.
    expect((await listing(owner)).layout).toBeNull();

    const cleared = await member.put(`${CENTER}/layout`, { layout: null });
    expect(cleared.status).toBe(200);
    expect((await listing(member)).layout).toBeNull();
  });

  it("refuses a layout that breaks a bound, whole", async () => {
    const cases: unknown[] = [
      { v: 2, items: [] },
      { v: 1, items: [{ type: "app", app: "no-slash" }] },
      { v: 1, items: [{ type: "folder", id: "f 1", name: "x", apps: ["a/b", "a/c"] }] },
      {
        v: 1,
        items: [
          { type: "app", app: "a/b" },
          { type: "app", app: "a/b" },
        ],
      },
    ];
    for (const layout of cases) {
      const res = await owner.put(`${CENTER}/layout`, { layout });
      expect(res.status, JSON.stringify(layout)).toBe(400);
    }
    // Nothing was stored by the refused writes.
    expect((await listing(owner)).layout).toBeNull();
  });

  it("does not let the generic prefs merge write the layout field", async () => {
    const res = await owner.put("/api/me/prefs", {
      appCenterLayouts: { [PROJECT]: { v: 1, items: [] } },
    });
    expect(res.status).toBe(400);
  });
});
