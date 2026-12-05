/**
 * The Credits page of Settings, end to end: the fonts the app bundles and the licence each ships
 * under, with the full text one click away.
 *
 * The page exists for a legal promise — MiSans's licence asks the app to credit the face wherever
 * it runs — so what it draws has to be every bundled face, under the right licence, for every
 * account (this one is no admin). The unit test renders the page to static markup and can pin the
 * list; what it cannot see is the reader's half: the disclosure is a real button with
 * `aria-expanded` / `aria-controls`, the panel stays in the DOM while folded, it opens on a
 * click, and a licence that runs to pages scrolls inside its capped height instead of pushing
 * the next font off the screen. Those are decisions made by layout and event wiring, which this
 * package's DOM-less vitest never runs.
 *
 * The families and their order are asserted literally: the list comes from the UI package's font
 * metadata, and a face added or dropped there should make this spec fail so the credit is looked
 * at, not silently continue to pass.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The bundled faces, in the order the page draws them (see `@adelie/ui/fonts-credits`). */
const FAMILIES = [
  "Mona Sans",
  "JetBrains Mono",
  "MiSans",
  "IBM Plex Sans",
  "IBM Plex Sans Condensed",
  "Noto Sans SC",
];

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId() {
  return `credit_${Date.now().toString(36)}`;
}

/**
 * Sign in as a fresh account (no admin, because every account may read this page), give its
 * Project a model so the onboarding overlay does not cover the shell, and land on the chat page
 * the account row lives on. The Project is renamed so the account row and the switcher never
 * print the same text.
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

  await page.goto(`${BASE}/chat`);
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
}

/** The account menu, then 设置, then 版权信息 — the way a person opens this page. */
async function openCredits(page, accountName) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "版权信息", exact: true }).click();
  return settings;
}

/**
 * The six font rows. `has` is re-rooted inside each candidate, so the locator it is given is
 * page-level; filtering on the licence panel also keeps the rail's own list out.
 */
function fontRows(settings, page) {
  return settings.locator("li").filter({ has: page.locator("pre") });
}

/** One font row, by the family it draws. Exact, so "IBM Plex Sans" never picks the Condensed row. */
function fontRow(settings, page, family) {
  return fontRows(settings, page).filter({ has: page.locator(`p:text-is("${family}")`) });
}

/** A font's field: the `dd` right after the `dt` that titles it — 「用于」/「许可」/「来源」/「打包来源」. */
function field(row, label) {
  return row.locator(`dt:text-is("${label}") + dd`);
}

test("lists every bundled face under its licence, for a non-admin", async ({ page }) => {
  const userId = freshUserId();
  await ready(page, userId);
  const settings = await openCredits(page, userId);

  const rows = fontRows(settings, page);
  await expect(rows).toHaveCount(FAMILIES.length);
  // The row's own family line is the first paragraph; read them in DOM order so a reordered or
  // dropped face fails here.
  expect(
    await rows.evaluateAll((els) => els.map((el) => el.querySelector("p")?.textContent)),
  ).toEqual(FAMILIES);

  // Every row names a licence, and the one face with no default theme says so rather than
  // leaving the line blank.
  for (const family of FAMILIES) {
    const row = fontRow(settings, page, family);
    await expect(row.getByText("许可", { exact: true })).toBeVisible();
    await expect(field(row, "许可")).toContainText(
      family === "MiSans" ? "MiSans Font" : "SIL Open Font License",
    );
  }
  const condensed = fontRow(settings, page, "IBM Plex Sans Condensed");
  await expect(field(condensed, "用于")).toHaveText("没有主题默认使用");
  // A face a theme does set names those themes.
  const misans = fontRow(settings, page, "MiSans");
  await expect(field(misans, "用于")).not.toHaveText("没有主题默认使用");

  // The type's own project is the link; where the file was packaged from is the line under it,
  // and is only drawn when the two differ (MiSans arrives from the vendor's own download).
  const mona = fontRow(settings, page, "Mona Sans");
  await expect(field(mona, "来源").locator("a")).toHaveAttribute(
    "href",
    "https://github.com/github/mona-sans",
  );
  await expect(field(mona, "打包来源")).toContainText("@fontsource-variable/mona-sans");
  await expect(misans.getByText("打包来源", { exact: true })).toHaveCount(0);
});

test("each licence text is a disclosure: folded at first, opens in place, closes again", async ({
  page,
}) => {
  const userId = freshUserId();
  await ready(page, userId);
  const settings = await openCredits(page, userId);

  const buttons = settings.getByRole("button", { name: "许可全文", exact: true });
  await expect(buttons).toHaveCount(FAMILIES.length);
  // Folded means the panel is in the DOM but not shown — a disclosure, not a fetch or a mount.
  const panels = settings.locator("pre");
  await expect(panels).toHaveCount(FAMILIES.length);
  for (let i = 0; i < FAMILIES.length; i++) await expect(panels.nth(i)).toBeHidden();

  const misans = fontRow(settings, page, "MiSans");
  const button = misans.getByRole("button", { name: "许可全文", exact: true });
  const panel = misans.locator("pre");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  const panelId = await panel.getAttribute("id");
  expect(panelId).toBeTruthy();
  await expect(button).toHaveAttribute("aria-controls", panelId);

  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("MiSans Font Intellectual Property License Agreement");

  // A licence runs to pages; the panel caps its height and scrolls instead of pushing the next
  // font off the screen (the `max-h-64` in the source). Measured, not assumed from the class.
  const box = await panel.evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(box.height).toBeLessThanOrEqual(256);
  expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);

  // The other five stay closed while one is open.
  for (let i = 0; i < FAMILIES.length; i++) {
    const other = settings.locator("pre").nth(i);
    if ((await other.getAttribute("id")) !== panelId) await expect(other).toBeHidden();
  }

  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
});

test("credits the theme library and its licence, with the project link", async ({ page }) => {
  const userId = freshUserId();
  await ready(page, userId);
  const settings = await openCredits(page, userId);

  // The library's own credit is static words: the page that must stay readable offline cannot
  // depend on the directory being reachable.
  await expect(settings.getByText("主题", { exact: true })).toBeVisible();
  await expect(settings.getByText(/七套都是 Apache-2\.0/)).toContainText("lmliheng");
  await expect(settings.getByText(/赛博朋克/)).toBeVisible();
  const link = settings.getByRole("link", { name: "https://github.com/lmliheng/adelie-themes" });
  await expect(link).toHaveAttribute("href", "https://github.com/lmliheng/adelie-themes");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noreferrer");
});
