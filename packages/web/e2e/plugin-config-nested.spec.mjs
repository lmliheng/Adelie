/**
 * The Plugins page with a CHILD settings group: one a backend plugin declares with
 * `parent: "sandbox"` (a sandbox backend's own options inside the sandbox's card).
 *
 * The parent rule is the page's, and this package's vitest has no DOM: an entry naming a parent
 * is drawn inside that card instead of a card of its own, saved with it (the card has one Save
 * and no per-group one), and is not drawn at all while the parent's switch is off. Nothing in
 * the browser suite watched that half. The suite's existing page spec covers the happy path of
 * the parent group on the real server; this one covers the child, whose declaration a
 * development data root never has (`shipped` is empty until `scripts/build-plugins.mjs` lays a
 * prefix, and a hand-placed package under `<root>/plugins` is not offered by the install route).
 * The read and the write are therefore served from a fixture here — a sandbox card and one
 * backend group drawn inside it — and everything the page does with them is real code.
 *
 * The server's own half of `parent` (settling the card's status after a child save, refusing a
 * group that is not declared) is held by `packages/server/test/plugin-config.test.ts`.
 *
 * The configuration is server-global, and the card's Save would write it on a real server; both
 * PUTs here are answered by the fixture, so a case leaves nothing behind.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/**
 * The group the platform itself declares, with the switch the page reads to decide whether its
 * card shows anything besides that switch.
 */
const PARENT = {
  name: "sandbox",
  configuration: {
    title: "Sandbox",
    titleZh: "沙盒",
    switch: "enabled",
    properties: {
      enabled: { type: "boolean", title: "Enabled", titleZh: "启用" },
    },
  },
  values: { enabled: true },
};

/**
 * A backend's own group, declared the way `plugins/sandbox-bwrap` declares it. Its stored value
 * differs from the declared default (empty = the plugin's own bwrap), so what the box shows can
 * only have come from the read.
 */
const CHILD = {
  name: "sandbox-bwrap",
  parent: "sandbox",
  configuration: {
    title: "Bubblewrap",
    titleZh: "Bubblewrap",
    properties: {
      runner: {
        type: "string",
        title: "bwrap program",
        titleZh: "bwrap 程序",
        placeholder: "bwrap",
      },
    },
  },
  values: { runner: "/opt/probe/bwrap" },
};

/** The refusal the fixture answers a save with, and what the card draws for that code. */
const REFUSAL = { code: "internal", message: "Internal server error" };
const SHOWN = "操作被拒绝：服务器内部错误，请稍后重试。";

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
function toastArea(page) {
  return page.locator('section[aria-label="通知"]');
}

/** The toasts themselves: one button each, absent when nothing is showing. */
function toasts(page) {
  return toastArea(page).locator("button");
}

/**
 * Serve the parent card with one child drawn inside it, and answer its saves. `state.values`
 * is the parent's stored document, `state.child` the child's; a landed save is applied to them,
 * so a later read or the adopted answer shows what the page just wrote. `state.refuse` turns
 * every save down while it holds, and `state.writes` keeps each body the page sent.
 */
async function stubConfig(page, state) {
  const plugins = () => [
    { ...PARENT, values: { ...PARENT.values, ...state.values } },
    { ...CHILD, values: { ...CHILD.values, ...state.child } },
  ];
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
    if (state.refuse) {
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: REFUSAL }),
      });
    }
    if (body.name === CHILD.name) state.child = { ...state.child, ...body.values };
    else state.values = { ...state.values, ...body.values };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ plugins: plugins() }),
    });
  });
}

/** The parent's card: the only card a child entry may be drawn in. */
function parentCard(settings) {
  return settings.locator('[data-plugin-config="sandbox"]');
}

test("a child group is drawn inside its parent's card, and its save rides with the card's", async ({
  page,
}) => {
  await ready(page);
  const state = { values: { enabled: true }, child: {}, writes: [], refuse: true };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  // One card, not two: the child names the parent, so it is drawn inside that card.
  await expect(settings.locator("[data-plugin-config]")).toHaveCount(1);
  const card = parentCard(settings);
  await expect(card).toBeVisible();
  // The child's head — its title and its store name — is in the parent's card.
  await expect(card.getByText("Bubblewrap", { exact: true })).toBeVisible();
  await expect(card.getByText("sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(parentCard(settings)).toHaveCount(1);
  // Its field opens on the stored value, not on the declared default (empty).
  const runner = card.getByRole("textbox", { name: "bwrap 程序", exact: true });
  await expect(runner).toHaveValue("/opt/probe/bwrap");
  // One Save for the card — the child has none of its own; that button is where its fields go.
  await expect(card.getByRole("button", { name: "保存", exact: true })).toHaveCount(1);

  // Edit the child's field and save the card: the child's own PUT carries only that field, and
  // the untouched parent is not sent at all.
  await runner.fill("/usr/bin/bwrap");
  await card.getByRole("button", { name: "保存", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  expect(state.writes).toEqual([{ name: "sandbox-bwrap", values: { runner: "/usr/bin/bwrap" } }]);

  // The refusal stays on the card that sent it (the child has no card of its own to hold it),
  // and the typed value is still in the child's box, ready for the retry.
  await expect(card.getByRole("alert")).toHaveText(SHOWN);
  await expect(card.getByRole("alert")).toHaveCount(1);
  await expect(runner).toHaveValue("/usr/bin/bwrap");
  await expect(toasts(page)).toHaveCount(0);

  // The same Save retries it; the sentence goes as the attempt starts and the save lands this time.
  state.refuse = false;
  await card.getByRole("button", { name: "保存", exact: true }).click();
  await expect(card.getByRole("alert")).toHaveCount(0);
  await expect.poll(() => state.writes.length).toBe(2);
  expect(state.writes[1]).toEqual({
    name: "sandbox-bwrap",
    values: { runner: "/usr/bin/bwrap" },
  });
  await expect(toastArea(page)).toContainText("已保存");
});

test("with the parent's switch off, the child is not drawn at all", async ({ page }) => {
  await ready(page);
  const state = { values: { enabled: false }, child: {}, writes: [], refuse: false };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const card = parentCard(settings);
  const knob = card.getByRole("switch", { name: "启用", exact: true });
  await expect(card).toBeVisible();
  await expect(knob).not.toBeChecked();
  // Off, the card draws its switch alone: a backend's options are about the sandbox in use.
  await expect(card.getByText("sandbox-bwrap", { exact: true })).toHaveCount(0);
  await expect(card.getByRole("textbox", { name: "bwrap 程序", exact: true })).toHaveCount(0);

  // Turning it on draws the child from that moment — the draft decides, no save in between — and
  // writes nothing.
  await knob.click();
  await expect(card.getByText("sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(card.getByRole("textbox", { name: "bwrap 程序", exact: true })).toHaveValue(
    "/opt/probe/bwrap",
  );
  expect(state.writes).toEqual([]);

  // Turning it back off puts the child away again, and still nothing was written.
  await knob.click();
  await expect(card.getByText("sandbox-bwrap", { exact: true })).toHaveCount(0);
  expect(state.writes).toEqual([]);
});
