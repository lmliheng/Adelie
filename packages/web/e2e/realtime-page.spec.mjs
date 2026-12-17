/**
 * The Real-time voice page of Settings (admin only, server-global), end to end: the four fields
 * open on what the server stores, the key stays write-only, a Save is the one PUT that moves them
 * and then checks itself, and the connectivity check probes what is on screen rather than what is
 * stored.
 *
 * This is the page behind the desktop pet's call — the site, the model, the voice and the key the
 * server relays with. The page's own rules have a node-only unit test (`realtime-save-refusal`
 * slotting a refusal), and what a refused save or check has to say is covered there too. What none
 * of them watch is the page being *used*: this package's vitest has no DOM, so a form that showed
 * the compiled defaults instead of the stored triple, a key box that came back filled with a
 * stored key (the read never carries one), a Save that sent an empty `apiKey` and wiped it, a
 * "no changes" Save that still wrote, a check that probed the stored fields instead of the ones on
 * screen, or a check verdict that outlived the edit it is about would all have stayed green.
 *
 * Three tests hold what a reader acts on:
 * 1. the fields open on the stored site, model and voice with the key box empty and the key's
 *    state drawn under it; a Save with nothing changed writes nothing and says so; an edited voice
 *    is one PUT with no `apiKey` in it, the save follows itself with one check of what it just
 *    stored, and the next mount starts from the new triple;
 * 2. the check probes the fields on screen before any save: a typed site, model and voice go on
 *    the wire, zero PUTs; an edit clears the verdict it is about; a provider that does not accept
 *    the fields comes back as its own sentence under the key;
 * 3. a site the server refuses never leaves the tab: the sentence lands under that field alone,
 *    nothing is written, no check runs, and the corrected site is the next PUT that lands.
 *
 * The connectivity check is stubbed (`POST /api/realtime/test`): the point of these tests is what
 * the page does with an answer, and a real check would open a WebSocket to whichever site is
 * stored. The save's own follow-up check is why every test registers the stub before the first
 * Save.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** S.common.noChangesToSave. */
const NO_CHANGES = "当前没有需要保存的修改";
/** S.settings.realtimeKeyStored / S.settings.realtimeKeyMissing. */
const KEY_STORED = "已保存密钥";
const KEY_MISSING = "尚未保存密钥，桌宠通话暂不可用";
/** S.errors.byCode.invalid_realtime_base_url. */
const BASE_URL_REFUSED = "服务地址必须是完整的 http(s) 地址。";
/** S.errors.byCode.realtime_credential_refused. */
const CREDENTIAL_REFUSED =
  "语音服务不认这把密钥：到「设置 › 语音和翻译」的「实时语音」检查 API 密钥，改完点「测试连通性」。";
/** The endpoint the stubbed check reports, and the sentence it produces. */
const ENDPOINT = "ws://127.0.0.1:9/api-ws/v1/realtime?model=probe";
const CHECK_OK = `连通正常，用的是 ${ENDPOINT}`;

/**
 * Sign in as the seeded administrator (the section is admin-only) and give the Project a model —
 * the onboarding overlay covers the page without one.
 *
 * The row is ADDED to the table rather than swapped for it: `default_project` is shared by every
 * spec that signs in as the administrator, and replacing the catalog leaves the specs after this
 * one on a Project that offers one model. It is set by its reference, so a rerun over the same
 * data root replaces it instead of tripping the duplicate check.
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

/** The stored real-time config, straight from the server (the key shows only as `hasKey`). */
async function storedRealtime(page) {
  const res = await page.request.get(`${BASE}/api/realtime/config`);
  expect(res.ok(), "get realtime config").toBeTruthy();
  return (await res.json()).config;
}

/** Writes a config the way another admin a moment ago would have: one PUT, all four fields. */
async function setRealtime(page, baseUrl, model, voice, apiKey) {
  const res = await page.request.put(`${BASE}/api/realtime/config`, {
    data: { baseUrl, model, voice, apiKey },
  });
  expect(res.ok(), "put realtime config").toBeTruthy();
  return storedRealtime(page);
}

/** The account menu, then 设置, then 语音和翻译 — the way a person opens it. */
async function openRealtime(page) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "语音和翻译", exact: true }).click();
  return settings;
}

/** The real-time form: the four fields and the key's state — one `<section>`. */
function realtimeForm(settings) {
  return settings.locator("section").filter({ hasText: "实时模型" });
}

