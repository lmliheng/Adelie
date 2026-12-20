/**
 * Regression: "Allow access" in the Workspace finder, when the request itself is refused, says
 * why inside the refused-folder box — the button that asked is still there — instead of in a
 * toast that expires over an unchanged box.
 *
 * The refused box is the desktop app's on macOS, asking its own server for a folder macOS
 * blocked. This Linux server cannot produce that geometry on its own, so the test stages it:
 * the finder's own directory listing answers with `platform: "darwin"` and the browsed folder
 * answers 403 `dir_permission_denied`, the page is driven with an Electron user agent (the
 * shell's renderer), and the access request is answered 500 `internal` — a refusal that is
 * neither of the two codes that turn the box into the browser-tab explanation.
 *
 * The box keeps the sentence past the six seconds a toast lives; the next attempt clears it,
 * and a granted answer lands on the folder the box was about.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

// The page is the desktop shell's renderer, so the finder offers "Allow access" on macOS.
test.use({
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Electron/33.0.0",
});

const ACCESS_REFUSED = "没能向系统申请访问这个文件夹，它仍然读不了：服务器内部错误，请稍后重试。";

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

test("a refused Allow access keeps its reason in the refused-folder box, past the toast", async ({
  page,
}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-finder-access-"));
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

  // What the staged desktop app says: the refused folder answers 403, every other listing
  // reports a Mac (the box reads the platform from the home listing), and the access request
  // is refused with the server's own internal error code.
  let granted = false;
  await page.route(/\/api\/projects\/[^/]+\/dirs(\?.*)?$/, async (route) => {
    const req = route.request();
    if (req.method() !== "GET") return route.continue();
    const requested = new URL(req.url()).searchParams.get("path") ?? "";
    if (requested === dir && !granted) {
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
  let accessAskHits = 0;
  await page.route(/\/api\/projects\/[^/]+\/dirs\/access$/, async (route) => {
    accessAskHits += 1;
    if (granted) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ granted: true, packaged: true }),
      });
    }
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
  // The folder mark opens the path field with the caret in it; type the folder and go there.
  await finder.getByRole("button", { name: "编辑路径" }).click();
  await page.keyboard.type(dir);
  await page.keyboard.press("Enter");

  // The refused-folder box stands with the button that asks the shell.
  const notices = page.getByRole("region", { name: "通知" });
  const allow = finder.getByRole("button", { name: "允许访问" });
  await expect(allow).toBeVisible();
  await allow.click();
  await expect.poll(() => accessAskHits).toBe(1);

  // The reason lands in that box (not in a notification), says the server's code in the app's
  // words and not its raw English message, and stays past the six seconds a toast lives.
  const refusal = finder.getByTestId("finder-access-refusal");
  await expect(refusal).toHaveText(ACCESS_REFUSED);
  await expect(refusal).not.toContainText("RAW ENGLISH SERVER MESSAGE");
  await expect(notices.getByRole("button")).toHaveCount(0);
  await page.waitForTimeout(7_000);
  await expect(refusal).toHaveText(ACCESS_REFUSED);
  await expect(allow).toBeVisible();

  // Pressing the same button again clears the old sentence before this attempt answers; this
  // time the app is granted, the folder is listed, and nothing of the refusal is left.
  granted = true;
  await allow.click();
  await expect.poll(() => accessAskHits).toBe(2);
  await expect(finder.getByRole("option", { name: "inside" })).toBeVisible();
  await expect(finder.getByTestId("finder-access-refusal")).toHaveCount(0);
  expect(consoleErrors, "app console errors").toEqual([]);
  expect(pageErrors, "page errors").toEqual([]);
});
