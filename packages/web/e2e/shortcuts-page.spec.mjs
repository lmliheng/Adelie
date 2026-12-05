/**
 * The Shortcuts page of Settings, end to end: rebinding a command by pressing the keys, the two
 * ways out of a recording (Escape, Backspace), a same-chord clash, and "Reset all".
 *
 * The rules around this page all have node-only unit tests (`shortcuts-recorder.test.ts`,
 * `shortcuts-conflicts.test.ts`, `shortcuts-store.test.ts`, and `shortcuts-section.test.ts` on
 * static markup), and the three refusal specs cover what the page says when a read or a write is
 * refused. What none of them sees is the page being operated: this package's vitest has no DOM,
 * so a recorder whose window listener never receives the keys, a preview that stays behind after
 * Escape, an unbind that writes the old chord back, a hint that never draws because conflicts are
 * computed once, or a "Reset all" that resets without the confirm its own count calls for would
 * all stay green.
 *
 * Three tests hold what a reader acts on:
 * 1. a rebind applies at once — the row, the browser mirror and the account's prefs — survives a
 *    reload, and the new chord is the one that actually fires (the old one no longer does);
 * 2. Escape cancels without closing the dialog, a bare key is refused with its reason, Backspace
 *    unbinds, and the row's own reset brings the default back;
 * 3. two commands on one chord are named on both rows, and "Reset all" resets directly while one
 *    row is overridden but asks first once there are two.
 *
 * The accounts are unique to the run, so a rerun on one data root starts with nothing stored.
 */

