/**
 * The evaluation app a plugin ships, loaded the way an install delivers it: the agent-tuning
 * plugin carries `workflows/evaluation/`, and this test installs the plugin into an Agent and
 * asks the workflow host to boot it.
 *
 * It is the plugin's own content under test — a manifest that stops holding, a page that moves,
 * or a handler that no longer compiles fails here rather than in someone's chat page. Everything
 * else (the TypeScript check, tabs as contributions, the api mount) is covered by
 * ./workflows.test.ts with a fixture, so this one only asserts what the shipped app promises.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  AgentPluginsInstallResponse,
  AppCenterResponse,
  BenchmarksResponse,
  WorkflowInfo,
} from "../src/api/types.js";
import { apiClient, createTestApp, provisionUser } from "./helpers.js";
import type { TestApp } from "./helpers.js";

const PROJECT = "owner-app";
const AGENT = "default_agent";
const BASE = `/api/projects/${PROJECT}/agents/${AGENT}/workflows`;
const APP = `${BASE}/evaluation`;

describe("the evaluation app shipped by agent-tuning", { timeout: 30_000 }, () => {
  let t: TestApp;
  let owner: ReturnType<typeof apiClient>;

  beforeAll(async () => {
    t = await createTestApp();
    const a = await provisionUser(t.app, "owner");
    owner = apiClient(t.app, a.cookie);
    const created = await owner.post("/api/projects", { projectId: PROJECT, name: "app" });
    expect(created.status, await created.text()).toBe(201);
    // The library route is what an install goes through: read the plugin, install every part.
    const installed = await owner.post(`/api/projects/${PROJECT}/agents/${AGENT}/plugins`, {
      names: ["agent-tuning"],
    });
    expect(installed.status, await installed.text()).toBe(201);
  }, 30_000);

  afterAll(async () => {
    await t.cleanup();
  });

  /** The workflow as its boot left it: the list route waits on the compiler. */
  async function evaluation(): Promise<WorkflowInfo> {
    const res = await owner.get(BASE);
    expect(res.status).toBe(200);
    const { workflows } = (await res.json()) as { workflows: WorkflowInfo[] };
    const found = workflows.find((w) => w.id === "evaluation");
    expect(found, "the plugin's evaluation workflow is installed and listed").toBeDefined();
    return found as WorkflowInfo;
  }

  it("boots with its tab, without an error or a hint", async () => {
    const wf = await evaluation();
    expect(wf.error).toBeNull();
    expect(wf.hints).toEqual([]);
    expect(wf.tabs).toEqual([
      {
        id: "evaluation",
        key: "evaluation",
        title: "Evaluation",
        titleZh: "评测",
        renderer: { iframe: { src: `${APP}/ui/index.html` } },
      },
    ]);
  });

  it("lists the installed workflow beside every other part, with the plugin that wrote it", async () => {
    const res = await owner.get(`/api/projects/${PROJECT}/agents/${AGENT}/plugins`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as AgentPluginsInstallResponse;
    // The marker the install leaves is what the page reads to tell the plugin's own app from one
    // written by hand — this is the listing an uninstall's removal list is built from.
    expect(body.workflows.find((w) => w.id === "evaluation")).toEqual({
      id: "evaluation",
      plugin: { name: "agent-tuning", version: expect.any(String) },
    });
    expect(body.skills.length).toBeGreaterThan(0);
  });

  it("serves its page and script, and answers its handler", async () => {
    const page = await owner.get(`${APP}/ui/index.html`);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toContain("text/html");
    const html = await page.text();
    expect(html).toContain("app.js");

    const script = await owner.get(`${APP}/ui/app.js`);
    expect(script.status).toBe(200);
    // The page reads the Project's Benchmarks through the app's own API, not a Project route.
    const js = await script.text();
    expect(js).toContain("../api/benchmarks");
    expect(js).toContain("../api/cost");
    const ping = await owner.post(`${APP}/api/ping`, {});
    expect(ping.status).toBe(200);
    expect(await ping.json()).toEqual({ ok: true });
  });

  it("hands its page the Project's Benchmarks through the host's read-only list", async () => {
    const created = await owner.post(`/api/projects/${PROJECT}/benchmarks`, {
      id: "evaluation-app-feed",
      title: "Feed the app",
      runs: 1,
      cases: [
        { id: "CASE-hello", title: "Hello", statement: "Say hello.", rubric: "It says hello." },
      ],
    });
    expect(created.status, await created.text()).toBe(201);

    const res = await owner.get(`${APP}/api/benchmarks`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as BenchmarksResponse;
    expect(body.benchmarks.map((b) => b.id)).toContain("evaluation-app-feed");
  });

  it("reports what the Project has spent, read-only, with nothing priced on a fresh Project", async () => {
    const res = await owner.get(`${APP}/api/cost`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ cost: null, unpriced: false });
  });

  it("is a tile in the App Center, with the manifest's titles and icon", async () => {
    const res = await owner.get(`/api/projects/${PROJECT}/app-center`);
    expect(res.status).toBe(200);
    const { shortcuts } = (await res.json()) as AppCenterResponse;
    const tile = shortcuts.find((s) => s.workflowId === "evaluation")!;
    expect(tile).toMatchObject({
      agentId: AGENT,
      title: "Evaluation",
      titleZh: "评测",
      path: `/app/${PROJECT}/${AGENT}/evaluation`,
      build: "ready",
    });
    expect(tile.icon).toBeDefined();
    const icon = await owner.get(tile.icon!.url);
    expect(icon.status).toBe(200);
    expect(icon.headers.get("content-type")).toContain("image/svg+xml");
  });
});
