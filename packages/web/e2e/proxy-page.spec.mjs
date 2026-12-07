/**
 * The Proxy options page of Settings (admin only, server-global), end to end: the two switches
 * and the shared address open on what the server stores, a Save with nothing changed writes
 * nothing, an edited address is the one atomic PUT with the server's normalization adopted back,
 * and the reachability block lists the targets the server names, fills each row with its own
 * answer, and drops numbers a save has just superseded.
 *
 * The page's own rules have node-only unit tests (`proxy-save-refusal` / `proxy-probe` slotting a
 * refusal and naming its run), and the three refusals it draws in the section are each covered by
 * a browser spec (`proxy-settings-refusal` / `proxy-probe-refusal`). What none of them watch is
 * the page being *used*: this package's vitest has no DOM, so a form that showed the compiled
 * defaults instead of the stored triple, a "no changes" Save that still wrote, an edited address
 * that came back as the bare text typed instead of what the server stored, a probe block listing
 * a frontend copy of the targets, a row that never left "not tested", a save that left stale
 * figures describing a path it had just replaced, or an answer from a superseded run filling a
 * row would all have stayed green.
 *
 * Three tests:
 * 1. the controls open on the stored pair of switches and the stored address; a Save with nothing
 *    changed sends no request and says so; a bare `host:port` is the one PUT (both switches and
 *    the address, nothing else), and the server's normalized form is what the page then shows and
 *    what a fresh mount opens on;
 * 2. the probe block lists exactly the provider hosts the server names, each row "not tested"
 *    before it runs; one press sends one request per provider and each row takes its own verdict
 *    (a latency, or the failure kind in words); a later save clears every figure it superseded;
 * 3. an answer that lands after a save started a new baseline fills no row — the run it belonged
 *    to is over, and the block goes on saying "not tested" rather than reporting a path nothing
 *    travelled.
 *
 * The probe endpoints are stubbed: what these tests are about is what the page does with the
 * answers, and reaching six real provider hosts would make the run depend on the network (the
 * refusal specs next door stub them for the same reason). The settings themselves are real —
 * written and read through the server's own routes, which is where the normalization lives.
 *
 * The settings are server-global in a data root every spec of the run shares, so each test leaves
 * them where it found them (both switches on, no address — the defaults) even when it fails.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** S.common.noChangesToSave. */
const NO_CHANGES = "当前没有需要保存的修改";
/** S.settings.proxyProbeIdle. */
const NOT_TESTED = "未测试";
/** S.settings.proxyProbeFailure, one word per kind the transport can fail with. */
const FAILURE_WORDS = {
  timeout: "连接超时",
  dns: "域名解析失败",
  refused: "连接被拒绝",
  tls: "TLS 握手失败",
  network: "无法连接",
};

/**
 * The provider hosts the server names, in its order — a copy only for the stubs and for asserting
 * that the rows are the server's list rather than a frontend one (the URLs are asserted as read).
 */
const PROVIDERS = ["openai", "anthropic", "gemini", "deepseek", "zai", "bigmodel"];

/** Brand labels the page draws per provider id (identical in every locale). */
const LABEL = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Gemini",
  deepseek: "DeepSeek",
  zai: "Z.AI",
  bigmodel: "BigModel",
};

/**
 * Sign in as the seeded administrator (the page is admin-only) and give the Project a model —
 * the onboarding overlay covers the page without one.
 *
 * The row is ADDED to the table rather than swapped for it: `default_project` is shared by every
 * spec that signs in as the administrator, and replacing the catalog leaves the specs after this
 * one on a Project that offers one model.
 */
async function ready(page) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const held = await (await page.request.get(`${BASE}/api/projects/${projectId}/models`)).json();
  const rows = new Map(
    held.models.map((m) => [
      `${m.provider}/${m.modelId}`,
      { provider: m.provider, modelId: m.modelId },
    ]),
  );
  rows.set("custom/claude-4-8", {
    provider: "custom",
    modelId: "claude-4-8",
    apiKey: "sk-mock",
    baseUrl: MOCK,
    contextWindow: 200000,
  });
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: "claude-4-8" },
      models: [...rows.values()],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
}

/** The stored proxy settings, straight from the server. */
async function storedProxy(page) {
  const res = await page.request.get(`${BASE}/api/admin/settings`);
  expect(res.ok(), "get settings").toBeTruthy();
  const { settings } = await res.json();
  return {
    proxyForApp: settings.proxyForApp,
    proxyForAgent: settings.proxyForAgent,
    proxyUrl: settings.proxyUrl ?? null,
  };
}

/**
 * Writes the proxy settings the way another admin a moment ago would have: one PUT carrying every
 * field, so the state this spec starts from is complete rather than half-replaced.
 */
