/**
 * A CHILD settings group with options THIS MACHINE cannot honour, read in English: the same rule
 * `plugin-config-child-unavailable.spec.mjs` holds in Chinese, arriving through the English halves
 * of every name and reason — and, like `plugin-config-unavailable-en.spec.mjs`, through the
 * English sentences around them (`X (not supported: …)`, `Off is not supported here: …`).
 *
 * 7.298 watched a child group's `unavailable` list in Chinese only. A child group's schema carries
 * two halves of every title (`title` / `titleZh`) and its annotations two halves of every reason
 * (`reason` / `reasonZh`); the page picks one by the interface language (`localizedText`), and the
 * dictionary around it has its own English sentence. This package's vitest has no DOM, so all of
 * these stayed green while a page could take the Chinese half for an English reader:
 *
 * 1. The child's held switch, its greyed select option and its greyed table cell, each explained
 *    with the English reason and not the Chinese one.
 * 2. The child's own field and group titles (its name in the heading, the table's columns, the
 *    rows' declared names) — the English half, never the Chinese one.
 * 3. The parent's and the child's lists staying apart while both are read in English: the parent's
 *    reason is the English one too, and neither card borrows the other's.
 *
 * The parent's schema and stored values come from the real server (the sandbox card the platform
 * declares); the `unavailable` lists and the child group — which a development data root never
 * declares — are written by the fixture. The stored choice of language is primed before the first
 * load (state/locale.tsx: no stored choice means Chinese, not the device language), and the
 * fixture carries Chinese halves beside the English ones, so an assertion that the English text is
 * shown also asserts the Chinese half was not picked. The fixture answers the one save too, so a
 * case leaves nothing behind in the shared data root.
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
 * the position the machine honours, and a fixed table whose speed column it cannot honour. Every
 * name has two halves; the declared row names are what the (empty) stored text falls back to, so
 * the English half has to be the one picked.
 */
const CHILD = {
  name: "sandbox-bwrap",
  parent: "sandbox",
  configuration: {
    title: "Bubblewrap",
    titleZh: "泡泡沙箱",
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
          {
            id: "alpha",
            values: { name: "shortcut", speed: "fast" },
            valuesZh: { name: "近道" },
          },
          {
            id: "beta",
            values: { name: "detour", speed: "balanced" },
            valuesZh: { name: "远道" },
          },
        ],
      },
    },
  },
  values: {
    mode: "fast",
    detect: true,
    lanes: {
      // An empty text cell shows the declared name in the page's language (7.243's rule), which is
      // how the English half of a row name becomes visible at all.
      alpha: { name: "", speed: "fast" },
      beta: { name: "", speed: "balanced" },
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
  // The stored choice, before the app boots (as plugin-config-unavailable-en.spec).
  await page.addInitScript(() => localStorage.setItem("penguin.lang", "en"));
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
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: section, exact: true }).click();
  return settings;
}

