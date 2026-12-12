/**
 * The switches whose settings read is still out, pressed on a phone: Settings › 服务器 ›
 * 公司模式 and Settings › 服务器 › Agent API at 390px wide.
 *
 * The same two states were pinned at the desktop width — 7.310 and 7.312 hold the read and press
 * the knob while it is dead — but every settings page's suite opens the dialog as a centred card
 * with a vertical rail, and at a phone's width the shell is a bottom sheet whose rail is one
 * sideways-scrolling strip (settings-narrow). Nothing yet watched the two together: a sheet whose
 * lower pane scrolls the switch out from under the finger, a strip that swallows the press before
 * it reaches the knob, or a sheet entrance that leaves the section mounted against a different
 * viewport would all have left the desktop tests green while a phone user could flip a switch from
 * a guess at the stored value — the one write these two pages exist to keep single-field and
 * explicit.
 *
 * Two tests, one per page, each holding the page's own `GET /api/admin/settings` and pressing the
 * dead knob before releasing it. The server-global switches live in a data root every spec of the
 * run shares, so each test stores the state it needs over the API before it starts and leaves the
 * page's resting value behind: company mode off, Agent API on.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The phone width the settings-narrow suite measures the shell at. */
test.use({ viewport: { width: 390, height: 844 } });

/** The beta line under the company switch, drawn whether it stands on or off. */
const BETA = "内测功能：可能有不稳定的现象，遇到问题请反馈。";
/** S.settings.agentApiToggle: the Agent API switch's own name. */
const AGENT_SWITCH = "允许 Agent API";
/** S.settings.agentApiOffTitle: the card turning the Agent API switch off asks in. */
const OFF_TITLE = "关闭 Agent API？";

/**
 * Sign in as the seeded administrator, add the mock model the chat page needs (added to the table
 * rather than swapping it, so other specs' rows survive — the rule 7.196 taught), and land on the
 * new-chat page. The drawer that holds the sidebar is how the account row is reached on a phone.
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
  await page.goto(`${BASE}/chat`);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
}

/**
 * The settings dialog, opened the way a person opens it on a phone: the top bar's drawer button,
 * the account row at the drawer's foot, then 设置, then the page named on the rail.
 */
async function openSettings(page, section) {
  const accountRow = page.getByRole("button", { name: ADMIN_ID }).last();
  if (!(await accountRow.isVisible().catch(() => false))) {
    // The top bar has one button; its name is the drawer's contents ("Session"), possibly with
    // an update hint appended, so it is found by its place rather than its words.
    await page.getByRole("banner").getByRole("button").first().click();
  }
  await accountRow.click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: section, exact: true }).click();
  return settings;
}

/**
 * The sheet posture this test is about: as wide as the phone, with the rail as one row. Asserted
 * first, so a layout change that quietly put the desktop card back at this width cannot leave the
 * press assertions running against a shape this file never meant to cover.
 */
async function expectPhoneSheet(page, settings) {
  const viewport = page.viewportSize();
  await expect
    .poll(
      async () => {
        const b = await settings.boundingBox();
        return Math.round(viewport.height - (b.y + b.height));
      },
      { message: "docked to the bottom" },
    )
    .toBe(0);
  const box = await settings.boundingBox();
  expect(box.width, "as wide as the phone").toBeGreaterThanOrEqual(viewport.width - 1);
  const rail = settings.getByRole("navigation", { name: "设置" });
  const tops = await rail
    .getByRole("button")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
  expect(tops.length, "every page is in the strip").toBeGreaterThan(8);
  expect(Math.max(...tops) - Math.min(...tops), "one line").toBeLessThanOrEqual(2);
}

/** The company-mode master switch as the server holds it, written the way another page would. */
async function setMaster(page, on) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, { data: { companyMode: on } });
  expect(res.ok(), `store company mode ${on}`).toBeTruthy();
}

/** The Agent API switch as the server holds it. */
async function setEnabled(page, enabled) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, {
    data: { agentApiEnabled: enabled },
  });
  expect(res.ok(), "put settings").toBeTruthy();
}