/**
 * The toast stack by its own hook rather than by role: the dialog marks the rest of the page
 * aria-hidden, so a toast that is on screen still has to be counted from the DOM.
 */
function toasts(page) {
  return page.locator('section[aria-label="通知"] button');
}

/**
 * Answers `POST /api/realtime/test` with `answer` and records the bodies it was asked to check.
 * Stubbed so the Save's own follow-up check is instant and deterministic — no provider is
 * involved.
 */
async function stubCheck(page, answer) {
  const seen = [];
  await page.route("**/api/realtime/test", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    seen.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(answer),
    });
  });
  return seen;
}

/** Records the bodies of the PUTs this page sends to `/api/realtime/config`, letting them through. */
async function watchPuts(page) {
  const sent = [];
  await page.route("**/api/realtime/config", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    sent.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fallback();
  });
  return sent;
}

const OK_ANSWER = { ok: true, message: "", endpoint: ENDPOINT };

test("the fields open on the stored triple with the key write-only, and a save checks what it stored", async ({
  page,
}) => {
  await ready(page);
  const site = "https://realtime-page-a.example";
  const model = `rt-model-${Date.now()}`;
  await setRealtime(page, site, model, "Tina", "sk-page-a");

  const checks = await stubCheck(page, OK_ANSWER);
  const puts = await watchPuts(page);

  await page.goto("/");
  const settings = await openRealtime(page);
  const form = realtimeForm(settings);
  await expect(form.getByLabel("服务地址")).toBeEnabled();

  // What the server stores, not what the build compiled in — and the key box is empty by design,
  // with the state line standing in for the value the read never carries.
  await expect(form.getByLabel("服务地址")).toHaveValue(site);
  await expect(form.getByLabel("实时模型")).toHaveValue(model);
  await expect(form.getByLabel("音色")).toHaveValue("Tina");
  await expect(form.getByLabel("API 密钥")).toHaveValue("");
  await expect(form.getByText(KEY_STORED, { exact: true })).toBeVisible();
  await expect(form.getByText(KEY_MISSING)).toHaveCount(0);
  await expect(form.getByText("留空表示沿用已保存的密钥")).toBeVisible();

  // Nothing changed: the Save writes nothing, checks nothing, and says why nothing happened.
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: NO_CHANGES })).toBeVisible();
  expect(puts).toHaveLength(0);
  expect(checks).toHaveLength(0);

  // An edited voice is the whole body — and the key is omitted, not sent empty, so it survives.
  await form.getByLabel("音色").fill("Serena");
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "已保存" })).toBeVisible();
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0]).toEqual({ baseUrl: site, model, voice: "Serena" });
  expect("apiKey" in puts[0]).toBe(false);

  // The save follows itself with one check of what it just stored.
  await expect.poll(() => checks.length).toBe(1);
  expect(checks[0]).toEqual({ baseUrl: site, model, voice: "Serena" });
  await expect(form.getByText(CHECK_OK)).toBeVisible();

  // Adopted: the box is empty again, the state line still says a key is stored.
  await expect(form.getByLabel("音色")).toHaveValue("Serena");
  await expect(form.getByLabel("API 密钥")).toHaveValue("");
  await expect(form.getByText(KEY_STORED, { exact: true })).toBeVisible();

  // A fresh mount starts from the new triple.
  expect((await storedRealtime(page)).voice).toBe("Serena");
  await page.reload();
  const again = await openRealtime(page);
  await expect(realtimeForm(again).getByLabel("音色")).toHaveValue("Serena");
  await expect(realtimeForm(again).getByLabel("API 密钥")).toHaveValue("");
});