/** The toast stack by its own hook: the dialog marks the rest of the page aria-hidden. */
function toasts(page) {
  return page.locator('section[aria-label="Notifications"]');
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

test("a child group's unsupported options read in English, each group from its own list", async ({
  page,
}) => {
  await ready(page);
  const parent = await parentEntry(page);
  const state = { parent, child: {}, writes: [] };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "Plugins");
  // The precondition every sentence below rests on: the tree and the document are English.
  await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("en");
  // One card, not two: the child names the parent, so it is drawn inside that card.
  await expect(settings.locator("[data-plugin-config]")).toHaveCount(1);
  const card = settings.locator('[data-plugin-config="sandbox"]');
  await expect(card).toBeVisible();
  await expect(card.getByText("sandbox-bwrap", { exact: true })).toBeVisible();
  // Its heading and its fields are named in English, not the Chinese halves beside them.
  await expect(card.getByText("Bubblewrap", { exact: true })).toBeVisible();
  await expect(settings.getByText("泡泡沙箱")).toHaveCount(0);
  await expect(settings.getByText("检测已装后端")).toHaveCount(0);
  await expect(settings.getByText("通道", { exact: true })).toHaveCount(0);

  // The parent's own switch stands on the one position this machine keeps, and says why in the
  // English sentence — the Chinese half is not what an English reader gets.
  const parentKnob = card.getByRole("switch", { name: "Enable", exact: true });
  await expect(parentKnob).toBeChecked();
  await expect(parentKnob).toBeDisabled();
  await expect(
    card.getByText("Off is not supported here: this deployment keeps it on"),
  ).toBeVisible();
  await expect(settings.getByText(PARENT_SWITCH.reasonZh)).toHaveCount(0);

  // The parent's table follows the PARENT's list: its network column's unsupported choice is
  // greyed with the parent's English reason — the one sentence the child must not inherit.
  const network = cellButton(card, "Workspace Write", "Network");
  await network.scrollIntoViewIfNeeded();
  await expect(network).toHaveAttribute("aria-label", "Workspace Write · Network: Full access");
  await network.click();
  const parentMenu = page.getByRole("menu");
  const parentChoices = parentMenu.getByRole("menuitemradio");
  await expect(parentChoices).toHaveCount(3);
  await expect(parentChoices.nth(1)).toBeDisabled();
  await expect(parentChoices.nth(1)).toContainText("Localhost only");
  await expect(parentChoices.nth(1)).toContainText(PARENT_NETWORK.reason);
  await expect(parentChoices.nth(1)).not.toContainText(PARENT_NETWORK.reasonZh);
  await page.keyboard.press("Escape");
  await expect(parentMenu).toBeHidden();

  // The child's switch is held too — by the CHILD's list: its own English reason, not the
  // parent's, and exactly once on the card.
  const childKnob = card.getByRole("switch", { name: "Detect the installed backend", exact: true });
  await expect(childKnob).toBeChecked();
  await expect(childKnob).toBeDisabled();
  const childHeld = card.getByText("Off is not supported here: this backend is always detected");
  await expect(childHeld).toBeVisible();
  await expect(childHeld, "the child's held switch carries the child's reason").toHaveCount(1);
  await expect(settings.getByText(CHILD_SWITCH.reasonZh)).toHaveCount(0);

  // The child's select: the unsupported choice stays listed, greyed, with the child's English
  // reason — the Chinese title beside it is not what the label is built from.
  const trigger = card.getByRole("button", { name: /^Mode/ });
  await expect(trigger).toContainText("Fast");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const list = page.getByRole("listbox");
  const slow = list.getByRole("option", { name: /Slow/ });
  await expect(slow).toBeDisabled();
  await expect(slow).toContainText("Slow (not supported: this backend has no slow mode)");
  await expect(slow).not.toContainText("慢速");
  await slow.click({ force: true });
  await expect(list).toBeVisible();
  await expect(trigger).toContainText("Fast");
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();

  // The child's table follows the same list: its declared row names read in English, and the
  // speed column's unsupported choice is greyed in every row with the child's English reason.
  const name = card.getByRole("textbox", { name: "shortcut · Name", exact: true });
  await expect(name).toBeVisible();
  await expect(settings.getByText("近道")).toHaveCount(0);
  const lane = cellButton(card, "shortcut", "Speed");
  await lane.scrollIntoViewIfNeeded();
  await expect(lane).toHaveAttribute("aria-label", "shortcut · Speed: Fast");
  await lane.click();
  const menu = page.getByRole("menu");
  const choices = menu.getByRole("menuitemradio");
  await expect(choices).toHaveCount(3);
  await expect(choices.nth(2)).toBeDisabled();
  await expect(choices.nth(2)).toContainText("Slow");
  await expect(choices.nth(2)).toContainText(CHILD_LANE.reason);
  await expect(choices.nth(2)).not.toContainText(CHILD_LANE.reasonZh);
  await choices.nth(2).click({ force: true });
  await expect(menu).toBeVisible();
  await expect(lane).toHaveAttribute("aria-label", "shortcut · Speed: Fast");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  // Nothing above wrote: the card's Save is the only thing that does, and it sends the child's
  // one changed field under the child's own name.
  expect(state.writes).toEqual([]);
  await trigger.click();
  await page.getByRole("listbox").getByRole("option", { name: "Balanced", exact: true }).click();
  await expect(trigger).toContainText("Balanced");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  expect(state.writes).toEqual([{ name: "sandbox-bwrap", values: { mode: "balanced" } }]);
  await expect(toasts(page)).toContainText("Saved");
});
