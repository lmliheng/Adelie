/**
 * Admin › Settings › 用户管理 › 重置密码, end to end in the real app: a reset really takes the
 * account over — the window the member still has open is signed out, the password the admin
 * chose signs in, the old one does not, and the account is back on its initial password (the
 * banner offers to change it).
 *
 * Why this page: 7.256 covered creating, resetting and deleting from the dialog, but nothing
 * looked at what the reset DOES to the account, and the table did not re-read after a reset —
 * the row kept the 「初始密码」 badge it had before, so an admin whose member had already picked
 * their own password was told nothing about the password the admin had just picked for them.
 * Both halves only show up when the member actually signs in, which is what this spec does.
 *
 * The account is created with an id unique to the run and deleted at the end, so a rerun on the
 * same data root starts clean and a green run leaves the root as it found it.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** An id no other run has used: lowercase, starts with a letter, well inside 2–32 characters. */
function freshUserId() {
  return `resetted_${Date.now().toString(36)}`;
}

/**
 * Sign in as the seeded administrator, give the Project a model (without one the onboarding
 * overlay covers the shell), and open Settings › 用户管理. A second call re-reads the table:
 * it loads the app again, which is how an admin would see a row written by someone else.
 */
async function openUsersPage(page) {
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

  await page.goto(`${BASE}/chat`);
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "用户管理", exact: true }).click();
  return settings;
}

/** The table row for one account, identified by its id cell. */
function userRow(settings, userId) {
  return settings.getByRole("row").filter({ hasText: userId });
}

/** Fill the login page's two fields and press 登录; what happens next is the caller's question. */
async function signIn(page, userId, password) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("用户名").fill(userId);
  await page.getByLabel(/^密码/).fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
}

/**
 * Give the signed-in account's Project a model. A brand-new account has none, and the
 * onboarding overlay a body-less Project raises covers the shell — including the initial-password
 * banner, which is the thing this spec is here to click.
 */
async function giveModel(ctx) {
  const projectId = (await (await ctx.get(`${BASE}/api/projects`)).json()).projects[0].projectId;
  const put = await ctx.put(`${BASE}/api/projects/${projectId}/models`, {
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
}

test("a reset signs the member out and hands the account back on the admin's password", async ({
  page,
  browser,
}) => {
  const userId = freshUserId();
  const settings = await openUsersPage(page);

  // The built-in admin has no delete button at all: the server refuses it, and the page never
  // offers what the server would refuse.
  const adminRow = userRow(settings, ADMIN_ID);
  await expect(adminRow).toHaveCount(1);
  await expect(adminRow.getByRole("button", { name: "重置密码", exact: true })).toBeVisible();
  await expect(adminRow.getByRole("button", { name: "删除", exact: true })).toHaveCount(0);

  // Create the member on the admin's password; the row carries the initial-password badge.
  await settings.getByRole("button", { name: "新增用户" }).click();
  const create = page.getByRole("dialog", { name: "新增用户" });
  await create.getByLabel("用户名").fill(userId);
  await create.getByLabel("初始密码").fill("password123");
  await create.getByRole("button", { name: "创建", exact: true }).click();
  await expect(create).toHaveCount(0);
  const row = userRow(settings, userId);
  await expect(row).toHaveCount(1);
  await expect(row.getByText("初始密码", { exact: true })).toBeVisible();

  // The member signs in for the first time and picks a password of their own — which is what
  // clears the initial flag, and what makes the admin's later reset visible in the table.
  const member = await browser.newContext();
  const memberPage = await member.newPage();
  await signIn(memberPage, userId, "password123");
  // The login page's own heading says Adelie too, so the address is what says we got in.
  await expect(memberPage).toHaveURL(/\/chat(\/|$)/);
  await giveModel(memberPage.request);
  await memberPage.goto(`${BASE}/chat`);
  const banner = memberPage.getByText("当前账号正在使用初始密码，建议尽快修改");
  await expect(banner).toBeVisible();
  await memberPage.getByRole("button", { name: "去修改", exact: true }).click();
  const change = memberPage.getByRole("dialog", { name: "修改密码" });
  await change.getByLabel(/^当前密码/).fill("password123");
  await change.getByLabel(/^新密码/).fill("member-picked-1");
  await change.getByLabel(/^确认新密码/).fill("member-picked-1");
  await change.getByRole("button", { name: "保存", exact: true }).click();
  await expect(change).toHaveCount(0);
  await expect(banner).toHaveCount(0);
  const me = await memberPage.request.get(`${BASE}/api/me`);
  expect(me.ok(), "the member is still signed in").toBeTruthy();
  expect((await me.json()).user.passwordIsInitial, "the member owns the password now").toBe(false);

  // The admin re-reads the table: the badge is gone, as it should be for an account that has
  // picked its own password.
  const freshSettings = await openUsersPage(page);
  const freshRow = userRow(freshSettings, userId);
  await expect(freshRow).toHaveCount(1);
  await expect(freshRow.getByText("初始密码", { exact: true })).toHaveCount(0);

  // Reset it back to a password the admin chooses. The row must say so without a reload: the
  // account is on an initial password again, and that is the admin's own doing.
  await freshRow.getByRole("button", { name: "重置密码", exact: true }).click();
  const reset = page.getByRole("dialog", { name: `重置 ${userId} 的密码` });
  await reset.getByLabel("初始密码").fill("admin-picked-9");
  await reset.getByRole("button", { name: "保存", exact: true }).click();
  await expect(reset).toHaveCount(0);
  await expect(freshRow.getByText("初始密码", { exact: true })).toBeVisible();

  // The member's still-open window lost its session: the reset signs out everywhere.
  const after = await memberPage.request.get(`${BASE}/api/me`);
  expect(after.status(), "the member's session did not survive the reset").toBe(401);

  // The password the member picked no longer signs in, and the refusal is the reader's own
  // sentence rather than the server's English one.
  await signIn(memberPage, userId, "member-picked-1");
  await expect(memberPage.getByText("用户名或密码错误。")).toBeVisible();
  await expect(memberPage.getByText(/invalid credentials/i)).toHaveCount(0);
  await expect(memberPage).toHaveURL(/\/login$/);

  // The admin's password does — and the account is nagged about its initial password again,
  // because the admin knows this one.
  await signIn(memberPage, userId, "admin-picked-9");
  await expect(memberPage).toHaveURL(/\/chat(\/|$)/);
  await expect(memberPage.getByText("当前账号正在使用初始密码，建议尽快修改")).toBeVisible();

  await member.close();

  // Leave the root as it found it.
  await freshRow.getByRole("button", { name: "删除", exact: true }).click();
  const remove = page.getByRole("dialog", { name: `删除用户 ${userId}` });
  await remove.getByRole("button", { name: "删除", exact: true }).click();
  await remove.getByRole("button", { name: "确认", exact: true }).click();
  await expect(remove).toHaveCount(0);
  await expect(userRow(freshSettings, userId)).toHaveCount(0);
});
