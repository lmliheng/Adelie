/**
 * The Appearance page of Settings, end to end: what its two halves actually do.
 *
 * The page is unusual among the settings pages in that nothing here is saved to the server: every
 * row writes a browser preference and applies it to <html> on the spot, and the next load starts
 * from what was stored — through the pre-paint script in index.html before React is even up. The
 * unit tests reach the rules (`theme-prefs.ts`, `dock-launcher-state.ts`) but not the page: this
 * package's vitest has no DOM, so a segment that never reached the provider, an effect that never
 * wrote its attribute, a boot script that stopped agreeing with the provider, or a switch that
 * wrote one store while the far-away surface read another would all have stayed green.
 *
 * Two tests hold what a reader acts on:
 * 1. the picker's cards and the light/dark and text-size segments land on the document, survive a
 *    reload, and an explicit "light" still wins over a system that says dark (which is what tells
 *    an explicit choice apart from following the system);
 * 2. the launcher switch and the floating ball beside the conversation are one preference seen
 *    from two places: the switch takes the ball away without a reload, the ball's own "hide"
 *    entry leaves the switch off, and both survive a reload.
 *
 * The accounts are unique to the run, so a rerun on one data root starts with nothing stored, and
 * each Project is given a model because the onboarding overlay covers the shell without one.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId() {
  return `look_${Date.now().toString(36)}`;
}

/**
 * Sign in as a fresh account, give its Project a model, open one conversation and land on it —
 * the page the launcher floats over (the chat page's landing state has no conversation body, so
 * the ball only exists once a Session does). The Project is renamed so the account row and the
 * Project switcher never print the same text (the settings dialog is opened through that row).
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
  const renamed = await page.request.patch(`${BASE}/api/projects/${projectId}`, {
    data: { name: "Probe Project" },
  });
  expect(renamed.ok(), "rename project").toBeTruthy();
  const sess = await (
    await page.request.post(`${BASE}/api/projects/${projectId}/agents/default_agent/sessions`, {
      data: { provider: "custom", modelId: "claude-4-8" },
    })
  ).json();
  const sessionId = sess.session.sessionId;
  await page.goto(`${BASE}/chat/${sessionId}`);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  return sessionId;
}

/** The conversation is up again after a reload: its composer is what says so. */
async function chatPage(page) {
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
}

/** The account menu, then 设置, then 外观 — the way a person opens this page. */
async function openAppearance(page, accountName) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "外观", exact: true }).click();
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

/** The shipped themes' cards. */
function builtinThemes(settings) {
  return settings.getByRole("radiogroup", { name: "内置主题" });
}

/** What the page currently paints on <html>, plus the stored preferences the choices look for. */
async function documentState(page) {
  return page.evaluate(() => ({
    dark: document.documentElement.classList.contains("dark"),
    theme: document.documentElement.dataset.theme ?? null,
    fontSize: document.documentElement.style.fontSize,
    storedMode: localStorage.getItem("penguin.theme"),
    storedTheme: localStorage.getItem("penguin.themeId"),
    storedTextSize: localStorage.getItem("penguin.textSize"),
  }));
}

