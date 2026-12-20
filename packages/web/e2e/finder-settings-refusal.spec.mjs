/**
 * Regression: "Open System Settings" in the Workspace finder's refused-folder box, when the
 * desktop shell refuses to open the pane, says why inside that box — beside the buttons that
 * stay on screen — instead of in a toast that expires over an unchanged box.
 *
 * The refused box is staged the same way `finder-access-refusal.spec.mjs` stages it: the
 * directory listing answers `platform: "darwin"`, the browsed folder answers 403
 * `dir_permission_denied`, the page runs with an Electron user agent, and the access request
 * is answered `{ granted: false, packaged: true }` so the box offers System Settings.
 *
 * The box keeps the sentence past the six seconds a toast lives; the next attempt clears it,
 * and an accepting shell clears it without another one.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

test.use({
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Electron/33.0.0",
});

const SETTINGS_REFUSED = "没能打开系统设置，仍需要手动放行这个文件夹：服务器内部错误，请稍后重试。";

/** Sign in as the seeded administrator and give the Project a model (no onboarding card). */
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
  return projectId;
}

test("a refused Open System Settings keeps its reason in the refused-folder box, past the toast", async ({
  page,
}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-finder-settings-"));
  fs.mkdirSync(path.join(dir, "inside"));
  await ready(page);
  /** The app's own console errors, besides the browser logging the staged 403 / 500 answers. */
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error" || msg.text().includes("Failed to load resource")) return;
    consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));

  // The staged desktop app: the folder answers 403, every listing reports a Mac, and asking
  // for it answers "asked, still refused" so the box offers System Settings.
  await page.route(/\/api\/projects\/[^/]+\/dirs(\?.*)?$/, async (route) => {
    const req = route.request();
    if (req.method() !== "GET") return route.continue();
    const requested = new URL(req.url()).searchParams.get("path") ?? "";
    if (requested === dir) {
      return route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "dir_permission_denied",
            message: `The server is not allowed to read this directory: ${dir}.`,
          },
        }),
      });
    }
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, platform: "darwin" } });
  });
  await page.route(/\/api\/projects\/[^/]+\/dirs\/access$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ granted: false, packaged: true }),
    }),
  );
  let accepted = false;
  let settingsHits = 0;
  await page.route(/\/api\/desktop\/privacy-settings$/, (route) => {
    settingsHits += 1;
    if (accepted) return route.fulfill({ status: 204 });
    return route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "internal", message: "RAW ENGLISH SERVER MESSAGE" },
      }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "新建工作区" }).click();
  const finder = page.getByRole("dialog", { name: "Workspace" });
  await expect(finder).toBeVisible();
  await expect(finder.getByRole("listbox")).toBeVisible();
  await finder.getByRole("listbox").focus();
  await finder.getByRole("button", { name: "编辑路径" }).click();
  await page.keyboard.type(dir);
  await page.keyboard.press("Enter");

  const notices = page.getByRole("region", { name: "通知" });
  await finder.getByRole("button", { name: "允许访问" }).click();
  const openSettings = finder.getByRole("button", { name: "打开系统设置" });
  await expect(openSettings).toBeVisible();
  await openSettings.click();
  await expect.poll(() => settingsHits).toBe(1);

  // The reason lands in the box (not in a notification), says the server's code in the app's
  // words and not its raw English message, and stays past the six seconds a toast lives.
  const refusal = finder.getByTestId("finder-box-refusal");
  await expect(refusal).toHaveText(SETTINGS_REFUSED);
  await expect(refusal).not.toContainText("RAW ENGLISH SERVER MESSAGE");
  await expect(notices.getByRole("button")).toHaveCount(0);
  await page.waitForTimeout(7_000);
  await expect(refusal).toHaveText(SETTINGS_REFUSED);
  await expect(openSettings).toBeVisible();

  // The next attempt clears the old sentence and, accepted this time, leaves none behind.
  accepted = true;
  await openSettings.click();
  await expect.poll(() => settingsHits).toBe(2);
  await expect(finder.getByTestId("finder-box-refusal")).toHaveCount(0);
  await expect(openSettings).toBeVisible();
  expect(consoleErrors, "app console errors").toEqual([]);
  expect(pageErrors, "page errors").toEqual([]);
});
