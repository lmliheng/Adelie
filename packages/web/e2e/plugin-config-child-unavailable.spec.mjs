/**
 * A CHILD settings group with options THIS MACHINE cannot honour: the annotations the server
 * sends per read (`unavailable`) belong to the group that declared them, and a backend's own
 * group is drawn inside its parent's card.
 *
 * 7.294 watched those annotations on the parent group (the sandbox card, which the platform
 * declares), and 7.291 / 7.292 watched a child group's fields, its head, its save. Neither
 * touched the child's own `unavailable` list — and this package's vitest has no DOM, so three
 * things are invisible to it:
 *
 * 1. The child's switch held at one position, its select's unsupported choice greyed, and its
 *    table column's unsupported cell greyed — each drawn from the CHILD's list, inside the
 *    parent's card.
 * 2. Whose list is whose: both groups here have a boolean field and both are held at `false`,
 *    with different reasons. A page that read one list for the other would show the wrong
 *    sentence (or no held switch) in exactly one of the two places.
 * 3. A child save still carries only the field that changed, under the child's own name.
 *
 * The parent's schema and stored values are read from the real server (the sandbox card the
 * platform declares), so the page renders the real table; the `unavailable` lists and the child
 * group — which a development data root never declares — are written by the fixture. The
 * fixture answers the one save too, so a case leaves nothing behind in the shared data root.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The parent card's two: a preset cell and the switch position it keeps. */
const PARENT_NETWORK = {
  reason: "no sandbox backend on this host supports it",
  reasonZh: "本机的沙盒后端不支持",
};
const PARENT_SWITCH = { reason: "this deployment keeps it on", reasonZh: "这个部署固定把它打开" };
/** The child's three: its select, its switch position and one column of its table. */
const CHILD_MODE = { reason: "this backend has no slow mode", reasonZh: "这个后端没有慢速档" };
const CHILD_SWITCH = {
  reason: "this backend is always detected",
  reasonZh: "这个后端总是自动检测",
};
const CHILD_LANE = { reason: "this backend has no slow lane", reasonZh: "这个后端没有慢速通道" };

const SPEEDS = [
  { value: "fast", title: "Fast", titleZh: "快速" },
  { value: "balanced", title: "Balanced", titleZh: "平衡" },
  { value: "slow", title: "Slow", titleZh: "慢速" },
];

/**
 * A backend's own group, drawn inside the sandbox card: a select, a switch already standing on
 * the position the machine honours, and a fixed table whose speed column it cannot honour.
 */
const CHILD = {
  name: "sandbox-bwrap",
  parent: "sandbox",
  configuration: {
    title: "Bubblewrap",
    titleZh: "Bubblewrap",
    properties: {
      mode: { type: "enum", title: "Mode", titleZh: "模式", options: SPEEDS },
      detect: {
        type: "boolean",
        title: "Detect the installed backend",
        titleZh: "检测已装后端",
      },
      lanes: {
        type: "table",
        title: "Lanes",
        titleZh: "通道",
        columns: [
          { name: "name", type: "string", title: "Name", titleZh: "名称" },
          { name: "speed", type: "enum", title: "Speed", titleZh: "速度", options: SPEEDS },
        ],
        rows: [
          { id: "alpha", values: { name: "近道", speed: "fast" } },
          { id: "beta", values: { name: "远道", speed: "balanced" } },
        ],
      },
    },
  },
  values: {
    mode: "fast",
    detect: true,
    lanes: {
      alpha: { name: "近道", speed: "fast" },
      beta: { name: "远道", speed: "balanced" },
    },
  },
  unavailable: [
    { field: "mode", value: "slow", ...CHILD_MODE },
    { field: "detect", value: "false", ...CHILD_SWITCH },
    { field: "lanes", column: "speed", value: "slow", ...CHILD_LANE },
  ],
};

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
 * The sandbox entry as the server really declares it — the schema and stored values every case
 * renders — with the two annotations this host is not asked for, so both sides of the case have
 * one.
 */
async function parentEntry(page) {
  const body = await (await page.request.get(`${BASE}/api/admin/plugin-config`)).json();
  const real = body.plugins.find((p) => p.name === "sandbox");
  expect(real, "the server declares the sandbox group").toBeTruthy();
  return {
    ...real,
    values: { ...real.values, enabled: true },
    unavailable: [
      { field: "presets", column: "network", value: "local", ...PARENT_NETWORK },
      { field: "enabled", value: "false", ...PARENT_SWITCH },
    ],
  };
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
 * Serve the parent card with the child drawn inside it, and answer the child's save. A landed
 * save is applied to `state.child`, so a later read shows what the page just wrote.
 */
async function stubConfig(page, state) {
  const plugins = () => [state.parent, { ...CHILD, values: { ...CHILD.values, ...state.child } }];
  await page.route("**/api/admin/plugin-config", async (route) => {
    const req = route.request();
    if (new URL(req.url()).pathname !== "/api/admin/plugin-config") return route.fallback();
    if (req.method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ plugins: plugins() }),
      });
    }
    if (req.method() !== "PUT") return route.fallback();
    const body = req.postDataJSON();
    state.writes.push(body);
    if (body.name === CHILD.name) state.child = { ...state.child, ...body.values };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ plugins: plugins() }),
    });
  });
}