async function setProxy(page, proxyForApp, proxyForAgent, proxyUrl) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, {
    data: { proxyForApp, proxyForAgent, proxyUrl },
  });
  expect(res.ok(), "put settings").toBeTruthy();
  return storedProxy(page);
}

/** Puts the server-global settings back to their defaults — what every other spec assumes. */
async function leaveDefaults(page) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, {
    data: { proxyForApp: true, proxyForAgent: true, proxyUrl: "" },
  });
  expect(res.ok(), "reset the proxy").toBeTruthy();
}

/** The account menu, then 设置, then 代理选项 — the way a person opens it. */
async function openProxy(page) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "代理选项", exact: true }).click();
  return settings;
}

/** The form's own `<section>`: the two switches and the address. */
function proxyForm(settings) {
  return settings.locator("section").filter({ hasText: "应用程序使用代理" });
}

/** The reachability block: its heading, its button and its list of targets. */
function probeBlock(settings) {
  return settings.locator("section").filter({ hasText: "连通性测速" });
}

/**
 * The toast stack by its own hook rather than by role: the dialog marks the rest of the page
 * aria-hidden, so a toast that is on screen still has to be counted from the DOM.
 */
function toasts(page) {
  return page.locator('section[aria-label="通知"] button');
}

/** Records the bodies of the PUTs this page sends to `/api/admin/settings`, letting them through. */
async function watchPuts(page) {
  const sent = [];
  await page.route("**/api/admin/settings", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    sent.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fallback();
  });
  return sent;
}

/**
 * Answers one probe request per provider with `answers[provider]` (a `ProxyProbeDto` without its
 * provider/url — the stub fills those from the request). `delayMs` holds an answer back, so a test
 * can act while the answer is still in flight. Counts the requests per provider.
 */
async function stubProbes(page, answers, { delayMs = 0 } = {}) {
  const asked = [];
  await page.route("**/api/admin/settings/proxy-probe/*", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const provider = route.request().url().split("/").pop();
    asked.push(provider);
    const target = (
      await (await page.request.get(`${BASE}/api/admin/settings/proxy-probe`)).json()
    ).targets.find((t) => t.provider === provider);
    const answer = { provider, url: target.url, ...answers[provider] };
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ probe: answer }),
    });
  });
  return asked;
}

/** Every row's visible verdict text, provider by provider (the latency line or the failure word). */
function rowText(settings, provider) {
  return probeBlock(settings)
    .locator("li")
    .filter({ hasText: LABEL[provider] })
    .locator("span.tabular-nums");
}

test("the controls open on the stored settings, and a bare host:port comes back normalized", async ({
  page,
}) => {
  await ready(page);
  const stored = await setProxy(page, false, true, "http://192.0.2.10:3128");
  expect(stored.proxyUrl).toBe("http://192.0.2.10:3128");

  const puts = await watchPuts(page);
  await page.goto("/");
  const settings = await openProxy(page);
  const form = proxyForm(settings);
  await expect(form.getByLabel("代理地址")).toBeEnabled();

  // What the server stores — a pair of switches and an address — not what the build compiled in
  // (defaults: both on, no address).
  await expect(form.getByRole("switch", { name: "应用程序使用代理" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(form.getByRole("switch", { name: "Agent 环境使用代理" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(form.getByLabel("代理地址")).toHaveValue("http://192.0.2.10:3128");

  // Nothing changed: the Save writes nothing and says why nothing happened.
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: NO_CHANGES })).toBeVisible();
  expect(puts).toHaveLength(0);

  // A bare `host:port` — the form the server normalizes — is the whole body: both switches, the
  // address, nothing else. The compiled default would have sent the old switch state back.
  await form.getByRole("switch", { name: "应用程序使用代理" }).click();
  await form.getByLabel("代理地址").fill("192.0.2.11:8080");
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "已保存" }).last()).toBeVisible();
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0]).toEqual({
    proxyForApp: true,
    proxyForAgent: true,
    proxyUrl: "192.0.2.11:8080",
  });

  // The server stored its normalized form, and the page adopted it back into the input — not the
  // bare text that was typed.
  const saved = await storedProxy(page);
  expect(saved).toEqual({
    proxyForApp: true,
    proxyForAgent: true,
    proxyUrl: "http://192.0.2.11:8080",
  });
  await expect(form.getByLabel("代理地址")).toHaveValue("http://192.0.2.11:8080");

  // A fresh mount starts from the stored normalized address and the stored switches.
  await page.reload();
  const again = await openProxy(page);
  await expect(proxyForm(again).getByLabel("代理地址")).toHaveValue("http://192.0.2.11:8080");
  await expect(proxyForm(again).getByRole("switch", { name: "应用程序使用代理" })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  await leaveDefaults(page);
});

