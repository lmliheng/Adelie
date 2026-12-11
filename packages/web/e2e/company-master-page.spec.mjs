/**
 * The company-mode master switch, used the way an admin uses it: Settings › 服务器 › 公司模式.
 *
 * The switch's rules are unit-tested (`test/company-mode-write.test.ts`): the flip is the save,
 * one field alone, the answer is adopted, a failed write reverts to the stored value. What no
 * test watched until now is the page and the shell around it — this package's vitest has no DOM,
 * and the only other browser spec that touches this switch (`server-switch-read-refusal`) covers
 * the failed read. Nothing would go red if the flip landed and the shell kept drawing no
 * work-mode switch until a reload, if the page never told the auth context what it just wrote
 * (`/api/me` carries the flag the shell reads), if the mode switch stayed after the master went
 * off while the organization routes already answered 404, if turning the master on slipped the
 * reader into company mode, if the personal switch on 通用 did not follow the master, or if a
 * failed write left the knob on the value the server refused with the reason in a toast.
 *
 * Company mode is server-global and off on a fresh server, and the whole suite shares one data
 * root: every case stores the state it needs over the API before it starts and puts the switch
 * back to off afterwards, so the specs that expect the mode off (general-page) still find it so.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The sentence the page draws for a write refused with `internal` (`S.errors.byCode`). */
const REFUSED = "服务器内部错误，请稍后重试。";
/** The beta line under the switch, drawn whether the switch stands on or off. */
const BETA = "内测功能：可能有不稳定的现象，遇到问题请反馈。";

/**
 * Sign in as the seeded administrator and make sure the Project has a model (the onboarding
 * overlay covers the page without one). The model row is ADDED to the table rather than swapping
 * the table for it: the suite shares one data root, and other specs' rows have to survive this
 * one — the rule 7.196 already taught (`asr-refusal-once`).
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

/** The server's stored master switch, written the way another page would — never through this one. */
async function setMaster(page, on) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, { data: { companyMode: on } });
  expect(res.ok(), `store company mode ${on}`).toBeTruthy();
}

/** The settings dialog, opened the way a person opens it: the user menu, then a page. */
async function openSettings(page, section) {
  // The user menu shares its name with the Project switcher, so take the last match (as chat.spec).
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: section, exact: true }).click();
  return settings;
}

/** The section element holding the switch, so both the switch and its line are read together. */
function sectionOf(settings) {
  return settings.locator("section").filter({ hasText: "启用公司模式" });
}

/** The shell's 开发 | 公司 switch, which exists only while the mode is available. */
function workModeGroup(page) {
  return page.getByRole("group", { name: "工作模式" });
}

/**
 * Every `PUT /api/admin/settings` the page itself sends, body included. Listening on the page
 * rather than stubbing the route keeps the real server writing; it also tells a write asked for
 * twice (or one carrying more fields than it changed) from the single one-field PUT this page is.
 */
function recordWrites(page) {
  const writes = [];
  page.on("request", (req) => {
    if (req.method() !== "PUT") return;
    if (new URL(req.url()).pathname !== "/api/admin/settings") return;
    writes.push(req.postDataJSON());
  });
  return writes;
}

