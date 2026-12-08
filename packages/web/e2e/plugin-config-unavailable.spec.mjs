/**
 * The Plugins page with what THIS MACHINE cannot honour: an option the card still lists but
 * greys out with the reason — an enum option in a preset's cell, a switch position, and the
 * cells a row locks.
 *
 * Every other spec on this page covers a happy path (7.289), a refusal, a child group (7.291 /
 * 7.292) or the progress poll (7.293). None watched the annotations the server sends with a
 * read — `unavailable`, computed per machine — being drawn: this package's vitest has no DOM, so
 * an option that stays selectable although the server would refuse it, a switch left on the one
 * position the machine cannot honour, a locked row drawn as an editable cell, or the reason
 * being dropped from the list are all invisible to it.
 *
 * The first case renders the group the platform declares (`sandbox`): its declaration, its stored
 * values (the switch on, so the table is drawn) and the locked cells of its Full Access row are
 * read from the real server, so the page renders the real schema; only the `unavailable` list —
 * which machine reports what — is written by the fixture, because the machine this suite runs on
 * declares it conditionally. Naming the reason here keeps the expectation about the page, not
 * about the host. The second case adds a declared group of its own, since no shipped group has a
 * top-level choice.
 *
 * The reads — and the one save, which the fixture answers — come from `page.route`, so nothing is
 * left behind in the one data root this suite shares.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The reason the fixture hangs on the option this machine cannot honour. */
const NETWORK_OFF = {
  reason: "no sandbox backend on this host supports it",
  reasonZh: "本机的沙盒后端不支持",
};
/** The switch position the fixture says this machine cannot honour, and why. */
const SWITCH_OFF = { reason: "this deployment keeps it on", reasonZh: "这个部署固定把它打开" };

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

/** The sandbox entry as the server really declares it — the schema every case renders. */
async function sandboxEntry(page) {
  const body = await (await page.request.get(`${BASE}/api/admin/plugin-config`)).json();
  const entry = body.plugins.find((p) => p.name === "sandbox");
  expect(entry, "the server declares the sandbox group").toBeTruthy();
  return entry;
}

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

/** The toast stack by its own hook: the dialog marks the rest of the page aria-hidden. */
function toasts(page) {
  return page.locator('section[aria-label="通知"]');
}

/**
 * Serve the plugin settings from `entry` (one group, or `entries`), and answer a save of the group
 * named `answer` with the document it just wrote. Every body the page sends is kept in `state`.
 */
async function stubConfig(page, state, entries) {
  await page.route("**/api/admin/plugin-config", async (route) => {
    const req = route.request();
    if (new URL(req.url()).pathname !== "/api/admin/plugin-config") return route.fallback();
    if (req.method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ plugins: entries() }),
      });
    }
    if (req.method() !== "PUT") return route.fallback();
    const body = req.postDataJSON();
    state.writes.push(body);
    const next = entries().map((e) =>
      e.name === body.name ? { ...e, values: { ...e.values, ...body.values } } : e,
    );
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ plugins: next }),
    });
  });
}

/** The sandbox card: the group the platform declares. */
function sandboxCard(settings) {
  return settings.locator('[data-plugin-config="sandbox"]');
}

/** A preset row, found through its name cell (as plugin-config-page.spec). */
function presetRow(card, name) {
  return card
    .getByRole("textbox", { name: `${name} · 名称`, exact: true })
    .locator("xpath=ancestor::tr[1]");
}

/**
 * A row's cell button for `column` — the table's choice cells are the only buttons in the card
 * that announce a listbox (the pinned switch and the row's own menu do not).
 */
function cellButton(card, rowName, column) {
  return card.getByRole("button", { name: new RegExp(`^${rowName} · ${column}: `) });
}

