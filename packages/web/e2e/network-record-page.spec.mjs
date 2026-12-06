/**
 * The Network record page of Settings, end to end: what the conversation's "网络" panel keeps,
 * how it reads, and the two things one does with the record as a whole (export it, clear it).
 *
 * Every row here is a browser preference (`localStorage["penguin.netLog"]`, read by
 * `api/net-log.ts`), and the rules behind them — masking, the ring, the export document — have
 * node-only unit tests (`network-panel.test.ts`). What none of them sees is the page being
 * operated: this package's vitest has no DOM, so a segmented control that wrote storage without
 * telling the recorder, a toggle that only moved its own handle, a summary that never counts the
 * next request, an export that writes nothing (or a file the summary does not match), a 清空
 * that leaves the buttons live, or a 响应体 switch that keeps bodies anyway would all stay green.
 *
 * Three tests hold what a reader acts on:
 * 1. the defaults the page opens with, and a change (ring size, the three switches) is the next
 *    load's starting point — asserted through storage, not inferred from the handle;
 * 2. 本次记录 sums the requests this page really sent, 导出 JSON writes a file whose entries are
 *    exactly those, 清空 empties the record and disables both buttons — and the next request
 *    (opening 应用信息, which reads `GET /api/version` once per mount) lands in the summary again;
 * 3. 响应体 off means the next request keeps no bodies, and turning it back on means it does —
 *    read from the exported document, which is the same record the panel draws.
 *
 * The accounts are unique to the run, so a rerun on one data root starts with nothing stored.
 */

