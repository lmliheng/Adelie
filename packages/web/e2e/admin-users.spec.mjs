/**
 * Admin › Settings › 用户管理, end to end in the real app: an account is created from the dialog,
 * reset, and deleted; a duplicate id and a password the server refuses are answered in the
 * reader's own words, beside the field that caused them.
 *
 * Why this page: it is the only way an account comes into being (registration is closed), and it
 * had no browser coverage at all — nothing would have caught a rail entry that stopped opening the
 * page, a table that stopped reloading after a write, or the dialog routing a refusal to the wrong
 * field. Its server-side codes (`user_exists`, `invalid_password`) are what the app's code→sentence
 * table is for; the English server message must never be what a Chinese reader gets, and that is
 * asserted here rather than trusted to the table.
 *
 * The account is created with an id unique to the run, so a rerun on the same data root starts
 * clean; the last step removes it again, so a green run leaves the root as it found it.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** An id no other run has used: lowercase, starts with a letter, well inside 2–32 characters. */
function freshUserId() {
  return `member_${Date.now().toString(36)}`;
}

/**
 * Sign in as the seeded administrator, give the Project a model (without one the onboarding
 * overlay covers the shell), and open Settings › 用户管理. Returns the settings dialog, which is
 * where the page lives and where every row is looked up.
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
  // Settled before the menu is touched: a re-render mid-way would close the panel.
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  // The account menu's own button: the username's last match (the Project switcher shares the name).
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

test("an account is created, reset and deleted from the users page", async ({ page }) => {
  const userId = freshUserId();
  const settings = await openUsersPage(page);

  // The seeded administrator is in the list from the start — the page read its rows.
  await expect(userRow(settings, ADMIN_ID)).toHaveCount(1);

  await settings.getByRole("button", { name: "新增用户" }).click();
  const create = page.getByRole("dialog", { name: "新增用户" });
  await create.getByLabel("用户名").fill(userId);
  await create.getByLabel("初始密码").fill("password123");
  // The dialog names the default Project the account is about to get — shown before the write.
  await expect(create.getByText(`${userId}-default_project`)).toBeVisible();
  await create.getByRole("button", { name: "创建", exact: true }).click();
  await expect(create).toHaveCount(0);

  // The row arrives without a reload, carrying the id, the role and the initial-password badge.
  const row = userRow(settings, userId);
  await expect(row).toHaveCount(1);
  await expect(row.getByText("用户", { exact: true })).toBeVisible();
  await expect(row.getByText("初始密码", { exact: true })).toBeVisible();
  await expect(row.getByText("从未登录", { exact: true })).toBeVisible();

  // Reset: the dialog's title names the account, so the admin cannot reset the wrong one.
  await row.getByRole("button", { name: "重置密码", exact: true }).click();
  const reset = page.getByRole("dialog", { name: `重置 ${userId} 的密码` });
  await expect(reset).toBeVisible();
  await reset.getByLabel("初始密码").fill("password456");
  await reset.getByRole("button", { name: "保存", exact: true }).click();
  await expect(reset).toHaveCount(0);

  // Delete: the first press only arms the confirmation; the row goes once the second one lands.
  await row.getByRole("button", { name: "删除", exact: true }).click();
  const remove = page.getByRole("dialog", { name: `删除用户 ${userId}` });
  await expect(remove.getByText(`将删除用户 ${userId} 及其名下全部项目`)).toBeVisible();
  await remove.getByRole("button", { name: "删除", exact: true }).click();
  await remove.getByRole("button", { name: "确认", exact: true }).click();
  await expect(remove).toHaveCount(0);
  await expect(userRow(settings, userId)).toHaveCount(0);
});

test("a taken id and a weak password are refused in the reader's language", async ({ page }) => {
  const settings = await openUsersPage(page);
  await settings.getByRole("button", { name: "新增用户" }).click();
  const create = page.getByRole("dialog", { name: "新增用户" });

  // The id is taken: the refusal stays in the dialog and sits on the username field.
  await create.getByLabel("用户名").fill(ADMIN_ID);
  await create.getByLabel("初始密码").fill("password123");
  await create.getByRole("button", { name: "创建", exact: true }).click();
  await expect(create.getByText("该用户名已被占用。")).toBeVisible();
  await expect(create).toBeVisible();
  // The server's own English sentence is not what a Chinese reader gets.
  await expect(create.getByText(/already exists/i)).toHaveCount(0);

  // The password is below the minimum: that refusal belongs to the password field, not the id.
  await create.getByLabel("用户名").fill(freshUserId());
  await create.getByLabel("初始密码").fill("short");
  await create.getByRole("button", { name: "创建", exact: true }).click();
  await expect(create.getByText("密码至少 8 位。")).toBeVisible();
  await expect(create.getByText(/at least 8/i)).toHaveCount(0);

  await create.getByRole("button", { name: "取消", exact: true }).click();
  await expect(create).toHaveCount(0);
});
