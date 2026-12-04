/**
 * Deleting an Agent: the card that follows the removal of its files.
 *
 * The delete itself answers 202 with where that removal stands; from then on the Agent is off
 * every list and what is left is a folder going away in the background. The card that follows it
 * (`followAgentDeletion` driving the UI package's `startProgress`) is the only place that says so
 * — and it is exactly the kind of line a user acts on before something moved: a count while the
 * folder is walked (no amount yet, so no bar figure), removed-out-of-total while it is emptied, a
 * finished title once it is gone, and a stopping short keeps its card until read and closed. All
 * four were only unit-tested against the pure follower and the card store (node-only), never drawn
 * in front of a browser.
 *
 * The two routes under test are stubbed on purpose: a folder small enough for an e2e fixture is
 * emptied before the card's 600ms reveal, so the readings a real large folder produces are handed
 * over by the fixture. Nothing else is stubbed — the page, the confirmation, the list reload and
 * the card are the real application.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const P = "password123";
const MODEL = { provider: "custom", modelId: "claude-4-8" };

/** A Project with a model and one Agent of the user's own to delete. Returns the Agent's id. */
async function ready(page, userId, agentId, name) {
  await provisionAndLogin(page.request, userId, P);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: MODEL,
      models: [
        {
          ...MODEL,
          apiKey: "sk-unused",
          // Nothing is sent from this spec; the entry only keeps the "no model" overlay away.
          baseUrl: "http://127.0.0.1:9",
          contextWindow: 200000,
        },
      ],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
  const created = await page.request.post(`${BASE}/api/projects/${projectId}/agents`, {
    data: { agentId, name },
  });
  // Idempotent on a rerun over the same data root: an Agent of that id is what this needs.
  expect([201, 409]).toContain(created.status());
  return projectId;
}

/** The deletion every fixture reports from, started in the `counting` phase with nothing found yet. */
const start = (agentId, deletionId) => ({
  deletion: { deletionId, agentId, phase: "counting", total: 0, removed: 0 },
});

/**
 * Answers the delete with `first`, and every read of `first.deletion` after it with the next of
 * `readings` (the last one repeats). Reads are still made one at a time, `DELETION_POLL_MS` apart,
 * as the real follower does — the fixture only decides what they say and, for the first, how long
 * it takes to say it, which is what keeps the "counting" card on screen long enough to be read.
 */
async function stubDeletion(page, agentId, first, readings) {
  const deletes = [];
  let reads = 0;
  await page.route(new RegExp(`/api/projects/[^/]+/agents/${agentId}$`), async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    deletes.push(route.request().url());
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      body: JSON.stringify(first),
    });
  });
  await page.route(
    new RegExp(`/api/projects/[^/]+/agent-deletions/${first.deletion.deletionId}$`),
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const i = reads++;
      if (i === 0) await new Promise((resolve) => setTimeout(resolve, 1500));
      const deletion = readings[Math.min(i, readings.length - 1)];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ deletion }),
      });
    },
  );
  return { deletes, reads: () => reads };
}

/** The card's bar, named by the card's title (the package names the bar after it). */
const barNamed = (page, name) => page.getByRole("progressbar", { name });

/**
 * The card itself, read off its bar's parent — the bar is the card's own child, while the live
 * region that repeats the title sits in the stack around it (so a bare text match finds two).
 */
const cardOf = (page) => page.getByRole("progressbar").locator("..");

/**
 * Goes to the Agents page and deletes the Agent through the card's own button and confirmation —
 * the way a user does it, so the page's own hand-off into the follower is under test too.
 */
async function deleteThroughTheCard(page, name) {
  await page.goto(`${BASE}/agents`);
  const confirmSentence = `确认删除 Agent「${name}」？其目录（含全部 Trace）将被递归删除，不可恢复。`;
  await page.getByRole("button", { name: "删除 Agent", exact: true }).click();
  await expect(page.getByText(confirmSentence)).toBeVisible();
  await page.getByRole("button", { name: "确认", exact: true }).click();
}

