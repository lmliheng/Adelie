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
import type { WorkflowInfo } from "../src/api/types.js";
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

  it("serves its page and script, and answers its handler", async () => {
    const page = await owner.get(`${APP}/ui/index.html`);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toContain("text/html");
    const html = await page.text();
    // The page reads the Project's Benchmarks from the app's API: the id comes from its URL.
    expect(html).toContain("app.js");

    const script = await owner.get(`${APP}/ui/app.js`);
    expect(script.status).toBe(200);
    expect(await script.text()).toContain("/benchmarks");

    const ping = await owner.post(`${APP}/api/ping`, {});
    expect(ping.status).toBe(200);
    expect(await ping.json()).toEqual({ ok: true });
  });
});
