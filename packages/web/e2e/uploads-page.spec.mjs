/**
 * The Upload limits page of Settings, end to end: the two numbers open on what the server stores,
 * one Save is the PUT that moves them, and the composer behind the dialog reads the new pair
 * without a reload.
 *
 * The page's own rules have node-only unit tests for the refusals it slots (`uploads-save-refusal`
 * / `readServerSettings`), and three specs already cover what it says when a read or a save is
 * refused. What none of them watch is the page being *used*: this package's vitest has no DOM, so
 * a form that showed its defaults instead of the stored pair, a field that stayed disabled after
 * the read landed, a Save that wrote one number of the two, or a composer that kept refusing files
 * at the old cap because `refresh()` was never called after the save would all have stayed green.
 *
 * Three tests hold what a reader acts on:
 * 1. the fields open on the stored pair (not on the compiled defaults) with the server's own
 *    bounds under them; a Save with nothing changed writes nothing and says so; a pair changed on
 *    the server while the page is open is picked up by leaving and coming back, which is the
 *    mount — the page never polls;
 * 2. a save reaches the composer without a reload: at the stored 1MB cap a 1.5MB file is turned
 *    away above the card, raising the cap through the dialog makes the same file land, `/api/me`
 *    carries the new pair, and the next load starts from it;
 * 3. a field the local shape check refuses never leaves the tab: empty and fractional values draw
 *    the pair's sentence once, mark both fields, and send no PUT — the corrected pair is what
 *    writes.
 *
 * The stored pair is a server-global setting, so this spec puts it back to the defaults the data
 * root starts with (attachment-limits.ts) after every test: the specs that run after it assert
 * those numbers.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const MB = 1024 * 1024;

/** The pair a fresh data root starts with (server attachment-limits.ts, DEFAULT_ATTACHMENT_*). */
const DEFAULT_MAX_MB = 100;
const DEFAULT_TOTAL_MB = 120;
/** The single-file cap's own range, drawn under both fields (MIN_/MAX_ATTACHMENT_MB). */
const BOUNDS = "取值 1–200 MB";

/** S.errors.byCode.invalid_attachment_limit, the sentence the pair's rejection draws. */
const PAIR_REFUSED = "上传限制无效：请填写允许范围内的整数 MB，且合计不低于单个上限。";
/** S.common.noChangesToSave. */
const NO_CHANGES = "当前没有需要保存的修改";
/** S.chat.attachmentTooLarge, for the composer's pre-flight refusal. */
const tooLarge = (name, limitMb) => `${name} 超过 ${limitMb}MB 上限，未添加。`;

/** Sign in as the seeded administrator (the section is admin-only) and give the Project a model. */
async function ready(page) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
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
}

/** The stored pair, straight from the server. */
async function storedLimits(page) {
  const body = await (await page.request.get(`${BASE}/api/admin/settings`)).json();
  const { attachmentMaxMb, attachmentTotalMb } = body.settings;
  return { maxMb: attachmentMaxMb, totalMb: attachmentTotalMb };
}

/** Writes the pair the way another admin a moment ago would have: one PUT, both numbers. */
async function setLimits(page, maxMb, totalMb) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, {
    data: { attachmentMaxMb: maxMb, attachmentTotalMb: totalMb },
  });
  expect(res.ok(), "put settings").toBeTruthy();
  return storedLimits(page);
}

/** The account menu, then 设置, then the page named — the way a person opens it. */
async function openSection(page, section) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: section, exact: true }).click();
  return settings;
}

/** The section element holding the two numbers, so the fields and their lines read together. */
function sectionOf(settings) {
  return settings.locator("section").filter({ hasText: "单条消息附件合计上限" });
}

/**
 * The toast stack by its own hook rather than by role: the dialog marks the rest of the page
 * aria-hidden, so a toast that is on screen still has to be counted from the DOM.
 */
function toasts(page) {
  return page.locator('section[aria-label="通知"] button');
}

/** Counts the PUTs this page sends to the settings route, without answering any of them. */
async function countPuts(page) {
  const sent = [];
  await page.route("**/api/admin/settings", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    sent.push(route.request().postData() ?? "");
    await route.fallback();
  });
  return sent;
}

/** The composer's attachment picker: any type, no `accept`. */
const picker = (page) => page.locator('input[type="file"]:not([accept])');
/** The staged-file chips, one remove button each. */
const chips = (page) => page.getByRole("button", { name: /^移除文件/ });

/** A stored pair is a server-global setting: leave the data root as the next spec expects it. */
test.afterEach(async ({ page }) => {
  await page.request
    .put(`${BASE}/api/admin/settings`, {
      data: { attachmentMaxMb: DEFAULT_MAX_MB, attachmentTotalMb: DEFAULT_TOTAL_MB },
    })
    .catch(() => {});
});

