/**
 * A settings group that reports work in progress is read again every couple of seconds, and
 * only its notices and its actions are taken from that read.
 *
 * Two things a person can do while a group says it is running (`plugins-section.tsx`'s
 * `inProgress` effect), and this package's vitest has no DOM to watch either of them:
 *
 * 1. Typing a draft elsewhere on the page. The scheduled read replaces a card's `notices` and
 *    `actions` and nothing else, so the box being typed in keeps its text. A read that adopted
 *    the whole entry would put the saved value back and lose the typing.
 * 2. Reading a card while the machine answers nothing. A failed poll leaves every card as it was
 *    and schedules the same read again — the schedule is what eventually shows a finished
 *    install, so a failure must not end it.
 *
 * A development data root declares no group that reports progress, so the settings read is
 * served from a fixture; the page itself is real code, against the real server and data root.
 * The fixture's own document follows the answers (a finished read keeps answering finished, or
 * the next poll would put the progress line back).
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The group: one switch, one box to type a draft into, and a live head that changes with state. */
const CARD = {
  name: "sandbox",
  configuration: {
    title: "Sandbox",
    titleZh: "沙盒",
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
};

/** The action the group offers while it is installing. */
const ACTION = {
  id: "initialize",
  title: "Initialize sandbox distro",
  titleZh: "初始化沙盒发行版",
};

/** The in-flight line the read answers with. */
const PROGRESS = "正在初始化沙盒发行版……";
/** The quiet line the finished read answers with. */
const DONE = "沙盒已就绪。";
/** What the person types while the group is busy: a draft the poll must not overwrite. */
const DRAFT = "bwrap from a draft";
/** The reason the failing poll answers with (the page must not show it anywhere). */
const REFUSED = "the machine is busy right now";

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

/**
 * Serve the settings read from `state`: `state.reads` counts every GET, `state.finished` says
 * whether the head is the progress line or the finished one, and `state.refuseNext` makes that
 * many reads answer 500 first. Any other request falls through to the real server.
 */
async function stubConfig(page, state) {
  const plugins = () => [
    {
      ...CARD,
      notices: state.finished
        ? [{ tone: "muted", text: "The sandbox is ready.", textZh: DONE }]
        : [{ tone: "progress", text: "Initializing the sandbox distro…", textZh: PROGRESS }],
      actions: state.finished ? [] : [ACTION],
    },
  ];
  await page.route("**/api/admin/plugin-config**", async (route) => {
    const req = route.request();
    if (new URL(req.url()).pathname !== "/api/admin/plugin-config") return route.fallback();
    if (req.method() !== "GET") return route.fallback();
    state.reads += 1;
    if (state.refuseNext > 0) {
      state.refuseNext -= 1;
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "plugin_config_unreadable", message: REFUSED } }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ plugins: plugins() }),
    });
  });
}

/** The card the read answers with. */
function card(settings) {
  return settings.locator('[data-plugin-config="sandbox"]');
}

test("a progress notice is read again on its own; the finished read replaces the head and leaves the draft alone", async ({
  page,
}) => {
  await ready(page);
  const state = { reads: 0, finished: false, refuseNext: 0 };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const group = card(settings);
  await expect(group.getByText(PROGRESS, { exact: true })).toBeVisible();
  await expect(group.getByRole("button", { name: ACTION.titleZh, exact: true })).toBeVisible();

  // What a person types while the group is busy: it belongs to the page, not to the machine.
  const runner = group.getByRole("textbox", { name: "bwrap 程序", exact: true });
  await runner.fill(DRAFT);
  await expect(runner).toHaveValue(DRAFT);

  // Nothing was clicked: the read the page already has says "in progress", and that alone makes
  // it read again a couple of seconds later.
  const before = state.reads;
  await expect.poll(() => state.reads, { timeout: 15_000 }).toBeGreaterThan(before);

  // The machine finishes; the next scheduled read brings the finished head.
  state.finished = true;
  await expect(group.getByText(DONE, { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(group.getByText(PROGRESS, { exact: true })).toHaveCount(0);
  await expect(group.getByRole("button", { name: ACTION.titleZh, exact: true })).toHaveCount(0);
  // Only the head moved: the box still holds what the person typed.
  await expect(runner).toHaveValue(DRAFT);

  // Nothing reports progress any more, so the schedule ends: no further read arrives.
  const settled = state.reads;
  await page.waitForTimeout(2_600);
  expect(state.reads).toBe(settled);
});

test("a poll that fails leaves every card as it was and reads again", async ({ page }) => {
  await ready(page);
  const state = { reads: 0, finished: false, refuseNext: 0 };
  await stubConfig(page, state);

  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const group = card(settings);
  await expect(group.getByText(PROGRESS, { exact: true })).toBeVisible();

  // The next scheduled read is refused: the card keeps its head and its button, and the reason
  // goes nowhere (a toast about a background read six seconds ago would be the only account of
  // it on a page that did not change).
  state.refuseNext = 1;
  const before = state.reads;
  await expect.poll(() => state.reads, { timeout: 15_000 }).toBeGreaterThan(before);
  await expect(group.getByText(PROGRESS, { exact: true })).toBeVisible();
  await expect(group.getByRole("button", { name: ACTION.titleZh, exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "通知" }).getByText(REFUSED)).toHaveCount(0);

  // A refusal does not end the schedule: the retry is what shows the finished install.
  state.finished = true;
  await expect(group.getByText(DONE, { exact: true })).toBeVisible({ timeout: 15_000 });
});
