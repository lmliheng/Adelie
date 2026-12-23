/**
 * Two confirmations that guard a slip and touch nothing on disk, end to end: signing out and
 * removing a Workspace group from the sidebar.
 *
 * Both cards are the shared `ConfirmModal`, both hand-offs are settled locally (signing out
 * clears the session the server already treats as the cookie's; removing a group only stamps the
 * sidebar registry in localStorage), so neither has a server refusal to pin in a node-only
 * vitest. What could go wrong is in the browser: a Cancel that still wrote, a confirm that fired
 * the request twice, a logout that left the user on a page the guard then bounces with a blank
 * screen, or a removal that took the Sessions or the directory with it. That render side had no
 * browser coverage at all.
 *
 * Two tests hold what a reader acts on:
 * 1. the sign-out card: Cancel leaves the session (and sends no request); Confirm posts once,
 *    lands on the login page, clears the cookie the API sees, and survives a reload there;
 * 2. the remove-workspace card: Cancel changes nothing; Confirm takes only the group out of the
 *    sidebar — the reload keeps it gone while the Session is still in the API and the directory
 *    with its file is untouched.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId(tag) {
  return `guard_${tag}_${Date.now().toString(36)}`;
}

/** Sign in as a fresh account and give its Project a model, so no onboarding overlay covers the shell. */
async function openShell(page, userId) {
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
  await page.goto(`${BASE}/chat`);
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  return projectId;
}

/** The account menu, then its 登出 row — the one way into the sign-out confirmation. */
async function askToSignOut(page, userId) {
  await page.getByRole("button", { name: userId }).last().click();
  await page.getByRole("menuitem", { name: "登出", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "登出？" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("signing out asks first, and only a confirmed card posts once and lands on the login page", async ({
  page,
}) => {
  const userId = freshUserId("logout");
  await openShell(page, userId);

  // Every logout request the browser sends while this test runs.
  const posts = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/auth/logout")) posts.push(r.url());
  });

  const dialog = await askToSignOut(page, userId);
  await expect(dialog).toContainText(
    "将退出当前账号并回到登录页；进行中的对话会在服务端继续运行。",
  );
  // The card is standing in front of the page; nothing has been asked of the server yet.
  expect(posts).toHaveLength(0);
  expect((await page.request.get(`${BASE}/api/me`)).status()).toBe(200);

  // Cancel is not a dismissal: the card goes, the session stays.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/chat\/new$/);
  expect(posts).toHaveLength(0);
  expect((await page.request.get(`${BASE}/api/me`)).status()).toBe(200);

  // Confirming posts the logout once, lands on the login page, and the cookie is really gone:
  // the API answered 401 above and reloading /login keeps the user out of the shell.
  const again = await askToSignOut(page, userId);
  await again.getByRole("button", { name: "登出", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect.poll(() => posts.length).toBe(1);
  await expect(page.getByRole("button", { name: "登录", exact: true })).toBeVisible();
  expect((await page.request.get(`${BASE}/api/me`)).status()).toBe(401);

  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "登录", exact: true })).toBeVisible();
});

test("removing a Workspace group asks first, then hides only the group: the Session and the directory stay", async ({
  page,
}) => {
  const userId = freshUserId("remove");
  const projectId = await openShell(page, userId);

  // A real directory of the test's own, named so its sidebar group can be found.
  const name = `guard-ws-${Date.now().toString(36)}`;
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "e2e-guard-")), name);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "keep.txt");
  fs.writeFileSync(file, "still here\n");
  const created = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/default_agent/sessions`,
    { data: { workspace: dir } },
  );
  expect(created.ok(), "create session").toBeTruthy();
  const { session } = await created.json();

  await page.goto(`${BASE}/chat/${session.sessionId}`);
  await page.getByPlaceholder(/输入消息/).waitFor();
  const sidebar = page.getByRole("complementary");
  const group = sidebar.locator('div[class*="group/header"]').filter({ hasText: name });
  await expect(group).toHaveCount(1);

  const askToRemove = async () => {
    await group.getByRole("button", { name: "工作区选项" }).click();
    await page.getByRole("menuitem", { name: "删除工作区", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "删除工作区" });
    await expect(dialog).toBeVisible();
    return dialog;
  };

  const dialog = await askToRemove();
  await expect(dialog).toContainText(`确定移除「${name}」？`);
  await expect(dialog).toContainText("不删任何东西：磁盘目录和已有会话都原样留着");

  // Cancel is not a dismissal: the group stays and nothing was written.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "删除工作区" })).toHaveCount(0);
  await expect(group).toHaveCount(1);

  // Confirming removes the group from the sidebar, and a reload keeps it out — while the
  // Session is still in the API and the directory on disk is untouched.
  const again = await askToRemove();
  await again.getByRole("button", { name: "删除", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "删除工作区" })).toHaveCount(0);
  await expect(group).toHaveCount(0);

  await page.reload();
  await page.getByPlaceholder(/输入消息/).waitFor();
  await expect(
    page.getByRole("complementary").locator('div[class*="group/header"]').filter({ hasText: name }),
  ).toHaveCount(0);

  const { sessions } = await (
    await page.request.get(`${BASE}/api/projects/${projectId}/agents/default_agent/sessions`)
  ).json();
  expect(sessions.some((s) => s.sessionId === session.sessionId)).toBe(true);
  expect(fs.readFileSync(file, "utf8")).toBe("still here\n");
});