test("the two numbers open on what the server stores, and a Save that changes nothing writes nothing", async ({
  page,
}) => {
  await ready(page);
  // A pair that is not the compiled default, so "the fields show the stored pair" is a real claim.
  expect(await setLimits(page, 40, 60)).toEqual({ maxMb: 40, totalMb: 60 });

  await page.goto("/");
  const settings = await openSection(page, "上传限制");
  const section = sectionOf(settings);
  const maxField = section.getByLabel("单个附件上限（MB）");
  const totalField = section.getByLabel("单条消息附件合计上限（MB）");

  // Hydrated from the server, with the server's own bounds under them (not a copy in the tab).
  await expect(maxField).toBeEnabled();
  await expect(maxField).toHaveValue("40");
  await expect(totalField).toHaveValue("60");
  await expect(section.getByText(BOUNDS)).toHaveCount(2);

  // Save with nothing changed: no request at all, and the page says why nothing happened.
  const puts = await countPuts(page);
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: NO_CHANGES })).toHaveCount(1);
  expect(puts).toEqual([]);

  // Another admin moves the pair while this page is open: the fields do not follow on their own
  // (nothing polls), and leaving the page and coming back — the mount — is what adopts it.
  expect(await setLimits(page, 7, 9)).toEqual({ maxMb: 7, totalMb: 9 });
  await expect(maxField).toHaveValue("40");
  await settings.getByRole("button", { name: "通用", exact: true }).click();
  await settings.getByRole("button", { name: "上传限制", exact: true }).click();
  const again = sectionOf(settings);
  await expect(again.getByLabel("单个附件上限（MB）")).toHaveValue("7");
  await expect(again.getByLabel("单条消息附件合计上限（MB）")).toHaveValue("9");
  expect(puts).toEqual([]);
});

test("a save reaches the composer without a reload, and the next load starts from it", async ({
  page,
}) => {
  await ready(page);
  // The narrowest cap the server accepts, so a small file is enough to be over it.
  expect(await setLimits(page, 1, 3)).toEqual({ maxMb: 1, totalMb: 3 });

  await page.goto("/chat/new");
  await expect(page.locator("textarea")).toBeVisible();

  const file = { name: "whale.log", mimeType: "text/plain", buffer: Buffer.alloc(1.5 * MB) };
  await picker(page).setInputFiles(file);

  // The composer measures against the stored 1MB and turns the file away above the card.
  await expect(page.getByTestId("attachment-refusal")).toHaveText(tooLarge(file.name, 1));
  await expect(chips(page)).toHaveCount(0);

  // The admin raises both numbers through the dialog and saves.
  const settings = await openSection(page, "上传限制");
  const section = sectionOf(settings);
  await section.getByLabel("单个附件上限（MB）").fill("5");
  await section.getByLabel("单条消息附件合计上限（MB）").fill("10");
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "已保存" })).toHaveCount(1);
  await expect(section.getByLabel("单个附件上限（MB）")).toHaveValue("5");
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();

  // Same tab, same file: the composer now holds the saved 5MB — that is the `refresh()` after the
  // save, which nothing but this test watches.
  await picker(page).setInputFiles(file);
  await expect(chips(page)).toHaveCount(1);
  await expect(page.getByTestId("attachment-refusal")).toHaveCount(0);

  // And the pair is the server's, not the tab's: `/api/me` carries it.
  const me = await (await page.request.get(`${BASE}/api/me`)).json();
  expect(me.uploadLimits.attachmentMaxMb).toBe(5);
  expect(me.uploadLimits.attachmentTotalMb).toBe(10);
  expect(await storedLimits(page)).toEqual({ maxMb: 5, totalMb: 10 });

  // The next load starts from the stored pair instead of asking the admin again.
  await page.reload();
  await expect(page.locator("textarea")).toBeVisible();
  await picker(page).setInputFiles(file);
  await expect(chips(page)).toHaveCount(1);
  await expect(page.getByTestId("attachment-refusal")).toHaveCount(0);
});

test("an empty or fractional field is refused by the tab, and the corrected pair is what writes", async ({
  page,
}) => {
  await ready(page);
  expect(await setLimits(page, 40, 60)).toEqual({ maxMb: 40, totalMb: 60 });

  await page.goto("/");
  const settings = await openSection(page, "上传限制");
  const section = sectionOf(settings);
  const maxField = section.getByLabel("单个附件上限（MB）");
  const totalField = section.getByLabel("单条消息附件合计上限（MB）");
  await expect(maxField).toHaveValue("40");
  const puts = await countPuts(page);

  // Both emptied: the sentence is drawn once, on the first field at fault, and the second is only
  // marked — no request, nothing written.
  await maxField.fill("");
  await totalField.fill("");
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(section.getByRole("alert")).toHaveText(PAIR_REFUSED);
  await expect(section.getByRole("alert")).toHaveCount(1);
  await expect(maxField).toHaveAttribute("aria-invalid", "true");
  await expect(totalField).toHaveAttribute("aria-invalid", "true");
  expect(puts).toEqual([]);
  expect(await storedLimits(page)).toEqual({ maxMb: 40, totalMb: 60 });

  // A fractional number is not an integer the server would take, so the tab refuses it as well —
  // and only the field at fault is marked now that the other one holds a number again.
  await totalField.fill("60");
  await maxField.fill("2.5");
  await expect(section.getByRole("alert")).toHaveCount(0);
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(section.getByRole("alert")).toHaveText(PAIR_REFUSED);
  await expect(maxField).toHaveAttribute("aria-invalid", "true");
  await expect(totalField).not.toHaveAttribute("aria-invalid", "true");
  expect(puts).toEqual([]);

  // Corrected: the save goes out once, lands, and the sentence goes with it.
  await maxField.fill("6");
  await expect(section.getByRole("alert")).toHaveCount(0);
  await settings.getByRole("button", { name: "保存", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "已保存" })).toHaveCount(1);
  expect(puts).toHaveLength(1);
  expect(JSON.parse(puts[0])).toEqual({ attachmentMaxMb: 6, attachmentTotalMb: 60 });
  expect(await storedLimits(page)).toEqual({ maxMb: 6, totalMb: 60 });
});
