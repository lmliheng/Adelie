/**
 * The General page of Settings, end to end: the language, the currency, and the one switch on it
 * that reaches outside the browser.
 *
 * Every row here is a browser preference, and two of them are only half the story on their own:
 * the language remounts the whole UI tree (so the page must say which language it is showing, and
 * the next load must start from the stored choice), and the notification switch depends on a
 * platform answer the user cannot see anywhere else. The rules have node-only unit tests
 * (`notification-pref.test.ts`, `locale.test.ts`); the page itself has none, and this package's
 * vitest has no DOM — a switch that stored the preference before asking, a hint that never
 * appeared after a refusal, a language segment that wrote storage without switching the
 * dictionary, or a currency that did not survive a reload would all have stayed green.
 *
 * Five tests hold what a reader acts on:
 * 1. currency and language: the segments mirror the stored values, the currency survives a
 *    reload, switching to English turns the interface (and `<html lang>`) English at once and
 *    from the next load on, and "follow the system" on a zh-CN device comes back to Chinese;
 * 2. a granted platform (real: `grantPermissions` against the full Chromium build): the switch
 *    stores the opt-in only after the grant, the next load starts on, and turning it off needs
 *    no permission at all;
 * 3. a denying platform: the sentence is on screen before anything is clicked, and clicking the
 *    switch leaves both the switch and storage off;
 * 4. a prompt closed without an answer, and a platform with no Notification API: the first
 *    explains itself only after the ask and stores nothing, the second is disabled with its
 *    reason.
 *
 * States a browser here cannot be made to produce are handed to the page through the API's own
 * contract instead of a real platform: the full Chromium build reports "default" until something
 * grants it and then keeps that grant, so a denial cannot be staged there, and a closed system
 * prompt — which leaves "default" on the page but is a decision the platform took — cannot be
 * staged at all.
 *
 * The accounts are unique to the run, so a rerun on one data root starts with nothing stored.
 */

import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

