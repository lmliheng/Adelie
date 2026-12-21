/**
 * Regression: re-adding a key that already exists asks before overwriting, and a refused
 * overwrite keeps that question — with the server's words inside it — instead of closing on the
 * way out of the request.
 *
 * Both vault tables (an Agent's own keys and the account's global ones) persist the whole table
 * through one PUT, so "overwrite one row" is that PUT with the existing key replaced. Their
 * confirmation used to close before the write returned: when it was refused, the key kept its old
 * value on the server while the reason landed on the add form's key field underneath the card —
 * a field that was already valid, whose error cleared on the next keystroke. The card now closes
 * only once the write landed, and a refusal leaves it open with the reason drawn under its
 * sentence (`ConfirmModal`'s `refusal` slot), so the retry is the same button.
 *
 * The two tables are the same defect in two places, mirroring the delete-refusal pair
 * (`vault-delete-refusal.spec.mjs`): each is seeded through the API and refused at `page.route`.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const AGENT = "default_agent";

/** The rows under test; the writes are whole-table, so each seed replaces whatever was there. */
const AGENT_KEY = "PROBE_AGENT_OVERWRITE";
const USER_KEY = "PROBE_USER_OVERWRITE";

/** The refused save: a 500 with its own words proves the reason came back into the card. */
const REFUSAL = { code: "vault_read_only", message: "vault is read-only" };

/**
 * Provision the user and give the Project a model — without one the onboarding overlay covers
 * every page. Returns the Project id the Agent routes live under.
 */
async function projectFor(page, user) {
  await provisionAndLogin(page.request, user, P);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const models = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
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
  expect(models.ok(), "put models").toBeTruthy();
  return projectId;
}

/** The Agent's own table as the server holds it: the page reads and writes this. */
const agentVaultUrl = (projectId) => `${BASE}/api/projects/${projectId}/agents/${AGENT}/vault`;

/**
 * Take over one PUT: every write is kept in `seen`, and while `state.refuse` is set it is
 * answered with the server's refusal instead of reaching the real route.
 */
async function interceptPut(page, pattern, state) {
  await page.route(pattern, async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    state.seen.push(route.request().postDataJSON());
    if (!state.refuse) return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: REFUSAL }),
    });
  });
}

/** The card's own text with the refusal line dropped — the only thing a refusal may change. */
async function cardText(card) {
  return (await card.innerText()).replace(/\n操作被拒绝：[^\n]*/, "");
}

/** The notification region: a refusal must not be announced there (that is the old toast). */
const notifications = (page) => page.getByRole("region", { name: "通知" });

test("a refused overwrite in the Agent's vault keeps the card, its sentence and the old value", async ({
  page,
}) => {
  const projectId = await projectFor(page, "r115agent");
  const put = await page.request.put(agentVaultUrl(projectId), {
    data: { entries: [{ key: AGENT_KEY, value: "old" }] },
  });
  expect(put.ok(), "seed the agent vault").toBeTruthy();

  const state = { seen: [], refuse: true };
  await interceptPut(page, "**/api/projects/*/agents/*/vault", state);

  await page.goto(`/agents/${AGENT}?tab=vault`);
  const row = page.getByRole("row", { name: new RegExp(AGENT_KEY) });
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "手动创建", exact: true }).click();
  const form = page.getByRole("dialog", { name: "添加环境变量" });
  await expect(form).toBeVisible();
  await form.getByLabel("键名").fill(AGENT_KEY);
  await form.getByLabel("值").fill("new");
  await form.getByRole("button", { name: "添加", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "覆盖已有环境变量" });
  await expect(dialog).toBeVisible();
  const sentence = await cardText(dialog);
  expect(sentence).toContain(AGENT_KEY);

  await dialog.getByRole("button", { name: "保存" }).click();

  // The reason is in the card that asked, not on the add form underneath: the form's key field
  // is valid, the notification region holds no toast, and the card reads as before plus one line.
  await expect(dialog.getByText(REFUSAL.message)).toBeVisible();
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(state.seen).toHaveLength(1);
  expect(state.seen[0].entries).toEqual([{ key: AGENT_KEY, value: "new" }]);
  await expect(dialog).toBeVisible();
  await expect(form).toBeVisible();
  expect(await cardText(dialog)).toBe(sentence);
  await expect(form.getByText(REFUSAL.message)).toHaveCount(0);

  // Closing the card decides nothing, and opening it again does not carry the old reason over.
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).toHaveCount(0);
  await form.getByRole("button", { name: "添加", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "覆盖已有环境变量" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByText(REFUSAL.message)).toHaveCount(0);

  // The retry is the same card; this time the write lands: both cards close, the key stays.
  state.refuse = false;
  await reopened.getByRole("button", { name: "保存" }).click();
  await expect(reopened).toHaveCount(0);
  await expect(form).toHaveCount(0);
  expect(state.seen).toHaveLength(2);
  expect(state.seen[1].entries).toEqual([{ key: AGENT_KEY, value: "new" }]);
  await expect(row).toBeVisible();
});

