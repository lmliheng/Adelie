/**
 * Regression: a refusal on the Machines page reads in the reader's language.
 *
 * The server's error messages are English-only by design; the page shows them through
 * `apiErrorText`, which derives its text from the error code. The machine family's codes used to
 * have no entry there, so a Chinese screen ended in an English line — a list read that never
 * reached the remote machine said "No live forward to …; connect to it first.", and a probe that
 * timed out said "…: no answer to POST /api/machines/probe in 15000 ms.". Each code now has its
 * own sentence, and the fix differs from one to the next, so the test pins both the sentence and
 * the uniqueness: the list's refusal points at connecting the machine, the probe's at checking it
 * or refreshing its state.
 *
 * The answers are stubbed: a development data root has no remote host in its ssh config, and no
 * ssh round trip can be asked of a test box. Everything else is real — the server that serves the
 * page is, and so is the page's own request to it.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const ALIAS = "probe-gpu";

/** One machine installed for this Project, so the page keeps probing it. */
const MACHINE = {
  id: `ssh:${ALIAS}`,
  alias: ALIAS,
  installed: { version: "0.7.0", at: "2026-11-20T03:00:00.000Z" },
  machineId: "abcdefghijklmnop",
  local: false,
  connection: null,
  api: null,
  status: { state: "running", checkedAt: "2026-11-30T03:00:00.000Z", port: 4000 },
  root: "/root/.adelie",
};

const fleet = () => ({ machines: [MACHINE], imageVersion: null, job: null, jobs: [] });

const notice = (page) => page.locator('.ui-notice[data-tone="danger"]');

const answer = (route, status, body) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

test("a list the proxy could not reach names what to do, in Chinese", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.route("**/api/projects/*/machines", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    // The proxy's own words when nothing is connected to forward to (machines/proxy.ts).
    await answer(route, 503, {
      error: {
        code: "not_connected",
        message: `No live forward to ${ALIAS}; connect to it first.`,
      },
    });
  });

  await page.goto("/machines");
  await expect(notice(page)).toHaveText(
    "那台机器还没有连上（或连接已断开）：先到「机器管理」页连接它。",
  );
  await expect(notice(page)).not.toContainText("No live forward");
});

test("a probe that timed out says so in Chinese, and differently from a dropped connection", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.route("**/api/projects/*/machines", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, 200, fleet());
  });
  await page.route("**/api/projects/*/machines/probe", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await answer(route, 504, {
      error: {
        code: "machine_not_answering",
        message: `${ALIAS}: no answer to POST /api/machines/probe in 15000 ms.`,
      },
    });
  });

  await page.goto("/machines");
  await expect(notice(page)).toHaveText(
    "那台机器在时限内没有答复：它可能卡住了或网络不通，稍后重试，或到「机器管理」页刷新它的状态。",
  );
  await expect(notice(page)).not.toContainText("no answer to");
});