/** The bodies of the `PUT /api/admin/settings` this page sends, let through to the real server. */
function recordWrites(page) {
  const writes = [];
  page.on("request", (req) => {
    if (req.method() !== "PUT") return;
    if (new URL(req.url()).pathname !== "/api/admin/settings") return;
    writes.push(req.postDataJSON());
  });
  return writes;
}

/**
 * The held read: the page's own GET waits on a gate the test releases; the fixture's
 * `page.request` is a different context and is not intercepted. Returns the release and a
 * counter, so the test can check the read under it really was the page's.
 */
async function holdSettingsRead(page) {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  const reads = { count: 0 };
  await page.route("**/api/admin/settings", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    reads.count += 1;
    await held;
    await route.fallback();
  });
  return { release, reads };
}

test("company mode: the knob is dead while the read is out, and a press on the sheet does nothing", async ({
  page,
}) => {
  await ready(page);
  // The stored value differs from the component's pre-hydration off, so a page that showed a
  // preset or a guess at the stored value would be visible in the first assertion.
  await setMaster(page, true);
  try {
    const { release, reads } = await holdSettingsRead(page);
    const settings = await openSettings(page, "公司模式");
    await expectPhoneSheet(page, settings);

    const section = settings.locator("section").filter({ hasText: "启用公司模式" });
    const knob = section.getByRole("switch", { name: "启用公司模式" });
    await expect(knob).toBeVisible();
    await expect(knob).toBeDisabled();
    await expect(knob).not.toBeChecked();
    await expect(section.getByText(BETA)).toBeVisible();
    expect(reads.count, "the read under test was the page's own").toBeGreaterThan(0);

    // A press that lands while the read is out does nothing: the click times out on the disabled
    // element, no write leaves, and the knob stays where it was.
    const writes = recordWrites(page);
    await knob.click({ timeout: 1_000 }).catch(() => {});
    expect(writes).toEqual([]);
    await expect(knob).not.toBeChecked();

    // The answer arrives: the knob comes alive on the stored on, and only now takes a flip — one
    // single-field PUT, on the sheet exactly as on the desktop card.
    release();
    await expect(knob).toBeEnabled();
    await expect(knob).toBeChecked();
    await knob.click();
    await expect(knob).not.toBeChecked();
    await expect.poll(() => writes.length).toBe(1);
    expect(writes).toEqual([{ companyMode: false }]);
  } finally {
    await setMaster(page, false);
  }
});

test("Agent API: the knob is dead while the read is out, and a press on the sheet asks nothing", async ({
  page,
}) => {
  await ready(page);
  // The stored value is off while the component's preset is on, so both "which value is shown"
  // and "the press decided nothing" have a wrong answer to catch.
  await setEnabled(page, false);
  try {
    const { release, reads } = await holdSettingsRead(page);
    const settings = await openSettings(page, "Agent API");
    await expectPhoneSheet(page, settings);

    const knob = page.getByRole("switch", { name: AGENT_SWITCH });
    await expect(knob).toBeVisible();
    await expect(knob).toBeDisabled();
    await expect(knob).toHaveAttribute("aria-checked", "true");
    expect(reads.count, "the read under test was the page's own").toBeGreaterThan(0);

    // Pressing a switch that is on would normally ask "关闭 Agent API？" first; while the read is
    // out the press must reach nothing at all — no card, no write, no move.
    const writes = recordWrites(page);
    await knob.click({ timeout: 1_000 }).catch(() => {});
    await expect(page.getByRole("dialog", { name: OFF_TITLE })).toHaveCount(0);
    expect(writes).toEqual([]);
    await expect(knob).toHaveAttribute("aria-checked", "true");

    // The answer arrives: the knob becomes usable and shows the stored off, not the preset.
    release();
    await expect(knob).toBeEnabled();
    await expect(knob).toHaveAttribute("aria-checked", "false");
  } finally {
    // The rest of the suite calls every Agent's API with this switch on.
    await setEnabled(page, true);
  }
});
