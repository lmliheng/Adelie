/**
 * The About page of Settings, end to end: it must name the build that is actually answering.
 *
 * The page exists because the version number alone cannot tell a release from a source build
 * made between two releases — both read 0.9.3 — so what it draws has to be the server's own
 * report, not a shortened one. That is exactly what a unit test cannot see: `about-facts.ts`
 * pins the spelling, this pins that the spelling reaches the screen, from `GET /api/version`,
 * for a reader who is not an admin.
 *
 * The server this spec runs against is a source build, so the facts are asserted against the
 * report itself: the describe line in 构建 (which carries the commit position), 渠道 reading
 * 源码构建, and the short commit under 提交. A fresh data root has no pushed build, so the
 * 已推送的构建 row must not be there at all.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId() {
  return `about_${Date.now().toString(36)}`;
}

/**
 * Sign in as a fresh account, give its Project a model (the onboarding overlay covers the
 * shell without one), and land on the chat shell the account row lives in.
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
  // The auto-provisioned Project is named after the account, so the switcher would print the
  // same text as the account row and the two could not be told apart.
  const renamed = await page.request.patch(`${BASE}/api/projects/${projectId}`, {
    data: { name: "Probe Project" },
  });
  expect(renamed.ok(), "rename project").toBeTruthy();

  await page.goto(`${BASE}/chat`);
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
}

/** The account menu, then 设置, then 应用信息 — the way a person opens this page. */
async function openAbout(page, accountName) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "应用信息", exact: true }).click();
  return settings;
}

/**
 * One row, found by the exact title it draws. `has` is re-rooted inside each candidate, so the
 * locator it is given is page-level: a dialog-level one would match nothing under a row.
 */
function row(page, settings, label) {
  return settings
    .locator(".ui-field")
    .filter({ has: page.getByText(label, { exact: true }) });
}

test("names the running build: version, describe line, channel and commit", async ({ page }) => {
  const userId = freshUserId();
  await ready(page, userId);
  const report = await (await page.request.get(`${BASE}/api/version`)).json();

  const settings = await openAbout(page, userId);

  // The version number, `v`-prefixed, on its own row.
  await expect(row(page, settings, "版本")).toContainText(`v${report.version}`);
  // The describe line, whole: the field that separates two builds at one version. A source
  // build's line is longer than `v<version>`, so this also fails if the page shortened it.
  await expect(row(page, settings, "构建")).toContainText(report.describe);
  if (report.channel === "source") {
    expect(report.describe).not.toBe(`v${report.version}`);
  }
  // The channel in the reader's words.
  await expect(row(page, settings, "渠道")).toContainText(
    report.channel === "release" ? "发布版" : "源码构建",
  );
  // The short commit, which is what a person quotes when reporting a build.
  await expect(row(page, settings, "提交")).toContainText(report.commit.slice(0, 7));
  // The runtime the process is on.
  await expect(row(page, settings, "运行时")).toContainText(`node ${report.runtime.node}`);
  // Nothing was pushed to this fresh root, so its row is absent.
  await expect(row(page, settings, "已推送的构建")).toHaveCount(0);
});