/** A row's cell button for `column` in one of the tables on the card. */
function cellButton(card, rowName, column) {
  return card.getByRole("button", { name: new RegExp(`^${rowName} · ${column}: `) });
}

test("a child group's unsupported options are drawn in the parent's card, each from its own list", async ({
  page,
}) => {
  await ready(page);
  const parent = await parentEntry(page);
  const state = { parent, child: {}, writes: [] };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  // One card, not two: the child names the parent, so it is drawn inside that card.
  await expect(settings.locator("[data-plugin-config]")).toHaveCount(1);
  const card = settings.locator('[data-plugin-config="sandbox"]');
  await expect(card).toBeVisible();
  await expect(card.getByText("sandbox-bwrap", { exact: true })).toBeVisible();

  // The parent's own switch stands on the one position this machine keeps, and says why.
  const parentKnob = card.getByRole("switch", { name: "启用", exact: true });
  await expect(parentKnob).toBeChecked();
  await expect(parentKnob).toBeDisabled();
  await expect(card.getByText("本机不支持关闭：这个部署固定把它打开")).toBeVisible();

  // The parent's table follows the PARENT's list: its network column's unsupported choice is
  // greyed with the parent's reason — the one sentence the child must not inherit.
  const network = cellButton(card, "仅工作区可写", "网络");
  await network.scrollIntoViewIfNeeded();
  await expect(network).toHaveAttribute("aria-label", "仅工作区可写 · 网络: 完全访问");
  await network.click();
  const parentMenu = page.getByRole("menu");
  const parentChoices = parentMenu.getByRole("menuitemradio");
  await expect(parentChoices).toHaveCount(3);
  await expect(parentChoices.nth(1)).toBeDisabled();
  await expect(parentChoices.nth(1)).toContainText("本机的沙盒后端不支持");
  await page.keyboard.press("Escape");
  await expect(parentMenu).toBeHidden();

  // The child's switch is held too — by the CHILD's list: its own reason, not the parent's.
  const childKnob = card.getByRole("switch", { name: "检测已装后端", exact: true });
  await expect(childKnob).toBeChecked();
  await expect(childKnob).toBeDisabled();
  await expect(card.getByText("本机不支持关闭：这个后端总是自动检测")).toBeVisible();
  await expect(
    card.getByText("本机不支持关闭：这个后端总是自动检测"),
    "the child's held switch carries the child's reason",
  ).toHaveCount(1);

  // The child's select: the unsupported choice stays listed, greyed, with the child's reason.
  const trigger = card.getByRole("button", { name: /^模式/ });
  await expect(trigger).toContainText("快速");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const list = page.getByRole("listbox");
  const slow = list.getByRole("option", { name: /慢速/ });
  await expect(slow).toBeDisabled();
  await expect(slow).toContainText("慢速（不支持：这个后端没有慢速档）");
  await slow.click({ force: true });
  await expect(list).toBeVisible();
  await expect(trigger).toContainText("快速");
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();

  // The child's table follows the same list: the speed column's unsupported choice is greyed in
  // every row, with the child's reason — the row's speed cell keeps its value when pressed.
  const lane = cellButton(card, "近道", "速度");
  await lane.scrollIntoViewIfNeeded();
  await expect(lane).toHaveAttribute("aria-label", "近道 · 速度: 快速");
  await lane.click();
  const menu = page.getByRole("menu");
  const choices = menu.getByRole("menuitemradio");
  await expect(choices).toHaveCount(3);
  await expect(choices.nth(2)).toBeDisabled();
  await expect(choices.nth(2)).toContainText("慢速");
  await expect(choices.nth(2)).toContainText("这个后端没有慢速通道");
  await choices.nth(2).click({ force: true });
  await expect(menu).toBeVisible();
  await expect(lane).toHaveAttribute("aria-label", "近道 · 速度: 快速");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  // Nothing above wrote: the card's Save is the only thing that does, and it sends the child's
  // one changed field under the child's own name.
  expect(state.writes).toEqual([]);
  await trigger.click();
  await page.getByRole("listbox").getByRole("option", { name: "平衡", exact: true }).click();
  await expect(trigger).toContainText("平衡");
  await card.getByRole("button", { name: "保存", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  expect(state.writes).toEqual([{ name: "sandbox-bwrap", values: { mode: "balanced" } }]);
  await expect(toasts(page)).toContainText("已保存");
});
