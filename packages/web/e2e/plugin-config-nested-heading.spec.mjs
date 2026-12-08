/**
 * A CHILD settings group's own head — its live notices and the actions it offers — drawn inside
 * its parent's card, and gone while the child's own switch is off.
 *
 * The parent rule (`parent: "sandbox"`) is the page's, and this package's vitest has no DOM. The
 * suite now covers the child's fields and Save riding with the card (plugin-config-nested.spec),
 * but the other half of a group's head had nothing watching it in the browser: a notice sits
 * under the child's own title inside the parent's card — the attention strip, the quiet line,
 * and the details a notice will disclose — and an action draws its button there, asks through
 * the one shared confirmation named by the child's own action, and answers the machine's groups
 * back into the cards. `ConfigHeading` hides all of that while the group's switch is off (only
 * its title is drawn), which for a child means the parent card keeps its own head and fields.
 *
 * A development data root never declares such a child (`shipped` is empty until
 * `scripts/build-plugins.mjs` lays a prefix, and the install route does not offer a hand-placed
 * package), so the settings read and the action write are served from a fixture here; everything
 * the page does with them is real code. Server-side semantics of `parent` (settling the card
 * after a child save, refusing an undeclared group) are held by
 * `packages/server/test/plugin-config.test.ts`.
 *
 * The configuration is server-global; the fixture answers both writes, so a case leaves nothing
 * behind.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The parent card the child is drawn in, with a quiet notice of its own to tell the two apart. */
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
  notices: [{ tone: "muted", text: "The sandbox is enforcing.", textZh: "沙盒正在生效。" }],
};

/** The child: its own switch, its own live head — one attention notice, one quiet one, one action. */
const CHILD = {
  name: "sandbox-bwrap",
  parent: "sandbox",
  configuration: {
    title: "Bubblewrap",
    titleZh: "Bubblewrap",
    switch: "enabled",
    properties: {
      enabled: { type: "boolean", title: "Enabled", titleZh: "启用" },
      runner: {
        type: "string",
        title: "bwrap program",
        titleZh: "bwrap 程序",
        placeholder: "bwrap",
      },
    },
  },
  values: { enabled: true, runner: "/opt/probe/bwrap" },
  notices: [
    {
      tone: "attention",
      text: "No usable shell isolation on this machine.",
      textZh: "这台机器上没有可用的外壳隔离。",
      details: "The kernel refuses user namespaces.\nEnabling them needs a reboot.",
      detailsZh: "内核拒绝了用户命名空间。\n打开它们需要重启。",
    },
    { tone: "muted", text: "The bundled bwrap is used.", textZh: "使用的是插件自带的 bwrap。" },
  ],
  actions: [
    {
      id: "initialize",
      title: "Initialize sandbox distro",
      titleZh: "初始化沙盒发行版",
      description: "Sets up the distribution this backend runs in.",
      descriptionZh: "准备好这个后端运行所在的发行版。",
    },
  ],
};

/** The action's button, in the zh dictionary the suite runs in. */
const ACTION = "初始化沙盒发行版";
/** The sentence the shared confirmation shows for it (this server: `machine === null`). */
const ASKED = "在本机上执行「初始化沙盒发行版」？";
/** The hint drawn beside the button — the action's own description. */
const ACTION_HINT = "准备好这个后端运行所在的发行版。";
/** The child's notice with details, and the fold that discloses them. */
const NOTICE = "这台机器上没有可用的外壳隔离。";
const FOLD = "说明：Bubblewrap";
const DETAIL = "内核拒绝了用户命名空间。";
/** What a started action answers with: it reports progress, so the confirmation may close. */
const STARTED = "初始化已开始，进度显示在 Bubblewrap 卡片上。";
/** The in-flight notice the answer carries, replacing the one the read gave. */
const PROGRESS = "正在初始化沙盒发行版……";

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
 * Serve the parent card with the child inside it and answer the action write. `state.child` is
 * the document the read answers with (a landed answer replaces it, so a later read shows what
 * the page just adopted); `state.answer` says what the write answers, and `state.posts` keeps
 * every write the tests can count.
 */
