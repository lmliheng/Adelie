/**
 * Regression: the Files panel's two overwrite confirmations — the upload that replaces same-name
 * files and the save that overwrites a file changed on disk — keep their question, with the
 * server's words inside it, when the write is refused, instead of closing on the way out of the
 * request.
 *
 * Both used to close before the answer returned: the reason landed above the listing or under the
 * editor header, behind the mask, and the confirmation itself looked as if the press did nothing.
 * The upload confirmation is the worse one — the picker let go of the files when they were picked,
 * so closing it left nothing to retry with. Now the confirmation stays open with the sentence in
 * its refusal slot (`ConfirmModal`'s `refusal`), and the same button retries.
 *
 * The save confirmation's own refusal is covered by `editor-save-refusal.spec.mjs`; this spec
 * covers the upload overwrite and the conflict overwrite. The write is stubbed at `page.route`,
 * so the reason on screen is the panel's own sentence for the stubbed code; the files and the
 * editor are the app's own.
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
const DRAFT = "first line\n改过的一行。\n";

/** The write route, query string and all (the path travels in `?path=`). */
const WRITE_ROUTE = "**/api/sessions/*/files/content**";

/** The refusal the panel paints: its code has its own Chinese copy, so its English words must not appear. */
const REFUSAL = {
  code: "dir_permission_denied",
  message: "permission denied for the workspace directory",
};
/** S.errors.byCode.dir_permission_denied, the sentence that code stands for. */
const SENTENCE = "没有访问该目录的权限。";
/** The Workspace root as the panel names it (S.files.root). */
const ROOT = ".";

/** A Project with the mock as its model, and one Session whose Workspace holds one file. */
async function setUp(page, user) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "e2e-overwrite-")), "files");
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

/** Picks files through the toolbar's own picker, as a reader would. */
async function pick(dock, files) {
  await dock.locator('input[type="file"]:not([aria-hidden])').setInputFiles(
    files.map(([name, text]) => ({
      name,
      mimeType: "text/markdown",
      buffer: Buffer.from(text),
    })),
  );
}

/** The write route, answered by `state`: a refused code while `state.refuse`, else the real route. */
async function stubWrite(page, state) {
  await page.route(WRITE_ROUTE, async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    state.calls.push(route.request().postDataJSON());
    if (state.conflict) {
      state.conflict = false;
      return route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "file_changed", message: "the file is not the one that was read" },
        }),
      });
    }
    if (state.refuse) {
      return route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ error: REFUSAL }),
      });
    }
    return route.fallback();
  });
}

test("a refused upload overwrite keeps its confirmation open with the reason in it", async ({
  page,
}) => {
  const { dir, sessionId } = await setUp(page, "r518upload");
  const dock = await openFiles(page, sessionId);
  const state = { calls: [], refuse: true, conflict: false };
  await stubWrite(page, state);

  // A same-name file asks before replacing it.
  await pick(dock, [[FILE, DRAFT]]);
  const confirm = page.getByRole("dialog", { name: "覆盖同名文件" });
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText(FILE);

  // The confirmation's upload is refused: the question stays with the sentence inside it.
  await confirm.getByRole("button", { name: "上传", exact: true }).click();
  const line = confirm.getByRole("alert");
  await expect(line).toContainText(`上传到 ${ROOT} 失败：${SENTENCE}`);
  await expect(confirm).toBeVisible();
  await expect(dock.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).not.toContainText(SENTENCE);
  expect(state.calls).toHaveLength(1);

  // Nothing was written and the picker still has no hold of the file: the confirmation's own
  // button is the only retry that still carries it.
  expect(fs.readFileSync(path.join(dir, FILE), "utf8")).toBe(STORED);

  // Still there after the toast would have gone.
  await page.waitForTimeout(7000);
  await expect(line).toContainText(SENTENCE);
  await expect(confirm).toBeVisible();

  // Cancelling decides nothing; picking again asks a fresh question without the old sentence.
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(dock.getByRole("alert")).toHaveCount(0);
  await pick(dock, [[FILE, DRAFT]]);
  const reopened = page.getByRole("dialog", { name: "覆盖同名文件" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry is the same confirmation; this time the overwrite lands and the confirmation closes.
  state.refuse = false;
  await reopened.getByRole("button", { name: "上传", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).toContainText("已上传 1 个文件");
  expect(state.calls).toHaveLength(2);
  expect(fs.readFileSync(path.join(dir, FILE), "utf8")).toBe(DRAFT);
});

test("a refused conflict overwrite keeps the conflict open with the reason in it", async ({
  page,
}) => {
  const { dir, sessionId } = await setUp(page, "r518conflict");
  const dock = await openFiles(page, sessionId);

  // Open the file in the editor with a draft typed over it.
  await dock.locator(`[data-tree-path="${FILE}"]`).click();
  await dock.getByRole("button", { name: "编辑", exact: true }).click();
  const editor = dock.getByRole("textbox", { name: `编辑 ${FILE}` });
  await expect(editor).toBeVisible();
  await editor.fill(DRAFT);

  const state = { calls: [], refuse: true, conflict: true };
  await stubWrite(page, state);

  // Save → the ordinary confirmation → the write answers 409, which turns the question into the
  // conflict one.
  await dock.getByRole("button", { name: "保存", exact: true }).click();
  const saveConfirm = page.getByRole("dialog", { name: "保存文件" });
  await expect(saveConfirm).toBeVisible();
  await saveConfirm.getByRole("button", { name: "保存", exact: true }).click();
  await expect(saveConfirm).toHaveCount(0);
  const conflict = page.getByRole("dialog", { name: "文件在磁盘上已变更" });
  await expect(conflict).toBeVisible();
  await expect(conflict.getByRole("alert")).toHaveCount(0);

  // Overwriting anyway is refused: the conflict stays, with its reason inside it.
  await conflict.getByRole("button", { name: "仍然覆盖", exact: true }).click();
  const line = conflict.getByRole("alert");
  await expect(line).toContainText("保存失败");
  await expect(line).toContainText(SENTENCE);
  await expect(line).toContainText("编辑器里的改动没有写进文件");
  await expect(conflict).toBeVisible();
  await expect(saveConfirm).toHaveCount(0);
  await expect(dock.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).not.toContainText(SENTENCE);
  expect(state.calls).toHaveLength(2);
  expect(fs.readFileSync(path.join(dir, FILE), "utf8")).toBe(STORED);

  // Still there after the toast would have gone.
  await page.waitForTimeout(7000);
  await expect(line).toContainText(SENTENCE);
  await expect(conflict).toBeVisible();

  // Cancelling keeps the draft; Save asks the conflict question again, without the old sentence.
  await conflict.getByRole("button", { name: "取消" }).click();
  await expect(conflict).toHaveCount(0);
  await expect(editor).toHaveValue(DRAFT);
  await dock.getByRole("button", { name: "保存", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "文件在磁盘上已变更" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);
  expect(state.calls).toHaveLength(2);

  // The retry is the same conflict question; this time the overwrite lands and it closes.
  state.refuse = false;
  await reopened.getByRole("button", { name: "仍然覆盖", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).toContainText("已保存");
  expect(state.calls).toHaveLength(3);
  expect(fs.readFileSync(path.join(dir, FILE), "utf8")).toBe(DRAFT);
});
