/**
 * `POST /api/projects/:p/complete`: one plain-text completion for editor clients on the
 * Project's default model. The provider is stubbed; the tests check the route forwards the
 * prompt and token cap, returns the outcome shape either way, and stays behind Project access.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { UtilityCompletion } from "../src/services/project-config-service.js";
import { apiClient, createTestApp, loginAdmin, provisionUser } from "./helpers.js";
import type { TestApp } from "./helpers.js";

describe("complete route", () => {
  let t: TestApp;
  let calls: Array<{ projectId: string; prompt: string; maxTokens?: number; timeoutMs?: number }>;
  let answer: UtilityCompletion;
  let admin: ReturnType<typeof apiClient>;
  const project = "default_project";
  const url = `/api/projects/${project}/complete`;

  beforeEach(async () => {
    t = await createTestApp();
    calls = [];
    answer = { ok: true, text: "const x = 1;" };
    t.deps.projectConfigService.completeText = async (projectId, prompt, options) => {
      calls.push({ projectId, prompt, ...(options ?? {}) });
      return answer;
    };
    admin = apiClient(t.app, (await loginAdmin(t.app)).cookie);
  });

  afterEach(async () => {
    await t.cleanup();
  });

  it("forwards the prompt and token cap to the Project's default model", async () => {
    const res = await admin.post(url, { prompt: "complete this", maxTokens: 512 });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(await res.json()).toEqual({ ok: true, text: "const x = 1;" });
    expect(calls).toEqual([
      { projectId: project, prompt: "complete this", maxTokens: 512, timeoutMs: 60_000 },
    ]);
  });

  it("returns a model failure as 200 with the outcome shape", async () => {
    answer = { ok: false, cause: "no_model", error: "This Project has no default model yet." };
    const res = await admin.post(url, { prompt: "hi" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(answer);
  });

  it("rejects a missing prompt, an out-of-range cap and a non-member", async () => {
    expect((await admin.post(url, { prompt: "" })).status).toBe(400);
    expect((await admin.post(url, { prompt: "x", maxTokens: 2 })).status).toBe(400);
    expect((await admin.post(url, { prompt: "x", maxTokens: 99999 })).status).toBe(400);
    expect(calls).toEqual([]);

    const outsider = apiClient(t.app, (await provisionUser(t.app, "outsider")).cookie);
    const res = await outsider.post(url, { prompt: "x" });
    expect(res.status).toBe(404); // Project access hides a Project the caller is not in.
    expect(calls).toEqual([]);

    expect((await fetchNoCookie(t, url)).status).toBe(401);
  });
});

/** A request with no session cookie at all: the route gate must answer 401 before any work. */
async function fetchNoCookie(t: TestApp, path: string): Promise<Response> {
  return t.app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt: "x" }),
  });
}
