/**
 * The account menu's update row, in each state the flow can put it in.
 *
 * The row is the only place the update flow speaks outside the modal, and it is what a user reads
 * before deciding to open that modal: "检查更新" when nothing is known, the release on offer with an
 * accent dot, a background download with its percentage and a spinner, "重启以更新到 v…" once it has
 * landed, "无法在线更新" when this install cannot do it at all. Its wording and its busy / dot flags
 * were only unit-tested on the pure model (`updateRowModel`, node-only for that reason) and the
 * existing browser specs only ever press the row in the offered state — the three states a user
 * actually acts on after something moved (a running download, the restart it ends in, an install
 * this backend refuses) had never been drawn in front of a browser.
 *
 * The fixtures are the browser's two stale sources and nothing else: the release lookup is stubbed
 * (the release on offer must not depend on GitHub) and so is the self-update job's GET (starting a
 * real one would download a release and restart the service). No POST is ever made from here —
 * nothing is downloaded, installed or restarted.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;

/** A release newer than anything this checkout runs, so the row offers it. */
const OFFERED = {
  currentVersion: "0.0.1",
  buildDate: null,
  latestVersion: "9.9.9",
  updateAvailable: true,
  releaseUrl: "https://github.com/lmliheng/Adelie/releases/tag/v9.9.9",
  publishedAt: null,
  checkedAt: new Date().toISOString(),
};

/** The same shape with nothing on offer — the states under test here are the job's, not the lookup's. */
const UP_TO_DATE = {
  currentVersion: "0.0.1",
  buildDate: null,
  latestVersion: null,
  updateAvailable: false,
  releaseUrl: null,
  publishedAt: null,
  checkedAt: new Date().toISOString(),
};

/** A run in flight: resolving, or downloading with the percentage the installer reported. */
const RUNNING = {
  state: "running",
  targetVersion: "9.9.9",
  phase: "downloading",
  percent: 42,
  output: "",
};

/** The same run, finished: the release is installed and waits for the restart. */
const DONE_UPDATED = {
  state: "done",
  targetVersion: "9.9.9",
  output: "",
  result: { status: "updated", output: "", needsRestart: true },
};

/** Finished without installing anything: this server was not launched through the CLI. */
const DONE_UNSUPPORTED = {
  state: "done",
  targetVersion: "9.9.9",
  output: "",
  result: {
    status: "unsupported",
    reason: "not_launched_via_cli",
    output: "",
    needsRestart: false,
  },
};

/**
 * Sign in as the seeded administrator (the job routes are admin-only), give the Project a model —
 * the onboarding overlay ("尚未配置模型") covers the page without one — and answer the browser's
 * update check with the release above. Returns the check stub's log, so a test can tell a real
 * request from a control that was not pressed.
 *
 * The model is a `custom` entry pointing nowhere on purpose: this spec never sends a message, and
 * the overlay only asks whether the Project has one.
 */
async function ready(page, answer = OFFERED) {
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
          apiKey: "sk-unused",
          baseUrl: "http://127.0.0.1:9",
          contextWindow: 200000,
        },
      ],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
  const seen = [];
  await page.route("**/api/version/update-check*", async (route) => {
    seen.push(new URL(route.request().url()).searchParams.has("force") ? "forced" : "passive");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(answer),
    });
  });
  return seen;
}

/**
 * Answer the job's status reads with `current()` — the page adopts a RUNNING run on load, then
 * polls it once a second, which is how the row moves on to the next state. `POST` is never
 * stubbed: it falls back to the server, which is exactly the "nothing was started from here" claim.
 */
async function stubJob(page, current) {
  await page.route("**/api/version/update", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(current()),
    });
  });
}

/** The account menu, opened the way a person opens it (as chat.spec: the last match is the account). */
async function openUserMenu(page) {
  await page.goto("/");
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
}

