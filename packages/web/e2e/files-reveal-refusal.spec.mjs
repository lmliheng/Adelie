/**
 * Regression: "Show in folder" in the Files panel's file header, when the machine's file manager
 * cannot be opened, keeps its reason above the preview instead of leaving only a notification
 * that dismisses itself after six seconds.
 *
 * The action is offered in the desktop shell's own window only (desktopMode && sessionVia
 * "desktop"), so GET /api/me is answered with those two fields patched in. The reveal request
 * itself is stubbed: the real server here is not a desktop-mode server, and the point of the case
 * is the panel's answer to a refusal. The preview, the header and its button stay exactly where
 * the press found them, which is why the sentence has to stay on the panel (see
 * src/features/chat/reveal-in-folder-refusal.ts); pressing the button again is the retry.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** A Project with the mock as its model, and one Session on a Workspace holding two files. */
async function setUp(page, user) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "e2e-reveal-")), "files");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "alpha.txt"), "alpha body\n");
  fs.writeFileSync(path.join(dir, "beta.txt"), "beta body\n");
  await provisionAndLogin(page.request, user, P);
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
  const res = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/default_agent/sessions`,
    { data: { workspace: dir } },
  );
  expect(res.ok(), "create session").toBeTruthy();
  return (await res.json()).session.sessionId;
}

/** Makes the browser think it is the desktop shell's own window (GET /api/me is patched). */
async function asDesktopShell(page) {
  await page.route("**/api/me", async (route) => {
    if (new URL(route.request().url()).pathname !== "/api/me") return route.fallback();
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, desktopMode: true, sessionVia: "desktop" } });
  });
}

/** The Files panel on the session's page, with the tree loaded. */
async function openFiles(page, sessionId) {
  await page.goto(`${BASE}/chat/${sessionId}`);
  await page.getByPlaceholder(/输入消息/).waitFor();
  await page.getByTestId("dock-toggle-right").click();
  await page.getByTestId("dock-pick-workspace").click();
  const dock = page.getByTestId("dock");
  await dock.locator('[role="tree"]').waitFor();
  return dock;
}

/** Opens a file from the tree and waits for its preview and header actions to render. */
async function openPreview(dock, name, body) {
  await dock
    .getByRole("treeitem", { name: new RegExp(name) })
    .first()
    .click();
  await dock.getByText(body).waitFor();
  await dock.getByRole("button", { name: "在文件夹中显示", exact: true }).waitFor();
}

/** Stubs the reveal request to answer 502 reveal_failed with a server detail. */
function refuseReveal(page, hits) {
  return page.route("**/api/sessions/*/files/reveal**", (route) => {
    hits.push(route.request().url());
    return route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "reveal_failed", message: "spawn xdg-open ENOENT" },
      }),
    });
  });
}

/** Stubs the reveal request to succeed (204), as a desktop server with a working opener would. */
function allowReveal(page, hits) {
  return page.route("**/api/sessions/*/files/reveal**", (route) => {
    hits.push(route.request().url());
    return route.fulfill({ status: 204, body: "" });
  });
}

const revealButton = (dock) => dock.getByRole("button", { name: "在文件夹中显示", exact: true });
const notifications = (page) => page.getByRole("region", { name: "通知" }).getByRole("button");

test("a refused Show in folder keeps its reason above the preview, not in a toast", async ({
  page,
}) => {
  const sessionId = await setUp(page, "e2erevealfail");
  await asDesktopShell(page);
  const hits = [];
  await refuseReveal(page, hits);
  const dock = await openFiles(page, sessionId);
  await openPreview(dock, "alpha.txt", "alpha body");

  await revealButton(dock).click();

  const line = dock.getByTestId("files-reveal-refusal");
  await expect(line).toHaveCount(1);
  await expect(line).toHaveText("没能用系统的文件管理器显示它所在的文件夹：无法打开文件夹。");
  await expect(line).not.toContainText("ENOENT");
  await expect(notifications(page)).toHaveCount(0);
  // Nothing else moved: the preview and its button are exactly where the click found them.
  await expect(dock.getByText("alpha body")).toBeVisible();
  await expect(revealButton(dock)).toBeVisible();
  // The sentence is about this press, not a leftover: it is still there well after a toast would
  // have gone. (Six seconds is the toast's own lifetime; this waits past it.)
  await page.waitForTimeout(7000);
  await expect(line).toHaveCount(1);
  await expect(notifications(page)).toHaveCount(0);

  // The button is the retry: allowing it clears the sentence and sends the request again.
  await page.unroute("**/api/sessions/*/files/reveal**");
  await allowReveal(page, hits);
  await revealButton(dock).click();
  await expect(line).toHaveCount(0);
  await expect.poll(() => hits.length).toBe(2);
});

test("the reason belongs to its file, and the next attempt replaces it", async ({ page }) => {
  const sessionId = await setUp(page, "e2erevealscope");
  await asDesktopShell(page);
  const hits = [];
  await refuseReveal(page, hits);
  const dock = await openFiles(page, sessionId);
  await openPreview(dock, "alpha.txt", "alpha body");

  await revealButton(dock).click();
  const line = dock.getByTestId("files-reveal-refusal");
  await expect(line).toHaveCount(1);

  // Another file does not inherit alpha's reason; back on alpha it is still the last answer to
  // that button, until another press replaces it.
  await openPreview(dock, "beta.txt", "beta body");
  await expect(dock.getByTestId("files-reveal-refusal")).toHaveCount(0);
  await openPreview(dock, "alpha.txt", "alpha body");
  await expect(dock.getByTestId("files-reveal-refusal")).toHaveCount(1);

  await page.unroute("**/api/sessions/*/files/reveal**");
  await allowReveal(page, hits);
  await revealButton(dock).click();
  await expect(dock.getByTestId("files-reveal-refusal")).toHaveCount(0);
  await expect.poll(() => hits.length).toBe(2);
});