test("the flip is the save, and the shell draws the mode switch without a reload", async ({
  page,
}) => {
  await ready(page);
  await setMaster(page, false);
  try {
    const writes = recordWrites(page);
    await page.goto("/");
    await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
    // Off on the server, off here: no switch to switch, not even a disabled one.
    await expect(workModeGroup(page)).toHaveCount(0);

    const settings = await openSettings(page, "公司模式");
    const section = sectionOf(settings);
    const knob = section.getByRole("switch", { name: "启用公司模式" });
    // The switch opens on the stored value, off, and only after that value arrived.
    await expect(knob).toBeEnabled();
    await expect(knob).not.toBeChecked();
    await expect(section.getByText(BETA)).toBeVisible();

    await knob.click();
    await expect(knob).toBeChecked();
    // One request, one field: nothing else of the stored settings is resent by a flip.
    await expect.poll(() => writes.length).toBe(1);
    expect(writes).toEqual([{ companyMode: true }]);

    // The personal switch on 通用 follows the master at once (it is drawn only while the
    // server allows the mode at all).
    await settings.getByRole("button", { name: "通用", exact: true }).click();
    await expect(settings.getByRole("switch", { name: "公司模式", exact: true })).toBeVisible();

    // Closing the dialog is not a reload: the shell's own switch has to be there already,
    // because the page re-read /api/me after writing.
    await settings.getByRole("button", { name: "关闭" }).click();
    await expect(settings).toBeHidden();
    await expect(workModeGroup(page)).toBeVisible();
    // Bringing the switch back must not move the reader into the mode: they stay in 开发.
    await expect(
      workModeGroup(page).getByRole("button", { name: "开发", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    const stored = await (await page.request.get(`${BASE}/api/admin/settings`)).json();
    expect(stored.settings.companyMode).toBe(true);
  } finally {
    await setMaster(page, false);
  }
});

test("turning it off takes the mode switch away and 404s the organization routes", async ({
  page,
}) => {
  await ready(page);
  await setMaster(page, true);
  try {
    const writes = recordWrites(page);
    await page.goto("/");
    const group = workModeGroup(page);
    await expect(group).toBeVisible();

    const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
      .projectId;

    const settings = await openSettings(page, "公司模式");
    const knob = sectionOf(settings).getByRole("switch", { name: "启用公司模式" });
    await expect(knob).toBeChecked();

    await knob.click();
    await expect(knob).not.toBeChecked();
    await expect.poll(() => writes.length).toBe(1);
    expect(writes).toEqual([{ companyMode: false }]);

    // The shell and the server agree without a reload: the switch is gone, and the routes the
    // switch leads to answer the server's own refusal.
    await settings.getByRole("button", { name: "关闭" }).click();
    await expect(settings).toBeHidden();
    await expect(group).toHaveCount(0);

    const orgs = await page.request.get(`${BASE}/api/projects/${projectId}/organizations`);
    expect(orgs.status()).toBe(404);
    expect((await orgs.json()).error.code).toBe("company_mode_off");

    // The personal switch is gone with the master: nothing on 通用 claims a mode nobody can enter.
    const again = await openSettings(page, "通用");
    await expect(again.getByRole("switch", { name: "公司模式", exact: true })).toHaveCount(0);
  } finally {
    await setMaster(page, false);
  }
});

test("a refused write puts the switch back and names the reason under it", async ({ page }) => {
  await ready(page);
  await setMaster(page, true);
  try {
    // The write under test is the page's own request; the refusal is the app's own sentence
    // for the code the server answers (`internal`). Nothing is stored, so nothing changes.
    await page.route("**/api/admin/settings", async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "internal", message: "Internal server error" } }),
      });
    });
    await page.goto("/");
    const settings = await openSettings(page, "公司模式");
    const section = sectionOf(settings);
    const knob = section.getByRole("switch", { name: "启用公司模式" });
    await expect(knob).toBeChecked();

    await knob.click();
    // Back on the value the server holds — not the one that was asked for, and not a default.
    await expect(knob).toBeChecked();
    await expect(knob).toBeEnabled();
    // The reason sits under the switch it went back on, on the same surface.
    await expect(section.getByText(REFUSED)).toBeVisible();

    const stored = await (await page.request.get(`${BASE}/api/admin/settings`)).json();
    expect(stored.settings.companyMode).toBe(true);

    // And the shell never saw a change: the mode switch is still there.
    await settings.getByRole("button", { name: "关闭" }).click();
    await expect(settings).toBeHidden();
    await expect(workModeGroup(page)).toBeVisible();
  } finally {
    await setMaster(page, false);
  }
});

/**
 * The one state a normal run never lingers in: the section is mounted and its settings read is
 * still out. Until a stored value arrives the knob must be dead — a switch that can be flipped
 * before anyone knows what the server holds would either send a write from a guess or, with the
 * optimistic move, show a position the server never had. The pre-hydration value is off, so a
 * server that holds the mode on is the case where "just show something" would be most visible.
 *
 * The read is held at `page.route` (the page's own GET; the fixture's `page.request` is a
 * different context and is not intercepted), then released, which is also the only way to
 * observe the hand-over from dead-and-off to alive-on-the-stored-value.
 */
test("the switch is dead until the stored value arrives, then opens on it", async ({ page }) => {
  await ready(page);
  await setMaster(page, true);
  try {
    let release;
    const held = new Promise((resolve) => (release = resolve));
    let reads = 0;
    await page.route("**/api/admin/settings", async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      reads += 1;
      await held;
      await route.fallback();
    });

    await page.goto("/");
    const settings = await openSettings(page, "公司模式");
    const section = sectionOf(settings);
    const knob = section.getByRole("switch", { name: "启用公司模式" });

    // Mounted with no value yet: drawn dead on the pre-hydration off, not on a guess at the
    // stored on. The beta line stands whatever the read is doing.
    await expect(knob).toBeVisible();
    await expect(knob).toBeDisabled();
    await expect(knob).not.toBeChecked();
    await expect(section.getByText(BETA)).toBeVisible();
    expect(reads, "the read under test was the page's own").toBeGreaterThan(0);

    // A press that lands while the read is out does nothing at all: no optimistic flip, no PUT.
    const writes = recordWrites(page);
    await knob.click({ timeout: 1_000 }).catch(() => {});
    expect(writes).toEqual([]);
    await expect(knob).not.toBeChecked();

    // The answer arrives: the switch comes alive on the stored value (on, unlike the
    // pre-hydration off) and only now takes a flip, which is still one single-field PUT.
    release();
    await expect(knob).toBeEnabled();
    await expect(knob).toBeChecked();
    await knob.click();
    await expect(knob).not.toBeChecked();
    await expect.poll(() => writes.length).toBe(1);
    expect(writes).toEqual([{ companyMode: false }]);
  } finally {
    await setMaster(page, false);
  }
});
