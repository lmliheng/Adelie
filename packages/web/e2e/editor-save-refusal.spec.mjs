/**
 * Regression: a save the Files panel's editor cannot land keeps its reason in the confirmation
 * that asked for it, beside the Save button that retries it — instead of leaving only a toast
 * behind, or a sentence under a card that has already closed.
 *
 * `features/chat/workspace-browser.tsx` wrote nothing on a refused save, yet closed the
 * confirmation before the answer came back: the reason fell into a notification that dismissed
 * itself after six seconds (later under the header, behind the same mask), and the confirmation
 * looked as if the press did nothing. Now the confirmation stays open with the sentence in its
 * refusal slot until the next attempt, and the same button retries.
 *
 * The write is stubbed (the real route would need a Workspace that refuses writes, which a test
 * cannot arrange); everything else — the session, the file, the editor, the draft — is the app's
 * own.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const FILE = "notes.md";
const STORED = "first line\n";
const DRAFT = "first line\n第二行：先跑起来。\n";

/** The write route, query string and all (the path travels in `?path=`). */
const WRITE_ROUTE = "**/api/sessions/*/files/content**";

/** The refusal the panel paints: its code has its own Chinese copy, so its English words must not appear. */
const REFUSAL = {
  code: "dir_permission_denied",
  message: "permission denied for the workspace directory",
};
/** S.errors.byCode.dir_permission_denied, the sentence that code stands for. */
const SENTENCE = "没有访问该目录的权限。";

/** A Project with the mock as its model, and one Session whose Workspace holds one file. */
async function setUp(page, user) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "e2e-editor-save-")), "files");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, FILE), STORED);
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
  return { dir, sessionId: (await res.json()).session.sessionId };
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

/** The file opened in the editor with the draft typed over. */
async function openEditor(page, dock) {
  await dock.locator(`[data-tree-path="${FILE}"]`).click();
  await dock.getByRole("button", { name: "编辑", exact: true }).click();
  const editor = dock.getByRole("textbox", { name: `编辑 ${FILE}` });
  await expect(editor).toBeVisible();
  await editor.fill(DRAFT);
  return editor;
}

/** Save is behind a confirmation whose own button is the write. */
async function pressSave(page, dock) {
  await dock.getByRole("button", { name: "保存", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "保存", exact: true }).click();
}

test("a refused save keeps its reason in the confirmation, and Save is the retry", async ({
  page,
}) => {
  const { dir, sessionId } = await setUp(page, "r200edsave");
  const dock = await openFiles(page, sessionId);
  const editor = await openEditor(page, dock);

  const writes = [];
  await page.route(WRITE_ROUTE, async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    writes.push(route.request().postDataJSON());
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({ error: REFUSAL }),
    });
  });

  await pressSave(page, dock);

  // The reason is inside the confirmation that asked, not behind its mask and not a toast.
  const dialog = page.getByRole("dialog", { name: "保存文件" });
  await expect(dialog).toBeVisible();
  const line = dialog.getByRole("alert");
  await expect(line).toContainText(SENTENCE);
  await expect(line).toContainText("编辑器里的改动没有写进文件");
  await expect(dock.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).not.toContainText(SENTENCE);
  expect(writes).toHaveLength(1);

  // Nothing was written and nothing was lost: the file holds the old text and the editor the
  // draft — the same Save button in the confirmation is the retry.
  expect(fs.readFileSync(path.join(dir, FILE), "utf8")).toBe(STORED);
  await expect(editor).toHaveValue(DRAFT);

  // Still there after the toast would have gone.
  await page.waitForTimeout(7000);
  await expect(line).toContainText(SENTENCE);
  await expect(dialog).toBeVisible();

  // Cancelling keeps the draft; asking again is a fresh question with no old sentence.
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(dock.getByRole("alert")).toHaveCount(0);
  await expect(editor).toHaveValue(DRAFT);
  await dock.getByRole("button", { name: "保存", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "保存文件" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry lands: the confirmation closes, the file takes the text, the notification confirms.
  await page.unroute(WRITE_ROUTE);
  await reopened.getByRole("button", { name: "保存", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  await expect(dock.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).toContainText("已保存");
  expect(fs.readFileSync(path.join(dir, FILE), "utf8")).toBe(DRAFT);
});

test("a refused save's reason goes with its confirmation and with the edit", async ({ page }) => {
  const { sessionId } = await setUp(page, "r200edsave2");
  const dock = await openFiles(page, sessionId);
  await openEditor(page, dock);

  await page.route(WRITE_ROUTE, async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({ error: REFUSAL }),
    });
  });
  await pressSave(page, dock);
  const dialog = page.getByRole("dialog", { name: "保存文件" });
  await expect(dialog.getByRole("alert")).toContainText(SENTENCE);

  // Cancelling leaves the panel without a sentence; × then asks first (the draft is unsaved),
  // and answering it drops the draft and the editor together.
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(dock.getByRole("alert")).toHaveCount(0);
  await dock.getByRole("button", { name: "退出编辑", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "放弃", exact: true }).click();
  await expect(dock.getByRole("textbox", { name: `编辑 ${FILE}` })).toHaveCount(0);
});