test("a refused overwrite in the account's vault keeps the card, its sentence and the old value", async ({
  page,
}) => {
  await projectFor(page, "r115user");
  const put = await page.request.put(`${BASE}/api/me/vault`, {
    data: { entries: [{ key: USER_KEY, value: "old" }] },
  });
  expect(put.ok(), "seed the account vault").toBeTruthy();

  const state = { seen: [], refuse: true };
  await interceptPut(page, "**/api/me/vault", state);

  // The app itself (this dialog lives in the shell, not on a page of its own), settled on the
  // draft page before the menu is touched — a re-render mid-way would close the menu.
  await page.goto("/");
  const accountButton = page.getByRole("button", { name: "r115user" }).last();
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  await expect(accountButton).toBeVisible();
  await accountButton.click();
  await page.getByRole("menuitem", { name: "用户密钥" }).click();
  const table = page.getByRole("dialog", { name: "用户密钥" });
  await expect(table).toBeVisible();

  const row = table.getByRole("row", { name: new RegExp(USER_KEY) });
  await expect(row).toBeVisible();
  await table.getByRole("button", { name: "添加", exact: true }).click();
  const form = page.getByRole("dialog", { name: "添加全局密钥" });
  await expect(form).toBeVisible();
  await form.getByLabel("键名").fill(USER_KEY);
  await form.getByLabel("值").fill("new");
  await form.getByRole("button", { name: "添加", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "覆盖已有全局密钥" });
  await expect(dialog).toBeVisible();
  const sentence = await cardText(dialog);
  expect(sentence).toContain(USER_KEY);

  await dialog.getByRole("button", { name: "保存" }).click();

  await expect(dialog.getByText(REFUSAL.message)).toBeVisible();
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(state.seen).toHaveLength(1);
  expect(state.seen[0].entries).toEqual([{ key: USER_KEY, value: "new" }]);
  await expect(dialog).toBeVisible();
  await expect(form).toBeVisible();
  expect(await cardText(dialog)).toBe(sentence);
  await expect(form.getByText(REFUSAL.message)).toHaveCount(0);

  // Reopening starts clean; the retry that lands closes both cards and the key stays.
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).toHaveCount(0);
  await form.getByRole("button", { name: "添加", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "覆盖已有全局密钥" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByText(REFUSAL.message)).toHaveCount(0);

  state.refuse = false;
  await reopened.getByRole("button", { name: "保存" }).click();
  await expect(reopened).toHaveCount(0);
  await expect(form).toHaveCount(0);
  expect(state.seen).toHaveLength(2);
  expect(state.seen[1].entries).toEqual([{ key: USER_KEY, value: "new" }]);
  await expect(row).toBeVisible();
});
