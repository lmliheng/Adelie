/**
 * The Plugins page with what THIS MACHINE cannot honour, read in English: the same rule
 * `plugin-config-unavailable.spec.mjs` holds in Chinese, arriving through the English halves of
 * every name and reason.
 *
 * A settings read carries, per machine, the choices this host cannot honour — an enum option, a
 * switch position, a locked row — each with two reasons, `reason` and `reasonZh`. The page picks
 * one by the interface language (`localized(en, zh)`), and every sentence around it comes from
 * that language's dictionary: `X (not supported: reason)`, `Off is not supported here: reason`,
 * `Locked: this row keeps this value`. The vitest of this package has no DOM, so a page that
 * always took the Chinese half, a dictionary that never supplied the English sentence, or a
 * locked note that stayed Chinese in an English interface would all have stayed green — the
 * Chinese spec cannot see any of it.
 *
 * The interface starts in Chinese when nothing is stored (state/locale.tsx: this product is
 * written for a Chinese-reading owner first), so the stored choice is primed before the first
 * load rather than switched through the General page — the language page itself has its own
 * spec (general-page.spec.mjs), and this file is about what the Plugins page reads once the
 * language is English. The fixture carries Chinese titles and reasons beside the English ones,
 * so an assertion that the English text is shown also asserts the Chinese half was NOT picked.
 *
 * The first case renders the group the platform declares (`sandbox`): declaration, stored values
 * (the switch on, so the table is drawn) and the locked cells come from the real server, so the
 * page renders the real schema; only the `unavailable` list is written here, because which
 * machine reports what is the host's answer. The second case adds a declared group of its own,
 * since no shipped group has a top-level select. Reads — and the one save, which the fixture
 * answers — come from `page.route`, so nothing is left behind in the one data root this suite
 * shares.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The reason the fixture hangs on the option this machine cannot honour (both halves). */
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
  // The stored choice, before the app boots: without one the interface is Chinese whatever the
  // device language says, and every text below would be the other dictionary's.
  await page.addInitScript(() => localStorage.setItem("penguin.lang", "en"));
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
 * Serve the plugin settings from `entries`, and answer a save of the group named `answer` with
 * the document it just wrote. Every body the page sends is kept in `state`.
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
    .getByRole("textbox", { name: `${name} · Name`, exact: true })
    .locator("xpath=ancestor::tr[1]");
}

/**
 * A row's cell button for `column` — the table's choice cells are the only buttons in the card
 * that announce a listbox (the pinned switch and the row's own menu do not).
 */
function cellButton(card, rowName, column) {
  return card.getByRole("button", { name: new RegExp(`^${rowName} · ${column}: `) });
}

test("the unsupported option and the locked cells read in English, whatever the Chinese halves say", async ({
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
  const settings = await openSettings(page, "Plugins");
  // The precondition every sentence below rests on: the tree and the document are English.
  await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("en");
  const card = sandboxCard(settings);
  await expect(card).toBeVisible();

  // The switch stands on the one position the machine honours, says so in the English sentence,
  // and is dead: `false` never reaches the draft.
  const knob = card.getByRole("switch", { name: "Enable", exact: true });
  await expect(knob).toBeChecked();
  await expect(knob).toBeDisabled();
  await expect(
    card.getByText("Off is not supported here: this deployment keeps it on"),
  ).toBeVisible();
  // The Chinese half of that reason is not what an English reader gets.
  await expect(settings.getByText(SWITCH_OFF.reasonZh)).toHaveCount(0);

  // The preset's network cell: the same three options, the unsupported one still listed, greyed
  // out, carrying the server's English reason and never the Chinese one.
  const row = presetRow(card, "Workspace Write");
  const cell = cellButton(card, "Workspace Write", "Network");
  await cell.scrollIntoViewIfNeeded();
  await expect(cell).toHaveAttribute("aria-label", "Workspace Write · Network: Full access");
  await cell.click();
  const menu = page.getByRole("menu");
  const options = menu.getByRole("menuitemradio");
  await expect(options).toHaveCount(3);
  await expect(options.nth(1)).toBeDisabled();
  await expect(options.nth(1)).toContainText("Localhost only");
  await expect(options.nth(1)).toContainText(NETWORK_OFF.reason);
  await expect(options.nth(1)).not.toContainText(NETWORK_OFF.reasonZh);
  await expect(options.nth(0)).toBeEnabled();
  await expect(options.nth(2)).toBeEnabled();
  await expect(options.nth(2)).toContainText("No network");

  // Pressing the greyed row does nothing: the menu stays, the cell keeps its value.
  await options.nth(1).click({ force: true });
  await expect(menu).toBeVisible();
  await expect(cell).toHaveAttribute("aria-label", "Workspace Write · Network: Full access");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  // Reading and pressing never write: the card's Save is the only thing that does.
  expect(state.writes).toEqual([]);
  expect(row).toBeTruthy();

  // The locked row: its three choice cells are the value's own text with the English "locked"
  // note in the tooltip and for a screen reader — no control to press at all.
  const locked = presetRow(card, "Full Access").locator(
    '[data-tooltip="Locked: this row keeps this value"]',
  );
  await expect(locked).toHaveCount(3);
  await expect(locked.first()).toHaveText(/Full access/);
  await expect(
    presetRow(card, "Full Access").getByRole("button", { name: /· Network:/ }),
  ).toHaveCount(0);
  await expect(settings.getByText("已锁定")).toHaveCount(0);
});

/** The group a plugin declares with options this machine answers per read (a fixture here). */
const SAMPLE = {
  name: "sample",
  configuration: {
    title: "Sample",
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

test("a group's own select names the unsupported choice in English; the others still save", async ({
  page,
}) => {
  await ready(page);
  const state = { writes: [] };
  await stubConfig(page, state, () => [SAMPLE]);

  await page.goto("/");
  const settings = await openSettings(page, "Plugins");
  const card = settings.locator('[data-plugin-config="sample"]');
  await expect(card).toBeVisible();

  // Its switch position is held and explained, in the English sentence.
  const knob = card.getByRole("switch", { name: "Strict mode", exact: true });
  await expect(knob).toBeChecked();
  await expect(knob).toBeDisabled();
  await expect(
    card.getByText("Off is not supported here: this deployment keeps it on"),
  ).toBeVisible();

  // The select's menu: three choices, the unsupported one greyed with its English reason — the
  // Chinese title beside it (titleZh: 慢速) is not what the label is built from.
  const trigger = card.locator('button[aria-haspopup="listbox"]');
  await expect(trigger).toContainText("Fast");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const list = page.getByRole("listbox");
  const slow = list.getByRole("option", { name: /Slow/ });
  await expect(slow).toBeDisabled();
  await expect(slow).toContainText("Slow (not supported: the installed runtime is too old)");
  await expect(slow).not.toContainText("慢速");
  await slow.click({ force: true });
  await expect(list).toBeVisible();
  await expect(trigger).toContainText("Fast");

  // The choices the machine does honour still work, and the save carries the one field it changed.
  await list.getByRole("option", { name: "Balanced", exact: true }).click();
  await expect(list).toBeHidden();
  await expect(trigger).toContainText("Balanced");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  expect(state.writes).toEqual([{ name: "sample", values: { mode: "balanced" } }]);
  await expect(toasts(page)).toContainText("Saved");
});