/** The running version the row carries on its right, read from the same endpoint the app reads. */
async function runningVersion(page) {
  const res = await page.request.get(`${BASE}/api/version`);
  expect(res.ok(), "version").toBeTruthy();
  return (await res.json()).version;
}

test("an offered release is named on the row with its dot, and opening it checks nothing again", async ({
  page,
}) => {
  const checks = await ready(page);
  await openUserMenu(page);

  const row = page.getByRole("menuitem", { name: /新版本 v9\.9\.9 可用/ });
  await expect(row).toBeVisible();
  // The chip on the right is where the reader is now — an offer is only meaningful against it.
  await expect(row).toContainText(`v${await runningVersion(page)}`);
  // The dot is the "something waits for you" mark; a spinner would claim something is moving.
  expect(await row.locator(".bg-accent").count()).toBe(1);
  expect(await row.locator('svg[data-live="spinner"]').count()).toBe(0);

  // Any state opens the modal — the row is an entry, never the action itself.
  await row.click();
  await expect(page.getByRole("dialog", { name: "软件更新" })).toBeVisible();
  // The page read the release once; a row that already knows one must not re-ask on the way in
  // (that rule is `opensWithCheck`, and a refused re-check would replace the offer with nothing).
  expect(checks).toContain("passive");
  expect(checks).not.toContain("forced");
});

test("a download running in the background is named with its percentage, and its end asks for the restart", async ({
  page,
}) => {
  await ready(page, UP_TO_DATE);
  let job = RUNNING;
  await stubJob(page, () => job);
  await openUserMenu(page);

  // The run outranks the lookup: with an install in flight there is nothing left to offer.
  const running = page.getByRole("menuitem", { name: /正在下载 v9\.9\.9 42%/ });
  await expect(running).toBeVisible();
  expect(await running.locator('svg[data-live="spinner"]').count()).toBe(1);
  // Busy, not waiting for the user: the dot belongs to the offer and to the restart only.
  expect(await running.locator(".bg-accent").count()).toBe(0);

  // The run ends while the menu is open and the modal is closed: the row moves to the restart, and
  // the outcome is announced where the flow announces things it finished on its own.
  job = DONE_UPDATED;
  const landed = page.getByRole("menuitem", { name: /重启以更新到 v9\.9\.9/ });
  await expect(landed).toBeVisible({ timeout: 15_000 });
  expect(await landed.locator(".bg-accent").count()).toBe(1);
  expect(await landed.locator('svg[data-live="spinner"]').count()).toBe(0);
  await expect(page.getByRole("region", { name: "通知" })).toContainText(
    "v9.9.9 已就绪，可重启更新",
  );
});

test("an install this backend cannot perform says so on the row, and still opens the modal", async ({
  page,
}) => {
  await ready(page, UP_TO_DATE);
  let job = { ...RUNNING, percent: null, phase: "resolving" };
  await stubJob(page, () => job);
  await openUserMenu(page);

  // Without a percentage the row says it is downloading and leaves the "…" — never a 0%.
  await expect(page.getByRole("menuitem", { name: /正在下载 v9\.9\.9…/ })).toBeVisible();

  job = DONE_UNSUPPORTED;
  const refused = page.getByRole("menuitem", { name: /无法在线更新/ });
  await expect(refused).toBeVisible({ timeout: 15_000 });
  // Nothing waits for the user and nothing moves: this install simply has no way to do it.
  expect(await refused.locator(".bg-accent").count()).toBe(0);
  expect(await refused.locator('svg[data-live="spinner"]').count()).toBe(0);

  // Still an entry: the modal is where the flow says why, and that sentence is the reason the row
  // refuses to do it by itself.
  await refused.click();
  const modal = page.getByRole("dialog", { name: "软件更新" });
  await expect(modal).toBeVisible();
  await expect(
    modal.getByText("当前服务不是通过 penguin web 或 penguin server 启动的，无法从这里更新"),
  ).toBeVisible();
});