// The headless shell Playwright launches by default answers "denied" to every notification
// permission query — `grantPermissions` has no effect there — so the one state this page is
// about ("the platform granted it") could never be reached. The full Chromium build grants for
// real, which is why this one file names its channel; every other spec runs the default shell.
test.use({ channel: "chromium" });

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId() {
  return `gen_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/** The General page's "why not" sentences, verbatim (lib/strings.ts / strings-en.ts). */
const DENIED = "系统已拒绝本应用的通知权限。请先在系统的通知设置中允许，再打开这个开关。";
const DISMISSED = "权限提示被关闭、没有给出答复，通知因此保持关闭。再次打开这个开关可以重新申请。";
const UNSUPPORTED = "当前浏览器不支持系统通知。";

/**
 * Sign in as a fresh account, give its Project a model (the onboarding overlay covers the shell
 * without one) and land on the new-chat page — the account row that opens Settings is there.
 */
async function ready(page, userId) {
  await provisionAndLogin(page.request, userId, P);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: "claude-4-8" },
      models: [
        {
          provider: "custom",
          modelId: "claude-4-8",
          apiKey: "sk-mock",
          baseUrl: MOCK,
          contextWindow: 200000,
        },
      ],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
  await page.goto(`${BASE}/chat`);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
}

/** The account menu, then 设置, then 通用 — the way a person opens this page. */
async function openGeneral(page, accountName) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "通用", exact: true }).click();
  return settings;
}

/**
 * One preference row, found by the title it draws. `hasText` rather than an inner locator: the
 * `has` option is re-rooted inside each candidate, so a locator that already names the dialog
 * matches nothing under a row.
 */
function prefRow(settings, label) {
  return settings.locator(".ui-field").filter({ hasText: label });
}

/** A segmented option inside the row titled `label`; the same word can title another row. */
function segment(settings, label, option) {
  return prefRow(settings, label).getByRole("button", { name: option, exact: true });
}

/** Everything the page reads and writes, plus what the platform says right now. */
async function state(page) {
  return page.evaluate(() => ({
    lang: document.documentElement.lang,
    storedLang: localStorage.getItem("penguin.lang"),
    storedCurrency: localStorage.getItem("penguin.currency"),
    notifications: localStorage.getItem("penguin.notifications"),
    permission: typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  }));
}

test("the language and currency rows are the stored preference, and the next load starts from them", async ({
  page,
}) => {
  const userId = freshUserId();
  await ready(page, userId);
  expect(await state(page)).toMatchObject({
    lang: "zh-CN",
    storedLang: null,
    storedCurrency: null,
  });

  const settings = await openGeneral(page, userId);

  // The two segments that exist on this page open on the defaults: Chinese and CNY.
  await expect(segment(settings, "语言", "中文")).toHaveAttribute("aria-pressed", "true");
  await expect(segment(settings, "语言", "English")).toHaveAttribute("aria-pressed", "false");
  await expect(segment(settings, "币种", "人民币 ¥")).toHaveAttribute("aria-pressed", "true");
  // The personal company-mode switch is only drawn while the server allows the mode at all;
  // this deployment's master switch is off, so the row is absent rather than off.
  await expect(settings.getByRole("switch", { name: "公司模式", exact: true })).toHaveCount(0);

  // Currency is display-only (storage is always USD) and outlives the page.
  await segment(settings, "币种", "美元 $").click();
  await expect.poll(async () => (await state(page)).storedCurrency).toBe("USD");
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  const reopened = await openGeneral(page, userId);
  await expect(segment(reopened, "币种", "美元 $")).toHaveAttribute("aria-pressed", "true");

  // English takes effect at once: the tree is remounted on the locale, which is also why the
  // settings dialog it was clicked in is gone — the whole interface is rebuilt in the new words.
  await segment(reopened, "语言", "English").click();
  await expect(page.getByRole("dialog", { name: "设置" })).toHaveCount(0);
  await expect.poll(async () => (await state(page)).lang).toBe("en");
  expect((await state(page)).storedLang).toBe("en");
  await expect(
    page.getByPlaceholder(/Type a message\. Enter to send, Shift\+Enter for newline, paste images/),
  ).toBeVisible();

  // The next load starts from the stored choice, and the page names it.
  await page.reload();
  await expect(page.getByPlaceholder(/Type a message/)).toBeVisible();
  expect((await state(page)).lang).toBe("en");
  await page.getByRole("button", { name: userId }).last().click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const english = page.getByRole("dialog", { name: "Settings" });
  await expect(english).toBeVisible();
  await english.getByRole("button", { name: "General", exact: true }).click();
  await expect(
    prefRow(english, "Language").getByRole("button", { name: "English", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  // "System" is not a third worth storing for its own sake: on this zh-CN device it resolves
  // back to Chinese, which is what tells it apart from the explicit English just left behind.
  await prefRow(english, "Language").getByRole("button", { name: "System", exact: true }).click();
  await expect.poll(async () => (await state(page)).lang).toBe("zh-CN");
  expect((await state(page)).storedLang).toBe("system");
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  expect(await state(page)).toMatchObject({ lang: "zh-CN", storedLang: "system" });
});

test("a granted platform: the switch stores the opt-in after the grant, and taking it back needs no permission", async ({
  page,
}) => {
  const userId = freshUserId();
  await page.context().grantPermissions(["notifications"], { origin: BASE });
  await ready(page, userId);
  expect((await state(page)).permission).toBe("granted");

  const settings = await openGeneral(page, userId);
  const toggle = settings.getByRole("switch", { name: "任务完成通知", exact: true });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  expect((await state(page)).notifications).toBeNull();
  // Nothing has been asked yet, so there is no "why not" line to read.
  await expect(settings.getByText(DENIED)).toHaveCount(0);
  await expect(settings.getByText(DISMISSED)).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect.poll(async () => (await state(page)).notifications).toBe("1");

  // On is where the next load starts.
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  const reopened = await openGeneral(page, userId);
  const again = reopened.getByRole("switch", { name: "任务完成通知", exact: true });
  await expect(again).toHaveAttribute("aria-checked", "true");

  // Off is the user's call alone — it asks the platform nothing, and the stored value follows.
  await again.click();
  await expect.poll(async () => (await state(page)).notifications).toBe("0");
  expect((await state(page)).permission).toBe("granted");
});

test("a denying platform: the reason is up before the ask, and the switch stays off", async ({
  page,
}) => {
  const userId = freshUserId();
  // A denial cannot be produced here (see this file's header), so the page is handed the API's
  // own answer: `permission` is "denied" and a request comes back "denied" without a prompt.
  await page.addInitScript(() => {
    class DeniedNotifications {
      static permission = "denied";
      static requestPermission() {
        return Promise.resolve("denied");
      }
    }
    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: DeniedNotifications,
    });
  });
  await ready(page, userId);
  expect((await state(page)).permission).toBe("denied");

  const settings = await openGeneral(page, userId);
  const toggle = settings.getByRole("switch", { name: "任务完成通知", exact: true });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  // The denial is a fact about the platform, readable without clicking: the row says so now.
  await expect(settings.getByText(DENIED)).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  // A refusal stores nothing: the preference the next load reads is still the untouched default.
  expect((await state(page)).notifications).toBeNull();
  await expect(settings.getByText(DENIED)).toBeVisible();
});

test("a prompt closed without an answer explains itself only after the ask and stores nothing", async ({
  page,
}) => {
  // No browser API produces "dismissed" on demand — closing a system prompt leaves "default",
  // and a headless browser never shows one. The page is handed the answer the API contract
  // allows (requestPermission resolving "default") and must do what the real dismissal says.
  await page.addInitScript(() => {
    class QuietPrompt {
      static permission = "default";
      static requestPermission() {
        return Promise.resolve("default");
      }
    }
    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: QuietPrompt,
    });
  });
  const userId = freshUserId();
  await ready(page, userId);
  expect((await state(page)).permission).toBe("default");

  const settings = await openGeneral(page, userId);
  const toggle = settings.getByRole("switch", { name: "任务完成通知", exact: true });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(settings.getByText(DISMISSED)).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(settings.getByText(DISMISSED)).toBeVisible();
  expect((await state(page)).notifications).toBeNull();

  // The sentence names the way back — asking again — and asking again lands in the same place.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(settings.getByText(DISMISSED)).toBeVisible();
  expect((await state(page)).notifications).toBeNull();
});

test("a platform without the Notification API says so and offers no switch to press", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: undefined,
    });
  });
  const userId = freshUserId();
  await ready(page, userId);
  expect((await state(page)).permission).toBe("unsupported");

  const settings = await openGeneral(page, userId);
  const toggle = settings.getByRole("switch", { name: "任务完成通知", exact: true });
  await expect(toggle).toBeDisabled();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(settings.getByText(UNSUPPORTED)).toBeVisible();
});
