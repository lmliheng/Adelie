/**
 * Translation settings (GET|PUT /api/translation/config) and the completion they drive: the
 * admin-only config route stores the OpenAI-compatible site, model and write-only key, and
 * `completeTranslationText` asks that site with that key and model.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { TranslationConfigResponse, TranslationTestResponse } from "../src/api/types.js";
import {
  DEFAULT_TRANSLATION_BASE_URL,
  DEFAULT_TRANSLATION_MODEL,
  completeTranslationText,
} from "../src/services/translation.js";
import { apiClient, createTestApp, loginAdmin, provisionUser } from "./helpers.js";
import type { TestApp } from "./helpers.js";

interface ErrorBody {
  error: { code: string; message: string };
}

function answer(res: http.ServerResponse, model: string, text: string): void {
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
    connection: "keep-alive",
  });
  const chunk = (delta: Record<string, unknown>, finish: string | null = null) =>
    `data: ${JSON.stringify({
      id: "chatcmpl-translate",
      object: "chat.completion.chunk",
      created: 0,
      model,
      choices: [{ index: 0, delta, finish_reason: finish }],
    })}\n\n`;
  res.write(chunk({ role: "assistant", content: "" }));
  res.write(chunk({ content: text }));
  res.write(chunk({}, "stop"));
  res.write(
    `data: ${JSON.stringify({
      id: "chatcmpl-translate",
      object: "chat.completion.chunk",
      created: 0,
      model,
      choices: [],
      usage: { prompt_tokens: 3, completion_tokens: 3, total_tokens: 6 },
    })}\n\n`,
  );
  res.write("data: [DONE]\n\n");
  res.end();
}

describe("translation settings route", () => {
  let t: TestApp;
  let admin: ReturnType<typeof apiClient>;
  let user: ReturnType<typeof apiClient>;

  beforeAll(async () => {
    t = await createTestApp();
    admin = apiClient(t.app, (await loginAdmin(t.app)).cookie);
    user = apiClient(t.app, (await provisionUser(t.app, "norm")).cookie);
  });
  afterAll(async () => {
    await t.cleanup();
  });
  beforeEach(() => {
    t.deps.db.exec("DELETE FROM server_settings");
  });

  const getConfig = async (client = admin): Promise<TranslationConfigResponse["config"]> => {
    const res = await client.get("/api/translation/config");
    expect(res.status).toBe(200);
    return ((await res.json()) as TranslationConfigResponse).config;
  };
  const putConfig = (body: unknown, client = admin) => client.put("/api/translation/config", body);
  const testConfig = (body: unknown, client = admin) => client.post("/api/translation/test", body);

  it("keeps the config route to admins, and writes nothing for anyone else", async () => {
    expect((await user.get("/api/translation/config")).status).toBe(403);
    expect((await putConfig({ model: "x" }, user)).status).toBe(403);
    expect((await testConfig({}, user)).status).toBe(403);
    expect(t.deps.db.prepare("SELECT count(*) AS n FROM server_settings").get()).toEqual({ n: 0 });
  });

  it("reads the built-in site and model, and no key, before anything is stored", async () => {
    expect(await getConfig()).toEqual({
      baseUrl: DEFAULT_TRANSLATION_BASE_URL,
      model: DEFAULT_TRANSLATION_MODEL,
      hasKey: false,
    });
  });

  it("stores the site, the model and the key, and never hands the key back", async () => {
    const res = await putConfig({
      baseUrl: "https://example.test/v1",
      model: "translate-model",
      apiKey: "sk-translation",
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as TranslationConfigResponse).config).toEqual({
      baseUrl: "https://example.test/v1",
      model: "translate-model",
      hasKey: true,
    });
    expect(await getConfig()).toEqual({
      baseUrl: "https://example.test/v1",
      model: "translate-model",
      hasKey: true,
    });
    expect(JSON.stringify(await getConfig())).not.toContain("sk-translation");
    expect(t.deps.serverSettingsRepo.getTranslationSettings().apiKey).toBe("sk-translation");
  });

  it("keeps the stored key when a PUT omits it or sends an empty one", async () => {
    await putConfig({ apiKey: "sk-secret" });
    const omitted = await putConfig({ model: "other-model" });
    expect(((await omitted.json()) as TranslationConfigResponse).config.hasKey).toBe(true);
    expect(t.deps.serverSettingsRepo.getTranslationSettings().apiKey).toBe("sk-secret");

    const blank = await putConfig({ apiKey: "" });
    expect(((await blank.json()) as TranslationConfigResponse).config.hasKey).toBe(true);
    expect(t.deps.serverSettingsRepo.getTranslationSettings().apiKey).toBe("sk-secret");
  });

  it("refuses an unusable site or a malformed model, and writes none of its fields", async () => {
    const before = t.deps.serverSettingsRepo.getTranslationSettings();
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ baseUrl: "not a url" }, "invalid_translation_base_url"],
      [{ model: 123 }, "invalid_translation_model"],
      [{ model: "   " }, "invalid_translation_model"],
      [{ apiKey: 123 }, "invalid_translation_api_key"],
    ];
    for (const [body, code] of cases) {
      const res = await putConfig(body);
      expect(res.status, code).toBe(400);
      expect(((await res.json()) as ErrorBody).error.code).toBe(code);
    }
    expect(t.deps.serverSettingsRepo.getTranslationSettings()).toEqual(before);
  });

  it("refuses a connectivity check with no key anywhere, before any request", async () => {
    const res = await testConfig({});
    expect(res.status).toBe(400);
    expect(((await res.json()) as ErrorBody).error.code).toBe("translation_not_configured");
  });

  it("checks the fields on screen, reports the endpoint and writes nothing", async () => {
    const seen: Array<{ auth?: string; body?: Record<string, unknown> }> = [];
    const server = http.createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        seen.push({
          auth: req.headers.authorization,
          body: JSON.parse(raw) as Record<string, unknown>,
        });
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: "pong" } }] }));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const res = await testConfig({
        baseUrl: `http://127.0.0.1:${port}/v1`,
        model: "probe-model",
        apiKey: "sk-probe",
      });
      expect(res.status).toBe(200);
      expect((await res.json()) as TranslationTestResponse).toEqual({
        ok: true,
        message: "",
        endpoint: `http://127.0.0.1:${port}/v1/chat/completions`,
      });
      expect(seen).toHaveLength(1);
      expect(seen[0]?.auth).toBe("Bearer sk-probe");
      expect(seen[0]?.body?.model).toBe("probe-model");
      expect(t.deps.serverSettingsRepo.getTranslationSettings().apiKey).toBe("");
    } finally {
      server.close();
    }
  });

  it("uses the stored key when a check omits it, and names provider refusals", async () => {
    let status = 401;
    let payload: unknown = { error: { message: "invalid api key" } };
    const server = http.createServer((_req, res) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(payload));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      await putConfig({
        baseUrl: `http://127.0.0.1:${port}/v1`,
        model: "stored-model",
        apiKey: "sk-stored",
      });
      const refused = await testConfig({});
      expect(refused.status).toBe(200);
      expect(await refused.json()).toEqual({
        ok: false,
        code: "translation_credential_refused",
        message: "The translation service refused the credential (HTTP 401).",
        endpoint: `http://127.0.0.1:${port}/v1/chat/completions`,
      });

      status = 400;
      payload = { error: { message: "Model Not Exist" } };
      const upstream = await testConfig({});
      expect(await upstream.json()).toEqual({
        ok: false,
        code: "translation_upstream",
        message: "Model Not Exist",
        endpoint: `http://127.0.0.1:${port}/v1/chat/completions`,
      });
    } finally {
      server.close();
    }
  });
});

describe("completeTranslationText", () => {
  let server: http.Server | undefined;

  afterEach(() => {
    server?.close();
    server = undefined;
  });

  it("asks the configured site with the stored key and model", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const auths: Array<string | undefined> = [];
    server = http.createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        bodies.push(JSON.parse(body) as Record<string, unknown>);
        auths.push(req.headers.authorization);
        answer(res, "translate-model", "# 标题");
      });
    });
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;

    const result = await completeTranslationText(
      {
        baseUrl: `http://127.0.0.1:${port}/v1`,
        model: "translate-model",
        apiKey: "sk-translation",
      },
      "translate this",
      { maxTokens: 1024 },
    );
    expect(result).toEqual({ ok: true, text: "# 标题" });
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.model).toBe("translate-model");
    expect(Number(bodies[0]?.max_tokens ?? bodies[0]?.max_completion_tokens)).toBe(1024);
    expect(auths[0]).toBe("Bearer sk-translation");
  });

  it("reports no_model when no key is stored, and a provider refusal as failed", async () => {
    expect(
      await completeTranslationText(
        { baseUrl: DEFAULT_TRANSLATION_BASE_URL, model: DEFAULT_TRANSLATION_MODEL, apiKey: "" },
        "translate this",
      ),
    ).toMatchObject({ ok: false, cause: "no_model" });

    server = http.createServer((_req, res) => {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: "invalid api key", type: "auth" } }));
    });
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    const failed = await completeTranslationText(
      {
        baseUrl: `http://127.0.0.1:${port}/v1`,
        model: "translate-model",
        apiKey: "sk-bad",
      },
      "translate this",
    );
    expect(failed).toMatchObject({ ok: false, cause: "failed" });
  });
});
