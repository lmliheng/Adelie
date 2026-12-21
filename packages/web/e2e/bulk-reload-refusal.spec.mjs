/**
 * Regression: after either bulk update a page notice offers — reinstalling outdated plugins on
 * every Agent behind them (Plugins), or updating the kernel on every Agent behind the defaults
 * generation (Agents) — the Agent list is re-read so the trail's dot goes down. When that read
 * fails, the writes had already settled and the page kept showing the list from before; the
 * failure used to be a toast that dismissed itself after six seconds. It is now a page-level
 * notice above the list (role="alert"), staying until the next attempt or a Project switch.
 *
 * The writes are taken over with `page.route` (both answer 200), and the GET of the Agent list
 * is armed to fail once after the write: the reload that follows is the only read that sees
 * the 500 `internal`, so the notice's sentence names the server's localized reason.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const AGENT = "default_agent";
const PLUGIN = { name: "probe-plugin", version: "2026.10.22.1" };

/** The localized sentence the page-level notice shows for a failed reload after a batch. */
const NOTICE =
  "批量更新之后，Agent 列表没能刷新，页面上仍是更新前的列表：服务器内部错误，请稍后重试。";

const notifications = (page) => page.getByRole("region", { name: "通知" });

/** The Project's first Agent list, as the server sends it (the whole body, `agents` key included). */
async function agentList(page) {
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  return await (await page.request.get(`${BASE}/api/projects/${projectId}/agents`)).json();
}

/**
 * Serve the Agent list with one field edited in (`pluginUpdates` raises the Plugins trail,
 * `kernelOutdated` the Agents one). `state.failNext` makes the next GET answer 500 `internal`:
 * the list is armed to fail only after the batch write landed, so the reload is what breaks.
 */
async function stubAgents(page, edit, state) {
  const body = await agentList(page);
  for (const agent of body.agents) if (agent.agentId === AGENT) edit(agent);
  await page.route("**/api/projects/*/agents**", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    if (!new URL(route.request().url()).pathname.endsWith("/agents")) return route.fallback();
    if (state.failNext > 0) {
      state.failNext -= 1;
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "internal", message: "raw internal error" },
        }),
      });
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

/** The notice's bulk button. Its accessible name folds the notice's own sentence in after the
 * visible label ("现在升级 · 检测到变更：1 个可升级"), so it is matched by that prefix alone. */
const updateNow = (page) => page.getByRole("button", { name: /^现在升级 ·/ });

test("a failed Agent-list reload after a plugin bulk update keeps its reason above the list", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = { writes: 0, failNext: 0 };
  await stubAgents(
    page,
    (agent) => {
      agent.pluginUpdates = [...(agent.pluginUpdates ?? []), PLUGIN];
    },
    state,
  );
  await page.route("**/api/projects/*/agents/*/plugins", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    state.writes += 1;
    if (state.writes === 1) state.failNext = 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ skills: [], hooks: [] }),
    });
  });

  await page.goto("/plugins");
  await expect(page.getByText("检测到变更：1 个可升级")).toBeVisible();
  await updateNow(page).click();
  const dialog = page.getByRole("dialog", { name: "更新 1 个插件" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "更新", exact: true }).click();

  await expect(dialog).toHaveCount(0);
  const notice = page.getByRole("alert").filter({ hasText: NOTICE });
  await expect(notice).toBeVisible();
  await expect(notifications(page).getByText(NOTICE)).toHaveCount(0);
  expect(state.writes).toBe(1);
  // It stays after the six-second toast window, while the stale list is still on screen.
  await page.waitForTimeout(6500);
  await expect(notice).toBeVisible();
  await expect(page.getByText("检测到变更：1 个可升级")).toBeVisible();

  // A retry clears the old sentence as it starts, and this time the reload lands.
  await updateNow(page).click();
  const retry = page.getByRole("dialog", { name: "更新 1 个插件" });
  await expect(retry).toBeVisible();
  await retry.getByRole("button", { name: "更新", exact: true }).click();
  await expect(retry).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: NOTICE })).toHaveCount(0);
  expect(state.writes).toBe(2);
});

test("a failed Agent-list reload after a kernel bulk update keeps its reason above the list", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = { writes: 0, failNext: 0 };
  await stubAgents(
    page,
    (agent) => {
      agent.kernelOutdated = true;
    },
    state,
  );
  await page.route("**/api/projects/*/agents/*/config/kernel-update", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    state.writes += 1;
    if (state.writes === 1) state.failNext = 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ advanced: [], kept: [], kernelVersion: "2026-10-22" }),
    });
  });

  await page.goto("/agents");
  await expect(page.getByText("检测到变更：1 个可升级")).toBeVisible();
  await updateNow(page).click();
  const dialog = page.getByRole("dialog", { name: "更新 1 个 Agent 的内核" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "更新内核", exact: true }).click();

  await expect(dialog).toHaveCount(0);
  const notice = page.getByRole("alert").filter({ hasText: NOTICE });
  await expect(notice).toBeVisible();
  await expect(notifications(page).getByText(NOTICE)).toHaveCount(0);
  expect(state.writes).toBe(1);
  await page.waitForTimeout(6500);
  await expect(notice).toBeVisible();
  await expect(page.getByText("检测到变更：1 个可升级")).toBeVisible();

  await updateNow(page).click();
  const retry = page.getByRole("dialog", { name: "更新 1 个 Agent 的内核" });
  await expect(retry).toBeVisible();
  await retry.getByRole("button", { name: "更新内核", exact: true }).click();
  await expect(retry).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: NOTICE })).toHaveCount(0);
  expect(state.writes).toBe(2);
});
