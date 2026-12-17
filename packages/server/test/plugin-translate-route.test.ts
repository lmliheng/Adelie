/**
 * `POST /api/plugins/:plugin/translate` over the real app: the detail view's reader asks for a
 * Chinese translation of one Markdown file of a library plugin, and the route streams it as
 * SSE (`chunk` events, then `done`) using the Project's default model. The finished translation
 * is cached under the data root, so the second ask costs no model call; a model failure comes
 * back as an `error` event, a Project without a default model is refused before the stream
 * opens, and a non-member, a missing file and a non-Markdown file are turned away.
 */
import fs from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { UtilityCompletion } from "../src/services/project-config-service.js";
import { apiClient, createTestApp, provisionUser } from "./helpers.js";
import type { TestApp } from "./helpers.js";

const SKILL = [
  "---",
  "name: demo",
  "description: Demo skill",
  "---",
  "",
  "# Demo skill",
  "",
  "Translate this line into Chinese.",
  "",
].join("\n");

const OTHER = "---\nname: other\ndescription: Other\n---\n\nAnother file.\n";

/** Writes a user plugin into the test's data root, in the library's own directory layout. */
async function writeUserPlugin(root: string): Promise<void> {
  const dir = path.join(root, "plugins", "demo");
  await fs.mkdir(path.join(dir, "skills", "demo"), { recursive: true });
  await fs.writeFile(
    path.join(dir, "plugin.json"),
    JSON.stringify({
      description: "Demo plugin",
      short_description: "Demo",
      version: "2026.01.01.1",
    }),
    "utf8",
  );
  await fs.writeFile(path.join(dir, "skills", "demo", "SKILL.md"), SKILL, "utf8");
  await fs.writeFile(path.join(dir, "skills", "demo", "other.md"), OTHER, "utf8");
  await fs.writeFile(path.join(dir, "skills", "demo", "notes.txt"), "plain notes\n", "utf8");
}

describe("plugin translate route", () => {
  let t: TestApp;
  let owner: ReturnType<typeof apiClient>;
  let member: ReturnType<typeof apiClient>;
  let prompts: string[];
  let answers: UtilityCompletion[];
  const project = "paula-default_project";
  const url = "/api/plugins/demo/translate";

  const translate = async (body: unknown, client = owner) => client.post(url, body);

  beforeEach(async () => {
    t = await createTestApp();
    await writeUserPlugin(t.root);
    prompts = [];
    answers = [];
    t.deps.projectConfigService.getDefaultModelRef = async () => ({
      provider: "custom",
      model_id: "mock-model",
    });
    t.deps.projectConfigService.completeText = async (_projectId, prompt) => {
      prompts.push(prompt);
      return answers.shift() ?? { ok: true, text: "# 演示技能\n\n把这一行翻译成中文。" };
    };
    owner = apiClient(t.app, (await provisionUser(t.app, "paula")).cookie);
    member = apiClient(t.app, (await provisionUser(t.app, "nora")).cookie);
  });

  afterEach(async () => {
    await t.cleanup();
  });

  it("streams the translated chunks and caches the result so a repeat view costs no model call", async () => {
    const res = await translate({ projectId: project, path: "skills/demo/SKILL.md" });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(res.headers.get("content-type") ?? "").toContain("text/event-stream");
    const body = await res.text();
    expect(body).toContain("event: chunk");
    expect(body).toContain("# 演示技能");
    expect(body).toContain("event: done");
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Translate this line into Chinese.");
    expect(prompts[0]).toContain("Simplified Chinese");

    const again = await translate({ projectId: project, path: "skills/demo/SKILL.md" });
    expect(again.status).toBe(200);
    const cachedBody = await again.text();
    expect(cachedBody).toContain("# 演示技能");
    expect(cachedBody).toContain("event: done");
    expect(prompts).toHaveLength(1);
  });

  it("reports a model failure as an error event and caches nothing", async () => {
    answers = [{ ok: false, cause: "failed", error: "upstream refused the request" }];
    const res = await translate({ projectId: project, path: "skills/demo/SKILL.md" });
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("event: error");
    expect(body).toContain('"code":"failed"');
    expect(body).toContain("upstream refused the request");
    expect(body).not.toContain("event: done");
    // A retry after the failure asks the model again instead of reading a cache entry.
    const retry = await translate({ projectId: project, path: "skills/demo/SKILL.md" });
    expect(await retry.text()).toContain("event: done");
    expect(prompts).toHaveLength(2);
  });

  it("refuses a Project without a default model before opening the stream", async () => {
    t.deps.projectConfigService.getDefaultModelRef = async () => undefined;
    const res = await translate({ projectId: project, path: "skills/demo/SKILL.md" });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("no_translation_model");
    expect(prompts).toEqual([]);
  });

  it("uses the deployment's translation key instead of the Project's default model when set", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const server = http.createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        bodies.push(JSON.parse(body) as Record<string, unknown>);
        res.writeHead(200, { "content-type": "text/event-stream" });
        const chunk = (delta: Record<string, unknown>, finish: string | null = null) =>
          `data: ${JSON.stringify({
            id: "chatcmpl-translate",
            object: "chat.completion.chunk",
            created: 0,
            model: "translate-model",
            choices: [{ index: 0, delta, finish_reason: finish }],
          })}\n\n`;
        res.write(chunk({ role: "assistant", content: "" }));
        res.write(chunk({ content: "# 演示技能" }));
        res.write(chunk({}, "stop"));
        res.write(
          `data: ${JSON.stringify({
            id: "chatcmpl-translate",
            object: "chat.completion.chunk",
            created: 0,
            model: "translate-model",
            choices: [],
            usage: { prompt_tokens: 3, completion_tokens: 3, total_tokens: 6 },
          })}\n\n`,
        );
        res.write("data: [DONE]\n\n");
        res.end();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      t.deps.serverSettingsRepo.setTranslationSettings({
        baseUrl: `http://127.0.0.1:${port}/v1`,
        model: "translate-model",
        apiKey: "sk-translation",
      });
      // The Project has no default model at all: the stored key alone is enough to translate.
      t.deps.projectConfigService.getDefaultModelRef = async () => undefined;
      const res = await translate({ projectId: project, path: "skills/demo/SKILL.md" });
      expect(res.status).toBe(200);
      const body = await res.text();
      expect(body).toContain("# 演示技能");
      expect(body).toContain("event: done");
      expect(prompts).toEqual([]);
      expect(bodies).toHaveLength(1);
      expect(bodies[0]?.model).toBe("translate-model");
    } finally {
      server.close();
    }
  });

  it("turns away a non-member, an unknown file, a non-Markdown file and a bad request", async () => {
    const outsider = await translate({ projectId: project, path: "skills/demo/SKILL.md" }, member);
    expect(outsider.status).toBe(404);
    expect(((await outsider.json()) as { error: { code: string } }).error.code).toBe(
      "project_not_found",
    );

    const missing = await translate({ projectId: project, path: "skills/demo/missing.md" });
    expect(missing.status).toBe(404);
    expect(((await missing.json()) as { error: { code: string } }).error.code).toBe("unknown_file");

    const notMarkdown = await translate({ projectId: project, path: "skills/demo/notes.txt" });
    expect(notMarkdown.status).toBe(400);

    const noProject = await translate({ path: "skills/demo/SKILL.md" });
    expect(noProject.status).toBe(400);

    const unknownPlugin = await owner.post("/api/plugins/nope/translate", {
      projectId: project,
      path: "skills/nope/SKILL.md",
    });
    expect(unknownPlugin.status).toBe(404);
    expect(prompts).toEqual([]);
  });
});
