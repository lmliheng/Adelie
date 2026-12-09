/**
 * The preset table's pin column — the one table cell a group declares as a pin rather than a
 * switch, used the way an admin uses it: pressed on the stored value, drafted by a press, saved
 * with the table that holds it, and still pressed after reopening.
 *
 * The sandbox group declares its presets table with `pin: { column: "enabled", on, off }`, and
 * the page draws that column as a pin (`PinToggle`, a button with `aria-pressed`) instead of a
 * switch, its tooltip carrying the declaration's own two sentences. This package's vitest has no
 * DOM, and nothing in the suite watched this column against the real server — plugin-config-page
 * holds one table cell (a preset's name) and the "(Default)" marker. A pin drawn as an ordinary
 * switch, a pressed state read from the declared default instead of the stored value, a tooltip
 * that does not follow the draft, a press that saves by itself instead of drafting, or a save
 * that leaves out the row it just changed would all have stayed green.
 *
 * The group under test is the one the platform declares (`sandbox`) — a fresh data root has no
 * module plugin installed, and the page draws every group through the same card. The table is
 * drawn once the group's switch is on, which every case stores over the API first. The
 * configuration is server-global and the whole suite shares one data root: every case puts the
 * declared defaults back in a `finally` — a server left sandboxed with no backend would refuse
 * every command of every later spec.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The pin's tooltip, in the page's language: the declaration's `on` / `off` sentences. */
const PINNED = "已固定到菜单";
const UNPINNED = "不在菜单中";

/** What the card says when a Save has nothing to send (plugin-config-page pins the same one). */
const NOTHING_TO_SAVE = "当前没有需要保存的修改";

/**
 * Sign in as the seeded administrator and give the Project a model (the onboarding overlay covers
 * the page without one). The row is ADDED to the table rather than swapping the table for it: the
 * suite shares one data root, and other specs' rows have to survive this one (7.196).
 */
async function ready(page) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const held = await (await page.request.get(`${BASE}/api/projects/${projectId}/models`)).json();
  const rows = new Map(
    held.models.map((m) => [
      `${m.provider}/${m.modelId}`,
      { provider: m.provider, modelId: m.modelId },
    ]),
  );
  rows.set("custom/claude-4-8", {
    provider: "custom",
    modelId: "claude-4-8",
    apiKey: "sk-mock",
    baseUrl: MOCK,
    contextWindow: 200000,
  });
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: "claude-4-8" },
      models: [...rows.values()],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
}

/**
 * The sandbox group's settings as the server holds them, written the way another page would —
 * never through the page under test. `null` clears a field, so it falls back to its declared
 * default (the server's `applyUpdate`).
 */
async function putConfig(page, values) {
  const res = await page.request.put(`${BASE}/api/admin/plugin-config`, {
    data: { name: "sandbox", values },
  });
  expect(res.ok(), `store sandbox config ${JSON.stringify(values)}`).toBeTruthy();
}

/** The sandbox entry as the server answers it now. */
async function configOf(page) {
  const body = await (await page.request.get(`${BASE}/api/admin/plugin-config`)).json();
  return body.plugins.find((p) => p.name === "sandbox");
}

/** The declared defaults this spec can leave changed: the switch that draws the table, and it. */
const DEFAULTS = { enabled: false, presets: null };

/** The settings dialog, opened the way a person opens it: the user menu, then a page. */
async function openSettings(page, section) {
  // The user menu shares its name with the Project switcher, so take the last match (as chat.spec).
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: section, exact: true }).click();
  return settings;
}

/** The sandbox card: the one group a fresh data root really declares. */
function sandboxCard(settings) {
  return settings.locator('[data-plugin-config="sandbox"]');
}

/** The card with the table drawn: the group's switch is on, so its presets are drawn. */
async function opened(page) {
  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const card = sandboxCard(settings);
  await expect(card).toBeVisible();
  return { settings, card };
}

/**
 * A preset table row, found through its name cell — the cell is a one-line textarea labelled
 * "<row> · 名称", so the row is the nearest ancestor of it (`filter({ has })` does not re-root a
 * locator that is itself anchored to the card).
 */
function presetRow(card, name) {
  return card
    .getByRole("textbox", { name: `${name} · 名称`, exact: true })
    .locator("xpath=ancestor::tr[1]");
}

/** One row's pin: a button named "<row> · 固定", pressed while the row is in the menu. */
function pin(card, name) {
  return presetRow(card, name).getByRole("button", { name: `${name} · 固定`, exact: true });
}

/**
 * Every `PUT /api/admin/plugin-config` the PAGE sends, body included. Listening on the page
 * rather than stubbing the route keeps the real server writing; it also tells a write that
 * carries more fields than the one that changed from the single-field PUT this page is.
 */