test("the check probes the fields on screen, and an edit clears the verdict it is about", async ({
  page,
}) => {
  await ready(page);
  const storedSite = "https://realtime-page-stored.example";
  const storedModel = `rt-stored-${Date.now()}`;
  await setRealtime(page, storedSite, storedModel, "Tina", "sk-page-b");

  const checks = await stubCheck(page, OK_ANSWER);
  const puts = await watchPuts(page);

  await page.goto("/");
  const settings = await openRealtime(page);
  const form = realtimeForm(settings);
  const probe = settings.getByRole("button", { name: "测试连通性", exact: true });
  await expect(probe).toBeEnabled();

  // Typed, not saved: the check must ask about the fields in front of the operator.
  const typedSite = "https://realtime-page-typed.example";
  const typedModel = "typed-model-1";
  await form.getByLabel("服务地址").fill(typedSite);
  await form.getByLabel("实时模型").fill(typedModel);
  await form.getByLabel("音色").fill("Kiki");
  await probe.click();

  await expect(form.getByText(CHECK_OK)).toBeVisible();
  expect(checks).toHaveLength(1);
  expect(checks[0]).toEqual({ baseUrl: typedSite, model: typedModel, voice: "Kiki" });
  expect("apiKey" in checks[0]).toBe(false);
  expect(puts).toHaveLength(0);

  // The verdict is about those fields; editing one takes it away.
  await form.getByLabel("音色").fill("Sunny");
  await expect(form.getByText(CHECK_OK)).toHaveCount(0);

  // A provider that does not accept the fields comes back as its own sentence under the key.
  const message = "The voice is not available.";
  await page.unroute("**/api/realtime/test");
  await stubCheck(page, { ok: false, message, endpoint: ENDPOINT });
  await probe.click();
  await expect(form.getByText(`连不通，用的是 ${ENDPOINT}：${message}`)).toBeVisible();
  await expect(form.getByRole("alert")).toHaveCount(1);

  // A failure this product named carries its code: the page says why in the reader's language
  // instead of putting the server's English sentence beside the endpoint.
  await page.unroute("**/api/realtime/test");
  await stubCheck(page, {
    ok: false,
    code: "realtime_credential_refused",
    message: "The speech service refused the credential (HTTP 401).",
    endpoint: ENDPOINT,
  });
  await probe.click();
  await expect(form.getByText(`连不通，用的是 ${ENDPOINT}：${CREDENTIAL_REFUSED}`)).toBeVisible();
  await expect(form.getByText("refused the credential")).toHaveCount(0);
  await expect(form.getByRole("alert")).toHaveCount(1);

  // Nothing above was a save: the server still holds the triple it held when the page opened.
  const stored = await storedRealtime(page);
  expect(stored.baseUrl).toBe(storedSite);
  expect(stored.model).toBe(storedModel);
  expect(stored.voice).toBe("Tina");
  expect(puts).toHaveLength(0);
});

test("a refused site lands under that field alone and writes nothing", async ({ page }) => {
  await ready(page);
  const storedSite = "https://realtime-page-keep.example";
  const storedModel = `rt-keep-${Date.now()}`;
  await setRealtime(page, storedSite, storedModel, "Tina", "sk-page-c");

  const checks = await stubCheck(page, OK_ANSWER);
  const puts = await watchPuts(page);

  await page.goto("/");
  const settings = await openRealtime(page);
  const form = realtimeForm(settings);
  await expect(form.getByLabel("服务地址")).toBeEnabled();

  // `ftp://` is a URL the input accepts and the server refuses, so this is its rejection, not the
  // browser's: the sentence goes under this field, nothing else is marked, nothing is written.
  await form.getByLabel("服务地址").fill("ftp://example.com");
  await settings.getByRole("button", { name: "保存", exact: true }).click();

  await expect(form.getByText(BASE_URL_REFUSED)).toBeVisible();
  await expect(form.getByLabel("服务地址")).toHaveAttribute("aria-invalid", "true");
  await expect(form.getByLabel("实时模型")).not.toHaveAttribute("aria-invalid", "true");
  await expect(form.getByLabel("音色")).not.toHaveAttribute("aria-invalid", "true");
  await expect(form.getByRole("alert")).toHaveCount(1);
  await expect(form.getByText("操作被拒绝")).toHaveCount(0);
  await expect(toasts(page)).toHaveCount(0);
  expect(puts).toHaveLength(1);
  // A refused save never runs the follow-up check: there is nothing new to check.
  expect(checks).toHaveLength(0);

  const kept = await storedRealtime(page);
  expect(kept.baseUrl).toBe(storedSite);
  expect(kept.model).toBe(storedModel);

  // The same button is the retry: the corrected site is the next PUT, and it lands.
  const fixed = "https://realtime-page-fixed.example";
  await form.getByLabel("服务地址").fill(fixed);
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect.poll(() => puts.length).toBe(2);
  expect(puts[1]).toEqual({ baseUrl: fixed, model: storedModel, voice: "Tina" });
  await expect(form.getByText(BASE_URL_REFUSED)).toHaveCount(0);
  expect((await storedRealtime(page)).baseUrl).toBe(fixed);
});