test("an option this machine cannot honour is listed with its reason and cannot be picked", async ({
  page,
}) => {
  await ready(page);
  const real = await sandboxEntry(page);
  const state = { writes: [] };
  // The real schema and stored values, with the switch on so the presets table is drawn; the one
  // list the host decides is written here.
  const entry = {
    name: real.name,
    configuration: real.configuration,
    values: { ...real.values, enabled: true },
    unavailable: [
      { field: "presets", column: "network", value: "local", ...NETWORK_OFF },
      { field: "enabled", value: "false", ...SWITCH_OFF },
    ],
  };
  await stubConfig(page, state, () => [entry]);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const card = sandboxCard(settings);
  await expect(card).toBeVisible();

  // The switch stands on the one position the machine honours, says why it cannot be moved, and
  // is dead: `false` never reaches the draft.
  const knob = card.getByRole("switch", { name: "启用", exact: true });
  await expect(knob).toBeChecked();
  await expect(knob).toBeDisabled();
  await expect(card.getByText("本机不支持关闭：这个部署固定把它打开")).toBeVisible();

  // The preset's network cell: the same three options, the unsupported one still listed, greyed
  // out, carrying the server's reason.
  const row = presetRow(card, "仅工作区可写");
  const cell = cellButton(card, "仅工作区可写", "网络");
  await cell.scrollIntoViewIfNeeded();
  await expect(cell).toHaveAttribute("aria-label", "仅工作区可写 · 网络: 完全访问");
  await cell.click();
  const menu = page.getByRole("menu");
  const options = menu.getByRole("menuitemradio");
  await expect(options).toHaveCount(3);
  await expect(options.nth(1)).toBeDisabled();
  await expect(options.nth(1)).toContainText("仅本机");
  await expect(options.nth(1)).toContainText("本机的沙盒后端不支持");
  await expect(options.nth(0)).toBeEnabled();
  await expect(options.nth(2)).toBeEnabled();

  // Pressing the greyed row does nothing: the menu stays, the cell keeps its value.
  await options.nth(1).click({ force: true });
  await expect(menu).toBeVisible();
  await expect(cell).toHaveAttribute("aria-label", "仅工作区可写 · 网络: 完全访问");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  // Reading and pressing never write: the card's Save is the only thing that does.
  expect(state.writes).toEqual([]);
  expect(row).toBeTruthy();

  // The locked row: its three choice cells are the value's own text with "locked" in the tooltip
  // and for a screen reader — no control to press at all.
  const locked = presetRow(card, "完全访问").locator('[data-tooltip="已锁定：此行保持这个取值"]');
  await expect(locked).toHaveCount(3);
  await expect(locked.first()).toHaveText(/完全访问/);
  await expect(presetRow(card, "完全访问").getByRole("button", { name: /· 网络:/ })).toHaveCount(0);
});

/** The group a plugin declares with options this machine answers per read (a fixture here). */
const SAMPLE = {
  name: "sample",
  configuration: {
    title: "Sample",
    titleZh: "样例",
    properties: {
      strict: { type: "boolean", title: "Strict mode", titleZh: "严格模式" },
      mode: {
        type: "enum",
        title: "Mode",
        titleZh: "模式",
        options: [
          { value: "fast", title: "Fast", titleZh: "快速" },
          { value: "balanced", title: "Balanced", titleZh: "平衡" },
          { value: "slow", title: "Slow", titleZh: "慢速" },
        ],
      },
    },
  },
  values: { strict: true, mode: "fast" },
  unavailable: [
    { field: "strict", value: "false", ...SWITCH_OFF },
    {
      field: "mode",
      value: "slow",
      reason: "the installed runtime is too old",
      reasonZh: "已装的运行时太旧",
    },
  ],
};

test("a group's own select lists the unsupported choice with its reason; the others still save", async ({
  page,
}) => {
  await ready(page);
  const state = { writes: [] };
  await stubConfig(page, state, () => [SAMPLE]);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const card = settings.locator('[data-plugin-config="sample"]');
  await expect(card).toBeVisible();

  // Its switch position is held and explained, exactly as the sandbox card's is.
  const knob = card.getByRole("switch", { name: "严格模式", exact: true });
  await expect(knob).toBeChecked();
  await expect(knob).toBeDisabled();
  await expect(card.getByText("本机不支持关闭：这个部署固定把它打开")).toBeVisible();

  // The select's menu: three choices, the unsupported one greyed with its reason and unpickable.
  const trigger = card.locator('button[aria-haspopup="listbox"]');
  await expect(trigger).toContainText("快速");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const list = page.getByRole("listbox");
  const slow = list.getByRole("option", { name: /慢速/ });
  await expect(slow).toBeDisabled();
  await expect(slow).toContainText("慢速（不支持：已装的运行时太旧）");
  await slow.click({ force: true });
  await expect(list).toBeVisible();
  await expect(trigger).toContainText("快速");

  // The choices the machine does honour still work, and the save carries the one field it changed.
  await list.getByRole("option", { name: "平衡", exact: true }).click();
  await expect(list).toBeHidden();
  await expect(trigger).toContainText("平衡");
  await card.getByRole("button", { name: "保存", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  expect(state.writes).toEqual([{ name: "sample", values: { mode: "balanced" } }]);
  await expect(toasts(page)).toContainText("已保存");
});