test("the appearance page's choices land on the document and a reload starts from them", async ({
  page,
}) => {
  const userId = freshUserId();
  await ready(page, userId);

  // The system says dark, so "system" (the untouched default) paints dark. Every explicit choice
  // below is then distinguishable from the system's answer.
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  expect(await documentState(page)).toMatchObject({ dark: true, theme: null, fontSize: "16px" });

  const settings = await openAppearance(page, userId);

  // The three shipped themes are cards, and the default theme is the absence of the attribute.
  const cards = builtinThemes(settings);
  await expect(cards.getByRole("radio")).toHaveCount(3);
  await expect(cards.getByRole("radio", { name: "通用" })).toHaveAttribute("aria-checked", "true");

  // Light is explicit: it wins over the system's dark, and the next load starts from it.
  await segment(settings, "明暗", "浅色").click();
  await expect.poll(() => documentState(page)).toMatchObject({ dark: false, storedMode: "light" });
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  expect(await documentState(page)).toMatchObject({ dark: false, storedMode: "light" });

  // A card names the theme the page paints, and the choice survives a reload (the pre-paint
  // script reads the same stored value the provider wrote).
  const reopened = await openAppearance(page, userId);
  await builtinThemes(reopened).getByRole("radio", { name: "白领" }).click();
  await expect
    .poll(() => documentState(page))
    .toMatchObject({ theme: "modern", storedTheme: "modern" });
  await expect(builtinThemes(reopened).getByRole("radio", { name: "白领" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(builtinThemes(reopened).getByRole("radio", { name: "通用" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  expect(await documentState(page)).toMatchObject({ theme: "modern", storedTheme: "modern" });

  // Back to the default theme drops the attribute rather than writing its id — the theme's own
  // selectors match a bare <html>, so "github" as an attribute would paint nothing.
  const again = await openAppearance(page, userId);
  await builtinThemes(again).getByRole("radio", { name: "通用" }).click();
  await expect.poll(() => documentState(page)).toMatchObject({ theme: null });

  // Text size is the root font size every rem-based token scales with; 大 is 18px.
  await segment(again, "字号", "大").click();
  await expect
    .poll(() => documentState(page))
    .toMatchObject({ fontSize: "18px", storedTextSize: "l" });
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  expect(await documentState(page)).toMatchObject({ fontSize: "18px", storedTextSize: "l" });
});

test("the launcher switch and the ball beside the conversation are one preference", async ({
  page,
}) => {
  const userId = freshUserId();
  await ready(page, userId);

  // Nothing is up but the conversation, so the ball stands in for the right dock.
  const ball = page.getByTestId("dock-launcher");
  await expect(ball).toBeVisible();

  const settings = await openAppearance(page, userId);
  const toggle = settings.getByRole("switch", { name: "快捷方式悬浮球", exact: true });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  // A browser draws none of the shell's own rows: the tray icon, the sign-in entry and the pet
  // belong to the desktop window (isDesktopShellWindow), and this is not it.
  await expect(settings.getByRole("switch", { name: "托盘图标", exact: true })).toHaveCount(0);
  await expect(settings.getByRole("switch", { name: "开机自启动", exact: true })).toHaveCount(0);
  await expect(settings.getByRole("switch", { name: "桌面宠物", exact: true })).toHaveCount(0);

  // The switch takes the ball away on the spot: the two render from one store, and neither may
  // wait for a reload to hear about it.
  await toggle.click();
  await expect(ball).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("penguin.dock.launcherHidden"))).toBe("1");

  // …and put away is where the next load starts.
  await page.reload();
  await chatPage(page);
  await expect(ball).toHaveCount(0);
  const hiddenOnReload = await openAppearance(page, userId);
  await expect(
    hiddenOnReload.getByRole("switch", { name: "快捷方式悬浮球", exact: true }),
  ).toHaveAttribute("aria-checked", "false");

  // The same switch brings it back, in the session it was turned off from.
  await hiddenOnReload.getByRole("switch", { name: "快捷方式悬浮球", exact: true }).click();
  await expect(ball).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "设置" })).toHaveCount(0);
  await expect(ball).toBeVisible();

  // The ball's own last entry does the same thing from the other side, and says where to come back.
  await page.getByTestId("dock-launcher-ball").click();
  const hideEntry = page.getByTestId("dock-launcher-hide");
  await expect(hideEntry).toBeVisible();
  await hideEntry.click();
  await expect(ball).toHaveCount(0);
  await expect(page.getByText("悬浮球已隐藏，可在 设置 › 外观 中重新开启")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("penguin.dock.launcherHidden"))).toBe("1");

  // The switch reads the far-away entry's write without a reload — the other direction of the
  // same coupling — and the page it happened on is still behind the dialog.
  const afterHide = await openAppearance(page, userId);
  await expect(
    afterHide.getByRole("switch", { name: "快捷方式悬浮球", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await page.reload();
  await chatPage(page);
  await expect(ball).toHaveCount(0);
});