import fs from "node:fs";
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId() {
  return `nrp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/**
 * Sign in as a fresh account, give its Project a model (the onboarding overlay covers the shell
 * without one), and land on the chat shell the account row lives in.
 */
async function ready(page, userId) {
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
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
}

/** The account menu, then 设置 — the way a person opens this dialog. */
async function openSettings(page, accountName) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  return settings;
}

/** …then 网络记录, the page this spec is about. */
async function openNetwork(page, accountName) {
  const settings = await openSettings(page, accountName);
  await settings.getByRole("button", { name: "网络记录", exact: true }).click();
  return settings;
}

/** The stored preferences exactly as the recorder wrote them, or null while nothing is stored. */
async function storedPrefs(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("penguin.netLog");
    return raw === null ? null : JSON.parse(raw);
  });
}

/**
 * One preference row, found by the title it draws. `hasText` rather than an inner locator: the
 * `has` option is re-rooted inside each candidate, so a locator that already names the dialog
 * matches nothing under a row.
 */
function prefRow(settings, label) {
  return settings.locator(".ui-field").filter({ hasText: label });
}

/** A segmented option inside the row titled `label`. */
function segmentButton(settings, label, option) {
  return prefRow(settings, label).getByRole("button", { name: option, exact: true });
}

/** The 本次记录 line ("N 请求 · M 模型调用 · SIZE"), the one place the page counts itself. */
function summaryLine(settings) {
  return settings.getByText(/^\d+ 请求 · \d+ 模型调用 · \S+$/);
}

/** The request count the summary prints right now. */
async function recordedCount(settings) {
  const text = await summaryLine(settings).innerText();
  const match = /^(\d+) 请求 ·/.exec(text);
  expect(match, `summary reads "${text}"`).not.toBeNull();
  return Number(match[1]);
}

/** Clicks 导出 JSON and parses the downloaded document. */
async function exportRecord(page, settings) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    settings.getByRole("button", { name: "导出 JSON", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^adelie-network-.*\.json$/);
  const path = await download.path();
  expect(path, "download path").not.toBeNull();
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

/** 清空, then the empty record the page must draw. */
async function clearRecord(page, settings) {
  await settings.getByRole("button", { name: "清空", exact: true }).click();
  await expect(summaryLine(settings)).toHaveText("0 请求 · 0 模型调用 · 0B");
  await expect(settings.getByRole("button", { name: "导出 JSON", exact: true })).toBeDisabled();
  await expect(settings.getByRole("button", { name: "清空", exact: true })).toBeDisabled();
}

/**
 * The one request 应用信息 makes per mount: open it, wait for its read to land, come back. The
 * page reads `GET /api/version` when it mounts (about-section.tsx), which is how a deterministic
 * request can be sent from the page without a model or a chat turn.
 */
async function aboutRoundTrip(settings) {
  await settings.getByRole("button", { name: "应用信息", exact: true }).click();
  // The page draws its rows only after the read; the version row is the first one.
  await expect(settings.getByText("版本", { exact: true })).toBeVisible();
  await settings.getByRole("button", { name: "网络记录", exact: true }).click();
}

test("the page opens on the defaults, and a change is the next load's starting point", async ({
  page,
}) => {
  const userId = freshUserId();
  await ready(page, userId);
  const settings = await openNetwork(page, userId);

  // Nothing has been changed yet: the defaults are the ones the recorder itself uses.
  expect(await storedPrefs(page)).toBeNull();
  await expect(segmentButton(settings, "保留条数", "300")).toHaveAttribute("aria-pressed", "true");
  await expect(settings.getByRole("switch", { name: "响应体", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(
    settings.getByRole("switch", { name: "在助手消息下显示请求行", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    settings.getByRole("switch", { name: "慢请求高亮（> 2 秒）", exact: true }),
  ).toHaveAttribute("aria-checked", "true");

  // The banner is the page's own promise about where the record lives.
  await expect(
    settings.getByText(/只保存在当前页面内存里，刷新即清空，不会上传到任何地方/),
  ).toBeVisible();

  // The masking rules are facts, not switches: every name is a chip, and the page carries no
  // switch of its own beyond the three above (masking is always on by design).
  await expect(settings.getByRole("switch")).toHaveCount(3);
  for (const chip of ["authorization", "cookie", "set-cookie", "x-api-key", "*token*"]) {
    await expect(settings.getByText(chip, { exact: true })).toBeVisible();
  }
  await expect(
    settings.getByText("Authorization: ••••••••••••••••a3f9", { exact: true }),
  ).toBeVisible();

  // A ring size is stored the moment it is picked.
  await segmentButton(settings, "保留条数", "100").click();
  await expect(segmentButton(settings, "保留条数", "100")).toHaveAttribute("aria-pressed", "true");
  expect(await storedPrefs(page)).toMatchObject({ capacity: 100 });

  // Each switch stores its own half, so the document is asserted whole.
  await settings.getByRole("switch", { name: "响应体", exact: true }).click();
  await settings.getByRole("switch", { name: "在助手消息下显示请求行", exact: true }).click();
  await settings.getByRole("switch", { name: "慢请求高亮（> 2 秒）", exact: true }).click();
  expect(await storedPrefs(page)).toEqual({
    capacity: 100,
    inlineRow: false,
    slowHighlight: false,
    recordBody: false,
  });

  // The next load starts where this one left off, on both the page and the recorder's storage.
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  const reopened = await openNetwork(page, userId);
  await expect(segmentButton(reopened, "保留条数", "100")).toHaveAttribute("aria-pressed", "true");
  for (const name of ["响应体", "在助手消息下显示请求行", "慢请求高亮（> 2 秒）"]) {
    await expect(reopened.getByRole("switch", { name, exact: true })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  }
  expect(await storedPrefs(page)).toEqual({
    capacity: 100,
    inlineRow: false,
    slowHighlight: false,
    recordBody: false,
  });
});

test("本次记录 counts what this page sent, the export holds the same entries, 清空 empties it, and the next request lands again", async ({
  page,
}) => {
  const userId = freshUserId();
  await ready(page, userId);
  const settings = await openNetwork(page, userId);

  // Loading the shell and this dialog went through the API layer's own door, so the record is
  // not empty — the buttons are live from the first look.
  const count = await recordedCount(settings);
  expect(count, "the page's own requests are recorded").toBeGreaterThan(0);
  await expect(settings.getByRole("button", { name: "导出 JSON", exact: true })).toBeEnabled();
  await expect(settings.getByRole("button", { name: "清空", exact: true })).toBeEnabled();

  // The file is the record the page counts — not a re-read that could have grown in between.
  const doc = await exportRecord(page, settings);
  expect(doc.note).toContain("masked on export");
  expect(doc.entries).toHaveLength(count);
  for (const entry of doc.entries) {
    expect(entry.path).toMatch(/^\/api\//);
    expect(entry.requestId).toEqual(expect.any(String));
  }

  // 清空 empties the page's own record and leaves nothing to export.
  await clearRecord(page, settings);
  expect(await storedPrefs(page)).toBeNull(); // clearing the record is not a preference write

  // One more request from this page lands in the summary again — the same record the dock panel
  // draws, not a second count kept on this page.
  await aboutRoundTrip(settings);
  expect(await recordedCount(settings)).toBeGreaterThanOrEqual(1);
  const next = await exportRecord(page, settings);
  const version = next.entries.filter((entry) => entry.path === "/api/version");
  expect(version).toHaveLength(1);
  expect(version[0].requestBody).toBeNull();
  expect(JSON.parse(version[0].responseBody).version).toEqual(expect.any(String));
});

test("响应体 off keeps no bodies on the next request, and turning it back on keeps them", async ({
  page,
}) => {
  const userId = freshUserId();
  await ready(page, userId);
  const settings = await openNetwork(page, userId);

  // Off, then empty, so nothing already in the ring can answer for the next request.
  await settings.getByRole("switch", { name: "响应体", exact: true }).click();
  await expect(settings.getByRole("switch", { name: "响应体", exact: true })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await clearRecord(page, settings);

  await aboutRoundTrip(settings);
  const without = await exportRecord(page, settings);
  const firstVersion = without.entries.filter((entry) => entry.path === "/api/version");
  expect(firstVersion).toHaveLength(1);
  expect(firstVersion[0].responseBody).toBeNull();
  expect(firstVersion[0].requestBody).toBeNull();
  expect(firstVersion[0].responseBytes).toBe(0);

  // Back on, empty again: the same request now keeps its body in the same document.
  await settings.getByRole("switch", { name: "响应体", exact: true }).click();
  await expect(settings.getByRole("switch", { name: "响应体", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await clearRecord(page, settings);

  await aboutRoundTrip(settings);
  const withBodies = await exportRecord(page, settings);
  const secondVersion = withBodies.entries.filter((entry) => entry.path === "/api/version");
  expect(secondVersion).toHaveLength(1);
  expect(secondVersion[0].responseBody).not.toBeNull();
  expect(JSON.parse(secondVersion[0].responseBody).version).toEqual(expect.any(String));
  expect(secondVersion[0].responseBytes).toBeGreaterThan(0);
});