test("the card follows the removal: counting, removed out of total, then gone", async ({
  page,
}) => {
  const agentId = "slow_del";
  const name = "Slow Deleter";
  const deletionId = `${agentId}-1765000000000`;
  await ready(page, "r_del_progress", agentId, name);
  const stub = await stubDeletion(page, agentId, start(agentId, deletionId), [
    { deletionId, agentId, phase: "counting", total: 3000, removed: 0 },
    { deletionId, agentId, phase: "removing", total: 9000, removed: 1200 },
    { deletionId, agentId, phase: "done", total: 9000, removed: 9000 },
  ]);

  await deleteThroughTheCard(page, name);

  // Counting: the card names the Agent and reports what has been found, with no bar figure yet —
  // there is no amount to be a share of.
  const bar = barNamed(page, `正在删除 Agent「${name}」`);
  const card = cardOf(page);
  await expect(bar).toBeVisible();
  await expect(card.getByText("正在统计，已找到 0 项")).toBeVisible();
  await expect(bar).not.toHaveAttribute("aria-valuenow");

  // The walk found its total, still with nothing removed.
  await expect(card.getByText("正在统计，已找到 3,000 项")).toBeVisible();
  await expect(bar).not.toHaveAttribute("aria-valuenow");

  // Removing: the bar is now the share removed, and the line says both figures.
  await expect(card.getByText("已删除 1,200 / 9,000 项")).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow", "1200");
  await expect(bar).toHaveAttribute("aria-valuemax", "9000");
  // A running removal is the accent tone, and the bar keeps it while it works.
  await expect(bar.locator(":scope > div")).toHaveClass(/bg-accent/);

  // Done: the title changes to what happened, the bar reads full whatever the last reading was,
  // and the card leaves on its own a few seconds later.
  await expect(card.getByText(`已删除 Agent「${name}」`)).toBeVisible();
  await expect(card.getByText("共删除 9,000 项")).toBeVisible();
  await expect(barNamed(page, `已删除 Agent「${name}」`)).toHaveAttribute("aria-valuenow", "9000");
  await expect(card.getByText("共删除 9,000 项")).toHaveCount(0, { timeout: 10_000 });

  // One delete went out, and the reads stopped once the removal said it was over.
  expect(stub.deletes).toHaveLength(1);
  const atEnd = stub.reads();
  await page.waitForTimeout(1500);
  expect(stub.reads()).toBe(atEnd);
});

test("a removal that stops short keeps its card until it is closed", async ({ page }) => {
  const agentId = "half_del";
  const name = "Halfway Remover";
  const deletionId = `${agentId}-1765000000000`;
  await ready(page, "r_del_failed", agentId, name);
  const reason = "EACCES: permission denied, rmdir '/data/half_del'";
  const stub = await stubDeletion(page, agentId, start(agentId, deletionId), [
    { deletionId, agentId, phase: "removing", total: 800, removed: 500 },
    { deletionId, agentId, phase: "failed", total: 800, removed: 500, error: reason },
  ]);

  await deleteThroughTheCard(page, name);

  // Halfway: the bar is the share removed.
  const running = barNamed(page, `正在删除 Agent「${name}」`);
  const card = cardOf(page);
  await expect(card.getByText("已删除 500 / 800 项")).toBeVisible();
  await expect(running).toHaveAttribute("aria-valuenow", "500");

  // Stopped short: the title says what that means, the operating system's reason comes with when
  // the rest goes, the bar stays at the last reading in the danger tone — and the card does not
  // leave on its own, because its words still need reading.
  const failed = barNamed(page, `Agent「${name}」有文件未能删除`);
  await expect(failed).toBeVisible();
  await expect(card.getByText(`${reason}。其余文件会在服务端下次启动时再删除。`)).toBeVisible();
  await expect(failed).toHaveAttribute("aria-valuenow", "500");
  await expect(failed).toHaveAttribute("aria-valuemax", "800");
  await expect(failed.locator(":scope > div")).toHaveClass(/bg-tone-danger-emphasis/);
  await page.waitForTimeout(5000);
  await expect(failed).toBeVisible();

  // Closing it stops the following; the removal itself goes on on the server.
  const before = stub.reads();
  await card.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(card.getByText(`Agent「${name}」有文件未能删除`)).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(stub.reads()).toBe(before);
});