import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId() {
  return `scp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/**
 * Sign in as a fresh account, give its Project a model (the onboarding overlay covers the shell
 * without one), rename the Project (it is auto-named after the account, which would read the same
 * as the account row), and land on the chat shell.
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
  const renamed = await page.request.patch(`${BASE}/api/projects/${projectId}`, {
    data: { name: "Probe Project" },
  });
  expect(renamed.ok(), "rename project").toBeTruthy();
  await page.goto(`${BASE}/chat`);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
}

/** The account menu, then 设置, then 快捷键 — the way a person opens this page. */
async function openShortcuts(page, accountName) {
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "快捷键", exact: true }).click();
  return settings;
}

/**
 * One command's row, reached from the exact name it draws: the row is the nearest ancestor that
 * lays itself out as the row (the command's own `<div>` is the one beside the controls).
 */
function row(settings, command) {
  return settings
    .getByText(command, { exact: true })
    .locator("xpath=ancestor::div[contains(@class,'justify-between')][1]");
}

/**
 * The row's control that shows (and records) its chord: the one button in the row carrying
 * `aria-pressed`, which the recorder flips while it owns the keyboard.
 */
function recorder(settings, command) {
  return row(settings, command).locator("button[aria-pressed]");
}

/** The chord as the row draws it, without the markup's line breaks around each `+`. */
async function chordText(settings, command) {
  return (await recorder(settings, command).innerText()).replace(/\s+/g, "");
}

/** The row's own reset, drawn only while the command is overridden. */
function rowReset(settings, command) {
  return row(settings, command).getByRole("button", { name: `恢复默认: ${command}` });
}

/** The browser mirror of the account's overrides, parsed, or null while nothing is stored. */
async function mirror(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("penguin.keybindings");
    return raw === null ? null : JSON.parse(raw);
  });
}

/** The account's copy of the same document, as the prefs route reports it. */
async function accountKeybindings(page) {
  const prefs = await (await page.request.get(`${BASE}/api/me/prefs`)).json();
  return prefs.prefs.keybindings ?? null;
}

/** Record `chord` on a command: click its control, press the keys, wait for the recorder to let go. */
async function record(settings, command, chord) {
  const rec = recorder(settings, command);
  await rec.click();
  await expect(rec).toHaveAttribute("aria-pressed", "true");
  await rec.press(chord);
  await expect(rec).toHaveAttribute("aria-pressed", "false");
  return rec;
}

/**
 * Collect the page's console errors. The app's own poll touches `/api/projects/…/machines`, which
 * answers 403 to anyone but an administrator — the normal behaviour for this account — so that is
 * recognised by status and path and everything else fails.
 */
function watchConsole(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    errors.push({ text: msg.text(), url: msg.location()?.url ?? "" });
  });
  return {
    unexpected: () =>
      errors.filter(({ text, url }) => {
        const status = /status of (\d{3})/.exec(text)?.[1];
        return !(status === "403" && url.includes("/machines"));
      }),
  };
}

test("a rebind reaches the row, the mirror and the account at once, survives a reload, and the new chord fires", async ({
  page,
}) => {
  const console_ = watchConsole(page);
  const userId = freshUserId();
  await ready(page, userId);

  const settings = await openShortcuts(page, userId);
  const palette = recorder(settings, "命令面板");
  // The registry's default for this platform, and nothing to reset while it is the default.
  await expect.poll(() => chordText(settings, "命令面板")).toBe("Ctrl+Alt+P");
  await expect(rowReset(settings, "命令面板")).toHaveCount(0);

  // Recording says what it is doing, and what the two bare keys do while it holds the keyboard.
  await palette.click();
  await expect(palette).toHaveAttribute("aria-pressed", "true");
  await expect(palette).toHaveText("按下新的快捷键…");
  await expect(settings.getByText("Esc 取消 · Backspace 清除")).toBeVisible();
  await palette.press("Control+Alt+KeyK");
  await expect(palette).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => chordText(settings, "命令面板")).toBe("Ctrl+Alt+K");
  // The row now differs from its default, so it carries the reset.
  await expect(rowReset(settings, "命令面板")).toBeVisible();

  // Both copies are written: the browser mirror first (that is what the row reads), the account's
  // prefs after. Control is Mod on this platform, so the stored chord is spelled `Mod+Alt+KeyK`.
  await expect
    .poll(async () => (await mirror(page))?.linux?.["palette.toggle"])
    .toBe("Mod+Alt+KeyK");
  await expect
    .poll(async () => (await accountKeybindings(page))?.linux?.["palette.toggle"])
    .toBe("Mod+Alt+KeyK");

  // The next load starts from the account's copy again.
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  await page.keyboard.press("Control+Alt+KeyK");
  const commandPalette = page.getByRole("dialog", { name: "命令面板" });
  await expect(commandPalette).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(commandPalette).toHaveCount(0);
  // The old chord no longer means anything here.
  await page.keyboard.press("Control+Alt+KeyP");
  await expect(commandPalette).toHaveCount(0);

  const reopened = await openShortcuts(page, userId);
  await expect.poll(() => chordText(reopened, "命令面板")).toBe("Ctrl+Alt+K");
  expect(console_.unexpected()).toEqual([]);
});

test("Escape cancels the recording, a bare key is refused with its reason, Backspace unbinds, and the row's reset restores the default", async ({
  page,
}) => {
  const console_ = watchConsole(page);
  const userId = freshUserId();
  await ready(page, userId);

  const settings = await openShortcuts(page, userId);
  const search = recorder(settings, "搜索会话");

  // Escape leaves the recording without committing, and without closing the settings dialog —
  // the recorder owns the keyboard through a capture listener for exactly that reason.
  await search.click();
  await expect(search).toHaveAttribute("aria-pressed", "true");
  await search.press("Escape");
  await expect(search).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => chordText(settings, "搜索会话")).toBe("Ctrl+Alt+S");
  await expect(settings).toBeVisible();
  expect(await mirror(page)).toBeNull();

  // A bare letter would steal typing from every input, so it is refused with the reason and the
  // recording stays open for another try.
  await search.click();
  await search.press("a");
  await expect(search).toHaveAttribute("aria-pressed", "true");
  await expect(
    settings.getByText(
      "需要配合 Ctrl 或 Alt（macOS 为 ⌘ 或 ⌃），Shift 只能与它们一起使用；或使用 F 键",
    ),
  ).toBeVisible();
  await expect(search).toHaveText("按下新的快捷键…");

  // Backspace alone unbinds; the row says so, and the document carries an explicit null.
  await search.press("Backspace");
  await expect(search).toHaveAttribute("aria-pressed", "false");
  await expect(search).toHaveText("未设置");
  await expect.poll(async () => (await mirror(page))?.linux).toEqual({ "sessions.search": null });
  await expect
    .poll(async () => (await accountKeybindings(page))?.linux)
    .toEqual({ "sessions.search": null });

  // The unbind outlives the page, and the row's own reset brings the default back — which drops
  // the override instead of storing the default as one.
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  const reopened = await openShortcuts(page, userId);
  await expect(recorder(reopened, "搜索会话")).toHaveText("未设置");
  await rowReset(reopened, "搜索会话").click();
  await expect.poll(() => chordText(reopened, "搜索会话")).toBe("Ctrl+Alt+S");
  await expect(rowReset(reopened, "搜索会话")).toHaveCount(0);
  await expect.poll(async () => (await mirror(page))?.linux).toBeUndefined();
  expect(console_.unexpected()).toEqual([]);
});

test("two commands on one chord are named on both rows, and Reset all resets directly with one edit but asks with two", async ({
  page,
}) => {
  const console_ = watchConsole(page);
  const userId = freshUserId();
  await ready(page, userId);

  const settings = await openShortcuts(page, userId);

  // Put 搜索会话 on the palette's own default chord. Neither command was overridden before, so
  // only the second edit is an override — and the clash is reported from both sides.
  await record(settings, "搜索会话", "Control+Alt+KeyP");
  await expect.poll(() => chordText(settings, "搜索会话")).toBe("Ctrl+Alt+P");
  await expect(
    row(settings, "命令面板").getByText("与「搜索会话」使用同一个快捷键，只有排在前面的生效", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    row(settings, "搜索会话").getByText("与「命令面板」使用同一个快捷键，只有排在前面的生效", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(rowReset(settings, "命令面板")).toHaveCount(0);
  await expect(rowReset(settings, "搜索会话")).toBeVisible();

  const resetAll = settings.getByRole("button", { name: "全部恢复默认", exact: true });
  // One override is not worth a question: the click is the confirmation.
  await resetAll.click();
  await expect(page.getByRole("dialog", { name: "全部恢复默认" })).toHaveCount(0);
  await expect.poll(() => chordText(settings, "搜索会话")).toBe("Ctrl+Alt+S");
  await expect(settings.getByText("使用同一个快捷键", { exact: false })).toHaveCount(0);
  await expect(resetAll).toBeDisabled();
  await expect.poll(async () => (await mirror(page))?.linux).toBeUndefined();

  // Two edits are: a cancel keeps both, and the same count is what the card asks about.
  await record(settings, "命令面板", "Control+Alt+KeyU");
  await record(settings, "新建对话", "Control+Alt+KeyJ");
  await expect(resetAll).toBeEnabled();
  await resetAll.click();
  const card = page.getByRole("dialog", { name: "全部恢复默认" });
  await expect(card).toBeVisible();
  await expect(card.getByText("将 2 条快捷键恢复为默认值？")).toBeVisible();
  await card.getByRole("button", { name: "取消", exact: true }).click();
  await expect(card).toHaveCount(0);
  await expect.poll(() => chordText(settings, "命令面板")).toBe("Ctrl+Alt+U");
  await expect.poll(() => chordText(settings, "新建对话")).toBe("Ctrl+Alt+J");

  await resetAll.click();
  const again = page.getByRole("dialog", { name: "全部恢复默认" });
  await expect(again).toBeVisible();
  await again.getByRole("button", { name: "全部恢复默认", exact: true }).click();
  await expect(again).toHaveCount(0);
  await expect.poll(() => chordText(settings, "命令面板")).toBe("Ctrl+Alt+P");
  await expect.poll(() => chordText(settings, "新建对话")).toBe("Ctrl+Alt+N");
  await expect(rowReset(settings, "命令面板")).toHaveCount(0);
  await expect(rowReset(settings, "新建对话")).toHaveCount(0);
  await expect(resetAll).toBeDisabled();
  await expect.poll(async () => (await mirror(page))?.linux).toBeUndefined();
  expect(console_.unexpected()).toEqual([]);
});
