/**
 * The Profile page of Settings, end to end: the nickname's Save, the avatar that applies the
 * moment it is picked, and what a refused write leaves on screen.
 *
 * The page exists in every session — the desktop shell's own window included, which for some
 * installs is the only session there is — and it is the one place an account says who it is.
 * `profileControls` (the rule behind both rows' buttons) is pinned by a node-only unit test
 * (`test/profile-form.test.ts`), and that test's own header names the half it cannot reach: the
 * picked image applying without a Save is a React effect of the pick handler, in a package whose
 * vitest has no DOM. So the render side of the whole page had no browser coverage at all: a row
 * whose Save never enabled, a preview that only moved after a reload, an avatar write that
 * pushed the typed nickname along with it, or a refusal that vanished and left the field
 * snapping back to the stored value would all have stayed green.
 *
 * Three tests hold the three behaviours a reader acts on:
 * 1. the nickname: Save dead until the box would store something else (whitespace is not an
 *    edit), the stored value trimmed, cleared to null — which every surface draws as the user
 *    id — and put back by Restore default;
 * 2. the avatar: choosing a file sends the write itself (no Save to press), the stored data URL
 *    is what the page and the sidebar draw and what a reload starts from, and Restore default
 *    puts the mark back;
 * 3. a refusal: the reason appears under the two rows in the app's own words, the stored value
 *    stays what the screen shows, the typed text survives, and the same button retries.
 *
 * The user is unique to the run, so a rerun on one data root starts with nothing set; the
 * Project is given a model because without one the onboarding overlay covers the shell.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/**
 * The smallest image a browser can decode and re-encode: 1×1 PNG. The page centre-crops and
 * redraws it at 128×128 and stores the canvas's PNG data URL, which is what every assertion
 * below looks at.
 */
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId() {
  return `profile_${Date.now().toString(36)}`;
}

/** The dialog's profile rows, looked up the way a reader reads them. */
const nickname = (settings) => settings.getByLabel("昵称", { exact: true });
const saveNickname = (settings) => settings.getByRole("button", { name: "保存", exact: true });
const restoreNickname = (settings) =>
  settings.getByRole("button", { name: "恢复默认：昵称", exact: true });
const restoreAvatar = (settings) =>
  settings.getByRole("button", { name: "恢复默认：头像", exact: true });
/** The stored avatar as the page draws it: the mark is an SVG, so this only matches a store. */
const preview = (settings) => settings.locator('img[src^="data:image/"]');
/** The sidebar's account row; text locators still read it while the dialog marks the page aria-hidden. */
const sidebarName = (page, text) => page.locator("aside").getByText(text, { exact: true });
const sidebarAvatar = (page) => page.locator('aside img[src^="data:image/"]');

/**
 * Sign in as a fresh account, give its Project a model, and open Settings on its Profile page.
 * The dialog opens on the first page the viewer may open, and that is always 个人资料.
 */
async function openProfile(page, userId) {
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
  // The auto-provisioned Project is named after the account, so the switcher would print the
  // same text as the account row and the two could not be told apart. A name of its own keeps
  // the sidebar's account-name assertions pointing at exactly one row.
  const renamed = await page.request.patch(`${BASE}/api/projects/${projectId}`, {
    data: { name: "Probe Project" },
  });
  expect(renamed.ok(), "rename project").toBeTruthy();

  await page.goto(`${BASE}/chat`);
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  return openSettings(page, userId);
}

/** The account menu, then 设置, then 个人资料 — the way a person opens this page. */
async function openSettings(page, accountName) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "个人资料", exact: true }).click();
  return settings;
}

/** What the server stores for this account's profile, read back as the app would see it. */
async function storedUser(page) {
  return (await (await page.request.get(`${BASE}/api/me`)).json()).user;
}

