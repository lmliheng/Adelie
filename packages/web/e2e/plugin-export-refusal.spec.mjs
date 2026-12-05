/**
 * Regression: a user plugin's "导出插件" that the download refused leaves its reason under the card
 * that asked, instead of only in a notification that dismisses itself after six seconds.
 *
 * The third of this family, after the Skills tab's rows (7.101, `skill-export-refusal.spec.mjs`)
 * and the Hooks tab's (7.103, `hook-export-refusal.spec.mjs`): all three export through the same
 * shared archive download (`agents/archive-download.ts`), so all three fail the same way — a plain
 * fetch of the directory, nothing written on the server, no client state moving. A refusal
 * therefore leaves the card, the plugin and the same button on screen, and that is exactly where
 * the reason belongs (7.19's rule); before this, `exportPlugin` answered with a toast that
 * dismissed itself over the list, and a reader who had looked away had no zip file and nothing
 * saying why.
 *
 * The card is a real user plugin: this spec writes one directory into the served data root's
 * `<data root>/plugins` (core's `userPluginsDir`), which the running server reads on every
 * request — so the library listing, the card, its user badge and the retry's archive are the real
 * application's, while only the refused download is taken over (`page.route`).
 */
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

/** run.sh exports the served data root; the user plugin directory sits in it. */
const HOME = process.env.ADELIE_HOME;
if (!HOME) throw new Error("ADELIE_HOME is not set — the runner exports the served data root");

/** The plugin under test: a user plugin (the only kind that has an export button). */
const PLUGIN = "probe-export-plugin";
const VERSION = "2026.12.05.1";

/** The refused archive: its code's own localized sentence is what the card has to draw. */
const REFUSAL = { code: "internal", message: "the archive could not be read" };
/** S.errors.byCode.internal — the copy that code stands for in a zh-CN interface. */
const REASON = "服务器内部错误，请稍后重试。";
/** S.plugins.exportRefused(PLUGIN, REASON). */
const SENTENCE = `插件 ${PLUGIN} 没有导出成 zip，导出只是读取，它的文件没有被改动：${REASON}`;

/**
 * The user plugin, written where the server reads the library from: a manifest plus one skill, so
 * the card is a plugin the page can offer — and so the retry's archive really comes back.
 */
function writeUserPlugin() {
  const dir = path.join(HOME, "plugins", PLUGIN);
  const skill = path.join(dir, "skills", "probe-skill");
  fs.mkdirSync(skill, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "plugin.json"),
    `${JSON.stringify(
      { description: "A probe plugin.", description_zh: "一个探针插件。", version: VERSION },
      null,
      2,
    )}\n`,
  );
  fs.writeFileSync(
    path.join(skill, "SKILL.md"),
    [
      "---",
      "name: probe-skill",
      "description: A probe skill.",
      "---",
      "",
      "A probe skill.",
      "",
    ].join("\n"),
  );
}

test.beforeAll(() => writeUserPlugin());
/** The directory is this spec's own: the data root is shared, and a leftover card would be
 * another spec's surprise. */
test.afterAll(() =>
  fs.rmSync(path.join(HOME, "plugins", PLUGIN), { recursive: true, force: true }),
);

/** The card's own export button (its accessible name is the verb plus the plugin's name). */
const exportButton = (page) =>
  page.getByRole("button", { name: `导出插件 ${PLUGIN}`, exact: true });

/** The reason line under that card. */
const refusalLine = (page) => page.getByTestId("export-refusal");

/** The notification region: a refusal must not be announced there (that is the old toast). */
const notifications = (page) => page.getByRole("region", { name: "通知" });

/** The card itself — the container the button lives in — for "nothing else changed". */
const card = (page) => exportButton(page).locator("xpath=../../..");

/** A card's text as its non-blank lines: layout gaps are not something a refusal may change. */
const lines = (text) => text.split("\n").filter((line) => line.trim() !== "");

/**
 * Take over the archive download: every GET is kept in `seen`, and while `state.refuse` is set it
 * is answered with the server's refusal instead of reaching the real route (which, once the flag
 * is flipped, serves the plugin's real zip).
 */
async function interceptExport(page, state) {
  await page.route("**/api/plugins/*/archive", async (route) => {
    state.seen.push(new URL(route.request().url()).pathname.split("/").at(-2));
    if (!state.refuse) return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: REFUSAL }),
    });
  });
}

/** The plugins page with the library read and the card on screen. */
async function openPlugins(page) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto("/plugins");
  // Typing in the search box unfolds both lists (a pick or a keyword means the reader is looking
  // for one thing), so the card is laid out whichever list it belongs to.
  await page.getByRole("searchbox", { name: "搜索插件" }).fill(PLUGIN);
  await expect(exportButton(page)).toBeVisible();
  // The card's install state is a second read of its own; wait for it, so "nothing changed" is
  // measured against a settled card rather than against one still filling that line in.
  await expect(card(page)).toContainText("未安装");
}

test("a refused export keeps its reason under the card, and nothing else changes", async ({
  page,
}) => {
  await openPlugins(page);

  const before = await card(page).innerText();
  const cards = await page.locator(".rounded-md.p-4").count();
  await expect(refusalLine(page)).toHaveCount(0);

  const state = { seen: [], refuse: true };
  await interceptExport(page, state);
  await exportButton(page).click();

  // The reason is in the card that asked, and it is not a toast: the notification region holds no
  // dismissible button, and the card reads exactly as it did before the attempt plus one line.
  await expect(refusalLine(page)).toHaveCount(1);
  await expect(refusalLine(page)).toHaveText(SENTENCE);
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(lines(await card(page).innerText())).toEqual([...lines(before), SENTENCE]);
  expect(state.seen).toEqual([PLUGIN]);

  // One card, one sentence: no other card grew one, and the list is the same list.
  await expect(page.getByTestId("export-refusal")).toHaveCount(1);
  expect(await page.locator(".rounded-md.p-4").count()).toBe(cards);

  // Six seconds is where the old toast gave up; the sentence is still there.
  await page.waitForTimeout(7000);
  await expect(refusalLine(page)).toHaveCount(1);

  // Nothing was exported and nothing was touched: the card is still on the page with its button.
  await expect(exportButton(page)).toBeVisible();
});

test("the retry after a refused export lands, and only a new attempt clears the reason", async ({
  page,
}) => {
  await openPlugins(page);

  const state = { seen: [], refuse: true };
  await interceptExport(page, state);
  await exportButton(page).click();
  await expect(refusalLine(page)).toHaveCount(1);
  expect(state.seen).toEqual([PLUGIN]);

  // The retry is the same button; this time the real route rebuilds the archive from the library
  // and hands it to the browser as a download. The sentence goes with the attempt that made it.
  state.refuse = false;
  const download = page.waitForEvent("download");
  await exportButton(page).click();
  await expect(refusalLine(page)).toHaveCount(0);
  expect(state.seen).toEqual([PLUGIN, PLUGIN]);
  const file = await download;
  expect(file.suggestedFilename()).toBe(`${PLUGIN}-v${VERSION}.zip`);

  // An export only reads: the plugin is still on the page, still exportable.
  await expect(exportButton(page)).toBeVisible();
});