function recordWrites(page) {
  const writes = [];
  page.on("request", (req) => {
    if (req.method() !== "PUT") return;
    if (new URL(req.url()).pathname !== "/api/admin/plugin-config") return;
    writes.push(req.postDataJSON());
  });
  return writes;
}

/** The toast stack by its own hook: the dialog marks the rest of the page aria-hidden. */
function toasts(page) {
  return page.locator('section[aria-label="通知"]');
}

test("the pin is a pressed button on the stored value, and a press drafts one cell", async ({
  page,
}) => {
  await ready(page);
  const writes = recordWrites(page);
  await putConfig(page, { enabled: true, presets: null });
  try {
    const { settings, card } = await opened(page);

    // A declared row that is in the menu, and one that is not: the pair is the declaration's own
    // `enabled` values, so only the stored setting can make them read this way.
    const pinned = pin(card, "只读");
    const unpinned = pin(card, "全部拒绝");
    await expect(pinned).toHaveAttribute("aria-pressed", "true");
    await expect(pinned).toHaveAttribute("data-tooltip", PINNED);
    await expect(unpinned).toHaveAttribute("aria-pressed", "false");
    await expect(unpinned).toHaveAttribute("data-tooltip", UNPINNED);
    // The column is the pin, not the switch a boolean cell draws elsewhere.
    await expect(presetRow(card, "只读").getByRole("switch")).toHaveCount(0);
    expect(writes).toEqual([]);

    // A press is a draft: the pin flips and its sentence follows it, and nothing left the page.
    await unpinned.click();
    await expect(pin(card, "全部拒绝")).toHaveAttribute("aria-pressed", "true");
    await expect(pin(card, "全部拒绝")).toHaveAttribute("data-tooltip", PINNED);
    expect(writes).toEqual([]);

    // The card's Save sends the table it belongs to and only that field; the server stores the
    // one cell that differs from the declared row.
    await card.getByRole("button", { name: "保存", exact: true }).click();
    await expect.poll(() => writes.length).toBe(1);
    expect(Object.keys(writes[0].values)).toEqual(["presets"]);
    expect(writes[0].values.presets["denied-all"].enabled).toBe(true);
    await expect(toasts(page)).toContainText("已保存");
    await expect
      .poll(async () => (await configOf(page)).values.presets?.["denied-all"]?.enabled)
      .toBe(true);

    // The answer is the card's new baseline: a second Save has nothing to send.
    await card.getByRole("button", { name: "保存", exact: true }).click();
    await expect(toasts(page)).toContainText(NOTHING_TO_SAVE);
    expect(writes).toHaveLength(1);

    // Reopening is a fresh read: the stored value is what the pin comes back pressed on.
    await settings.getByRole("button", { name: "关闭" }).click();
    await expect(settings).toBeHidden();
    const again = await openSettings(page, "插件");
    await expect(pin(sandboxCard(again), "全部拒绝")).toHaveAttribute("aria-pressed", "true");
    expect(writes).toHaveLength(1);
  } finally {
    await putConfig(page, DEFAULTS);
  }
});

test("a row the admin adds carries the same pin, and its press rides the whole new row", async ({
  page,
}) => {
  await ready(page);
  const writes = recordWrites(page);
  await putConfig(page, { enabled: true, presets: null });
  try {
    const { card } = await opened(page);

    // The add button stamps a row from the declaration's `extensible` defaults — a preset that
    // is not in the menu, so its pin starts unpressed like any other unpinned row.
    await card.getByRole("button", { name: "添加预设", exact: true }).click();
    await expect(card.getByRole("textbox", { name: "新预设 · 名称", exact: true })).toBeVisible();
    await expect(pin(card, "新预设")).toHaveAttribute("aria-pressed", "false");
    await expect(pin(card, "新预设")).toHaveAttribute("data-tooltip", UNPINNED);

    await pin(card, "新预设").click();
    await expect(pin(card, "新预设")).toHaveAttribute("aria-pressed", "true");
    expect(writes).toEqual([]);

    // An added row travels whole (the server keeps it under `$added`, never as a row id), so the
    // write carries the new row — its pin included — even though only the pin was pressed.
    await card.getByRole("button", { name: "保存", exact: true }).click();
    await expect.poll(() => writes.length).toBe(1);
    expect(Object.keys(writes[0].values)).toEqual(["presets"]);
    const added = Object.values(writes[0].values.presets.$added);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ name: "新预设", enabled: true });
    await expect(toasts(page)).toContainText("已保存");

    // The server holds the row, still drawn as a pin and still pressed after a fresh read.
    await expect
      .poll(async () => Object.values((await configOf(page)).values.presets?.$added ?? {}))
      .toEqual([expect.objectContaining({ name: "新预设", enabled: true })]);
  } finally {
    await putConfig(page, DEFAULTS);
  }
});