test("the nickname saves what the box stores, clears to the user id, and restores", async ({
  page,
}) => {
  const userId = freshUserId();
  const settings = await openProfile(page, userId);
  const field = nickname(settings);

  // Nothing set yet: the field shows what is stored (nothing), and both buttons are dead —
  // Save because the box would store what is already there, Restore because there is no value.
  await expect(field).toHaveValue("");
  await expect(field).toHaveAttribute("maxlength", "32");
  await expect(field).toHaveAttribute("placeholder", "留空则显示用户名");
  await expect(saveNickname(settings)).toBeDisabled();
  await expect(restoreNickname(settings)).toBeDisabled();

  // Whitespace either side is not an edit — the server trims too — and Save stores the trimmed
  // text, not the box verbatim.
  await field.fill("  Probe Nick  ");
  await expect(saveNickname(settings)).toBeEnabled();
  await saveNickname(settings).click();
  await expect(field).toHaveValue("Probe Nick");
  await expect(restoreNickname(settings)).toBeEnabled();
  expect((await storedUser(page)).displayName).toBe("Probe Nick");
  // The sidebar's account row reads the same state, without a reload.
  await expect(sidebarName(page, "Probe Nick")).toHaveCount(1);

  // An emptied box stores null — the route's "clear it" — and every surface falls back to the id.
  await field.fill("");
  await expect(saveNickname(settings)).toBeEnabled();
  await saveNickname(settings).click();
  await expect(field).toHaveValue("");
  await expect(restoreNickname(settings)).toBeDisabled();
  expect((await storedUser(page)).displayName).toBeUndefined();
  await expect(sidebarName(page, userId)).toHaveCount(1);

  // Restore default is a write like Save: it only acts when a value is stored.
  await field.fill("Probe Nick");
  await saveNickname(settings).click();
  await expect(restoreNickname(settings)).toBeEnabled();
  await restoreNickname(settings).click();
  await expect(field).toHaveValue("");
  await expect(restoreNickname(settings)).toBeDisabled();
  expect((await storedUser(page)).displayName).toBeUndefined();
  await expect(sidebarName(page, userId)).toHaveCount(1);

  // A box of spaces is not a name to store while nothing is stored, so Save stays dead.
  await field.fill("   ");
  await expect(saveNickname(settings)).toBeDisabled();
});

test("a picked image is stored at once, survives a reload, and Restore default undoes it", async ({
  page,
}) => {
  const userId = freshUserId();
  const settings = await openProfile(page, userId);

  // The default is the app's mark (an SVG), and with nothing stored Restore has nothing to do.
  await expect(preview(settings)).toHaveCount(0);
  await expect(restoreAvatar(settings)).toBeDisabled();

  const writes = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/api/me/profile")) {
      writes.push(request.postDataJSON());
    }
  });

  // Choosing the file is the whole gesture: no Save follows it.
  await settings
    .locator('input[type="file"]')
    .setInputFiles({ name: "probe.png", mimeType: "image/png", buffer: PNG_1PX });

  await expect(preview(settings)).toHaveCount(1);
  await expect(preview(settings)).toHaveAttribute("src", /^data:image\//);
  await expect(restoreAvatar(settings)).toBeEnabled();
  // The patch carried the avatar alone — a picked picture must not push a typed nickname along.
  expect(writes).toHaveLength(1);
  expect(Object.keys(writes[0])).toEqual(["avatar"]);
  // The sidebar draws the same stored image, and the server holds it, so a reload starts there.
  await expect(sidebarAvatar(page)).toHaveCount(1);
  expect((await storedUser(page)).avatar).toMatch(/^data:image\//);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  const reopened = await openSettings(page, userId);
  await expect(preview(reopened)).toHaveCount(1);

  // Restore default writes null: the mark comes back everywhere and the button goes dead again.
  await restoreAvatar(reopened).click();
  await expect(preview(reopened)).toHaveCount(0);
  await expect(restoreAvatar(reopened)).toBeDisabled();
  await expect(sidebarAvatar(page)).toHaveCount(0);
  expect((await storedUser(page)).avatar).toBeUndefined();
});

test("a refused save keeps the typed text and the stored value, and says why in the app's words", async ({
  page,
}) => {
  const userId = freshUserId();
  const settings = await openProfile(page, userId);

  /** Every profile write is recorded; while `refuse` is set it is answered instead of stored. */
  const state = { refuse: true, seen: [] };
  await page.route("**/api/me/profile", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    state.seen.push(route.request().postDataJSON());
    if (!state.refuse) return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "internal", message: "the profile could not be written" },
      }),
    });
  });

  const field = nickname(settings);
  await field.fill("Refused Name");
  await saveNickname(settings).click();

  // The server's code, in the interface's own words — not the English line the route sent.
  await expect(settings.getByText("服务器内部错误，请稍后重试。")).toBeVisible();
  // Nothing was applied optimistically: the box keeps what was typed, every surface still shows
  // the stored value, and the same button can retry.
  await expect(field).toHaveValue("Refused Name");
  await expect(saveNickname(settings)).toBeEnabled();
  await expect(restoreNickname(settings)).toBeDisabled();
  await expect(sidebarName(page, userId)).toHaveCount(1);
  expect((await storedUser(page)).displayName).toBeUndefined();

  // The retry is the same button; this time the write lands and the reason goes with it.
  state.refuse = false;
  await saveNickname(settings).click();
  await expect(field).toHaveValue("Refused Name");
  await expect(sidebarName(page, "Refused Name")).toHaveCount(1);
  await expect(settings.getByText("服务器内部错误，请稍后重试。")).toHaveCount(0);
  expect((await storedUser(page)).displayName).toBe("Refused Name");
  expect(state.seen).toEqual([{ displayName: "Refused Name" }, { displayName: "Refused Name" }]);
});
