/**
 * The Harness history overlay's reads say why in the app's words.
 *
 * The overlay (command palette → Harness 历史) is three reads: this root's version list, the
 * diff between two recorded interface tables, and one version's whole module tree. Each drew a
 * refusal as the server wrote it — `err.message` — so a Chinese screen printed `Internal server
 * error` (the server's messages are English-only; `lib/api-error.ts` says text comes from the
 * error's code). This package's vitest has no DOM, so nothing else would turn red if a line went
 * back to the raw message.
 *
 * Every read here is answered by `page.route` from a fixture, since an empty data root has no
 * history to refuse; the page, the palette and the overlay are the real ones.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;

/** S.errors.byCode.internal — the app's words for the code the refusal carries. */
const REASON = "服务器内部错误，请稍后重试。";
/** The refusal as the server would answer: English on the wire, never shown as it is. */
const RAW = "RAW ENGLISH SERVER MESSAGE";
const REFUSAL = { error: { code: "internal", message: RAW } };

/** Two recorded versions, both with a table, so the diff and the tree both have something to ask for. */
const HISTORY = {
  current: null,
  entries: [
    {
      id: "probe-2",
      rollbackable: true,
      source: { repo: "adelie-e2e", revision: "2222222" },
      pushedAt: "2026-12-14T00:00:00.000Z",
      bundles: { platform: "store/platform/2.mjs", cli: null, web: null },
      ifaces: { hash: "probe-hash-2", nodes: 1, interfaces: 1, types: 0 },
    },
    {
      id: "probe-1",
      rollbackable: false,
      source: null,
      pushedAt: null,
      bundles: { platform: "store/platform/1.mjs", cli: null, web: null },
      ifaces: { hash: "probe-hash-1", nodes: 1, interfaces: 1, types: 0 },
    },
  ],
  lastRollback: null,
};

/** A diff that changed nothing: the changes view has nothing to draw, so it stays quiet. */
const EMPTY_DIFF = {
  modules: [],
  ifaces: [],
  types: { added: 0, removed: 0, changed: 0 },
};

const json = (route, body) =>
  route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

const refuse = (route) =>
  route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify(REFUSAL) });

/** Opens the overlay the way a person does: the palette, then its one action. */
async function openHistory(page) {
  await page.goto("/agents");
  // The chord finds no handler until the app has mounted the palette; the page's own heading is
  // that sign, and pressing before it lands is a key nobody hears.
  await expect(page.getByRole("heading", { name: "Agents", exact: true })).toBeVisible();
  await page.keyboard.press("Control+Alt+KeyP");
  const palette = page.getByRole("dialog", { name: "命令面板" });
  await expect(palette).toBeVisible();
  await palette.getByRole("button", { name: "Harness 历史", exact: true }).click();
  const overlay = page.getByRole("dialog", { name: "Harness 历史" });
  await expect(overlay).toBeVisible();
  return overlay;
}

/**
 * The page's console errors, minus the ones this fixture asked for: a 500 on
 * `/api/version/history…` is the refusal under test, and the browser logs it as a load failure.
 */
function watchConsole(page) {
  const errors = [];
  const pageErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push({ text: msg.text(), url: msg.location()?.url ?? "" });
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  return {
    unexpected: () =>
      errors.filter(({ text, url }) => {
        const status = /status of (\d{3})/.exec(text)?.[1];
        return !(status === "500" && url.includes("/api/version/history"));
      }),
    pageErrors,
  };
}

test("a refused history read says why in the app's words", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const console_ = watchConsole(page);
  await page.route("**/api/version/history", refuse);

  const overlay = await openHistory(page);
  await expect(overlay.getByText(REASON)).toBeVisible();
  await expect(overlay.getByText(RAW)).toHaveCount(0);
  expect(console_.unexpected()).toEqual([]);
  expect(console_.pageErrors).toEqual([]);
});

test("a refused diff says why under the version's changes", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const console_ = watchConsole(page);
  await page.route("**/api/version/history", (route) =>
    route.request().url().endsWith("/api/version/history")
      ? json(route, HISTORY)
      : route.fallback(),
  );
  await page.route("**/api/version/history/diff?*", refuse);

  const overlay = await openHistory(page);
  // The list loaded (the entry is real), so what the sentence replaces is the diff's own error.
  await expect(overlay.getByRole("heading", { level: 2 })).toHaveText("2222222");
  await expect(overlay.getByText(REASON)).toBeVisible();
  await expect(overlay.getByText(RAW)).toHaveCount(0);
  expect(console_.unexpected()).toEqual([]);
  expect(console_.pageErrors).toEqual([]);
});

test("a refused module table says why where the tree would be", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const console_ = watchConsole(page);
  await page.route("**/api/version/history", (route) =>
    route.request().url().endsWith("/api/version/history")
      ? json(route, HISTORY)
      : route.fallback(),
  );
  await page.route("**/api/version/history/diff?*", (route) => json(route, EMPTY_DIFF));
  await page.route("**/api/version/history/ifaces/*", refuse);

  const overlay = await openHistory(page);
  await overlay.getByRole("button", { name: "模块树", exact: true }).click();
  await expect(overlay.getByText(REASON)).toBeVisible();
  await expect(overlay.getByText(RAW)).toHaveCount(0);
  expect(console_.unexpected()).toEqual([]);
  expect(console_.pageErrors).toEqual([]);
});