test("the probe lists the server's targets, fills each row with its own verdict, and a save clears them", async ({
  page,
}) => {
  await ready(page);
  await leaveDefaults(page);

  const named = (await (await page.request.get(`${BASE}/api/admin/settings/proxy-probe`)).json())
    .targets;
  expect(named.map((t) => t.provider)).toEqual(PROVIDERS);

  const asked = await stubProbes(page, {
    openai: { outcome: "reachable", ms: 42, status: 401 },
    anthropic: { outcome: "timeout", ms: 5000 },
    gemini: { outcome: "reachable", ms: 118, status: 403 },
    deepseek: { outcome: "dns", ms: 3 },
    zai: { outcome: "refused", ms: 2 },
    bigmodel: { outcome: "tls", ms: 64 },
  });

  await page.goto("/");
  const settings = await openProxy(page);
  const block = probeBlock(settings);

  // The targets are listed before anyone presses the button, each with the exact URL the server
  // says it would request, and each row says "not tested" — an absence, not a verdict.
  for (const target of named) {
    const row = block.locator("li").filter({ hasText: LABEL[target.provider] });
    await expect(row).toContainText(target.url);
    await expect(rowText(settings, target.provider)).toHaveText(NOT_TESTED);
  }
  const run = block.getByRole("button", { name: "测速", exact: true });
  await expect(run).toBeEnabled();

  await run.click();
  await expect.poll(() => asked.length).toBe(PROVIDERS.length);
  expect([...asked].sort()).toEqual([...PROVIDERS].sort());

  // Each row takes its own answer: the latency for a provider that answered — with the verdict in
  // words beside it for a reader who cannot see the colour, hence the screen-reader half — and the
  // transport's failure named in words for one that did not. No row is left saying "not tested".
  await expect(rowText(settings, "openai")).toHaveText("42 ms · 已连通");
  await expect(rowText(settings, "gemini")).toHaveText("118 ms · 已连通");
  for (const [provider, word] of [
    ["anthropic", FAILURE_WORDS.timeout],
    ["deepseek", FAILURE_WORDS.dns],
    ["zai", FAILURE_WORDS.refused],
    ["bigmodel", FAILURE_WORDS.tls],
  ]) {
    await expect(rowText(settings, provider)).toHaveText(word);
  }

  // A save replaces the path those numbers travelled: they go, and every row is an absence again.
  await proxyForm(settings).getByRole("switch", { name: "Agent 环境使用代理" }).click();
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "已保存" }).last()).toBeVisible();
  for (const provider of PROVIDERS) {
    await expect(rowText(settings, provider)).toHaveText(NOT_TESTED);
  }
  // Nothing was re-run by the save: the figures were dropped, not refreshed behind the reader.
  expect(asked).toHaveLength(PROVIDERS.length);

  await leaveDefaults(page);
});

test("an answer that lands after a save fills no row", async ({ page }) => {
  await ready(page);
  await leaveDefaults(page);

  // Answers held back long enough that the save below certainly starts first.
  const asked = await stubProbes(
    page,
    {
      openai: { outcome: "reachable", ms: 11, status: 200 },
      anthropic: { outcome: "reachable", ms: 12, status: 200 },
      gemini: { outcome: "reachable", ms: 13, status: 200 },
      deepseek: { outcome: "reachable", ms: 14, status: 200 },
      zai: { outcome: "reachable", ms: 15, status: 200 },
      bigmodel: { outcome: "reachable", ms: 16, status: 200 },
    },
    { delayMs: 2500 },
  );

  await page.goto("/");
  const settings = await openProxy(page);
  const block = probeBlock(settings);
  await block.getByRole("button", { name: "测速", exact: true }).click();
  await expect.poll(() => asked.length).toBe(PROVIDERS.length);
  await expect(block.getByRole("button", { name: "测速中…", exact: true })).toBeVisible();

  // A save while the answers are in flight: it adopts a new baseline (and the new address, in
  // whatever shape the server stored it), which is what makes the in-flight run stale.
  const form = proxyForm(settings);
  await form.getByRole("switch", { name: "Agent 环境使用代理" }).click();
  await form.getByLabel("代理地址").fill("http://192.0.2.12:3129");
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "已保存" }).last()).toBeVisible();

  // The run is over by the time its answers land: no row is filled from it, and the block is back
  // at rest rather than stuck saying "measuring".
  await page.waitForTimeout(3000);
  for (const provider of PROVIDERS) {
    await expect(rowText(settings, provider)).toHaveText(NOT_TESTED);
  }
  await expect(block.getByRole("button", { name: "测速", exact: true })).toBeEnabled();

  // The save itself landed, and the page shows what the server stored.
  const stored = await storedProxy(page);
  expect(stored.proxyUrl).toBe("http://192.0.2.12:3129");
  expect(stored.proxyForAgent).toBe(false);
  await expect(form.getByLabel("代理地址")).toHaveValue("http://192.0.2.12:3129");

  await leaveDefaults(page);
});