async function stubConfig(page, state) {
  const plugins = () => [
    { ...PARENT, notices: PARENT.notices },
    { ...CHILD, values: { ...CHILD.values, ...state.child.values }, ...state.child.head },
  ];
  await page.route("**/api/admin/plugin-config**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === "/api/admin/plugin-config/action") {
      state.posts.push(req.postDataJSON());
      return state.answer(route, plugins);
    }
    if (path !== "/api/admin/plugin-config") return route.fallback();
    if (req.method() !== "GET") return route.fallback();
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

test("a child group's notices and action are drawn inside its parent's card", async ({ page }) => {
  await ready(page);
  const state = {
    child: { values: {}, head: {} },
    posts: [],
    answer: (route, plugins) => {
      // The answer's groups replace the cards, and the progress notice makes the page read them
      // again every couple of seconds — so the fixture's own copy has to say what was answered,
      // or that read would put the old head back.
      state.child.head = {
        notices: [{ tone: "progress", text: "Initializing the distro…", textZh: PROGRESS }],
        actions: [],
      };
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, message: STARTED, plugins: plugins() }),
      });
    },
  };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  await expect(settings.locator("[data-plugin-config]")).toHaveCount(1);
  const card = parentCard(settings);
  await expect(card).toBeVisible();

  // The child's head is in the parent's card: its attention notice and the quiet line under it,
  // both under the child's own title — not the parent's.
  await expect(card.getByText(NOTICE, { exact: true })).toBeVisible();
  await expect(card.getByText("使用的是插件自带的 bwrap。", { exact: true })).toBeVisible();
  await expect(card.getByText("沙盒正在生效。", { exact: true })).toBeVisible();
  // A notice's details sit behind its own fold and disclose on request.
  const fold = card.getByRole("button", { name: FOLD, exact: true });
  await expect(fold).toBeVisible();
  await expect(card.getByText(DETAIL, { exact: true })).toHaveCount(0);
  await fold.click();
  await expect(card.getByText(DETAIL)).toBeVisible();
  await fold.click();
  await expect(card.getByText(DETAIL, { exact: true })).toHaveCount(0);

  // The action is a button in the child's head with its own description beside it, and the card
  // still has one Save (the child has no card of its own to carry the buttons).
  const run = card.getByRole("button", { name: ACTION, exact: true });
  await expect(run).toBeVisible();
  await expect(card.getByText(ACTION_HINT, { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "保存", exact: true })).toHaveCount(1);

  // It asks through the one shared confirmation, named by the child's own action...
  await run.click();
  const dialog = page.getByRole("dialog", { name: "执行插件操作" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(ASKED);
  // ...and the write names the child, not the card it is drawn in.
  await dialog.getByRole("button", { name: "执行", exact: true }).click();
  await expect.poll(() => state.posts.length).toBe(1);
  expect(state.posts[0]).toEqual({ name: CHILD.name, action: "initialize" });
  // A started action closes the confirmation and says so, and the answered groups replace the
  // cards: the child's attention notice is gone, its progress line is there, its button is not.
  await expect(dialog).toHaveCount(0);
  await expect(toastArea(page)).toContainText(STARTED);
  await expect(card.getByText(PROGRESS, { exact: true })).toBeVisible();
  await expect(card.getByText(NOTICE, { exact: true })).toHaveCount(0);
  await expect(card.getByRole("button", { name: ACTION, exact: true })).toHaveCount(0);
  expect(state.posts).toHaveLength(1);
});

test("a refused child action keeps the confirmation, its reason and the card", async ({ page }) => {
  await ready(page);
  const REFUSAL = { code: "plugin_action_refused", message: "the machine is busy right now" };
  const NOT_RUN = "Another task is still running on this card.";
  const state = {
    child: { values: {}, head: {} },
    posts: [],
    answer: (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: REFUSAL }),
      }),
  };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const card = parentCard(settings);
  await card.getByRole("button", { name: ACTION, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "执行插件操作" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "执行", exact: true }).click();

  // The reason stays in the confirmation that asked — not a toast — and the card is untouched.
  await expect(dialog.getByText(REFUSAL.message)).toBeVisible();
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(card.getByText(NOTICE, { exact: true })).toBeVisible();
  expect(state.posts).toHaveLength(1);

  // The group's own `ok: false` keeps it open with the group's words; the same button retries.
  state.answer = (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: false, message: NOT_RUN, plugins: [PARENT, CHILD] }),
    });
  await dialog.getByRole("button", { name: "执行", exact: true }).click();
  await expect(dialog.getByText(NOT_RUN)).toBeVisible();
  await expect(dialog).toBeVisible();
  expect(state.posts).toHaveLength(2);

  state.answer = (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, message: STARTED, plugins: [PARENT, CHILD] }),
    });
  await dialog.getByRole("button", { name: "执行", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(toastArea(page)).toContainText(STARTED);
  expect(state.posts).toHaveLength(3);
});

/** The notification region: a refusal must not be announced there (that is the old toast). */
function notifications(page) {
  return page.getByRole("region", { name: "通知" });
}

test("with the child's own switch off, only its title is drawn", async ({ page }) => {
  await ready(page);
  const state = { child: { values: { enabled: false }, head: {} }, posts: [], answer: () => {} };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const card = parentCard(settings);
  // The card draws the parent's switch first and the child's after it; the last is the child's.
  const knob = card.getByRole("switch", { name: "启用", exact: true }).last();
  await expect(card).toBeVisible();
  await expect(knob).not.toBeChecked();
  // Off, the child says what it is and nothing else: no notice, no fold, no button, no field —
  // while the parent's own notice is still there (this is the child's switch, not the card's).
  await expect(card.getByText("Bubblewrap", { exact: true })).toBeVisible();
  await expect(card.getByText(NOTICE, { exact: true })).toHaveCount(0);
  await expect(card.getByRole("button", { name: FOLD, exact: true })).toHaveCount(0);
  await expect(card.getByRole("button", { name: ACTION, exact: true })).toHaveCount(0);
  await expect(card.getByRole("textbox", { name: "bwrap 程序", exact: true })).toHaveCount(0);
  await expect(card.getByText("沙盒正在生效。", { exact: true })).toBeVisible();

  // Turning it on draws the head back — the draft decides, no save in between — and writes
  // nothing: the child's head belongs to the machine's answer, not to the page's store.
  await knob.click();
  await expect(card.getByText(NOTICE, { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: ACTION, exact: true })).toBeVisible();
  expect(state.posts).toEqual([]);

  // Turning it back off puts it away again, still without a write.
  await knob.click();
  await expect(card.getByText(NOTICE, { exact: true })).toHaveCount(0);
  expect(state.posts).toEqual([]);
});
