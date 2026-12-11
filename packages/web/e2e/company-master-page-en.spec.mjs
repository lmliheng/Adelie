/**
 * The company-mode master switch in the English interface: the same two paths
 * `company-master-page.spec.mjs` holds in Chinese — flipping it on and the shell drawing the
 * work-mode switch without a reload, flipping it off and the mode switch going away with the
 * organization routes — arriving through the English halves of every name and sentence.
 *
 * The page's copy comes from the app's own dictionaries, and this package's vitest has no DOM:
 * a label that never entered the English half (or the beta notice still glued to the Chinese
 * one) would only be caught by a browser, and the Chinese spec cannot see any of it. The
 * interface starts in Chinese when nothing is stored (state/locale.tsx: this product is written
 * for a Chinese-reading owner first), so the stored choice is primed before the first load
 * rather than switched through the General page — that page has its own spec, and this file is
 * about what the company page reads once the language is English.
 *
 * Company mode is server-global and off on a fresh server, and the whole suite shares one data
 * root: every case stores the state it needs over the API before it starts and puts the switch
 * back to off afterwards, so the specs that expect the mode off still find it so.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The beta line under the switch, drawn whether the switch stands on or off (English half). */
const BETA = "Beta: it may be unstable; please report what you hit.";
/** The same line in the Chinese dictionary: an English reader must never be shown this one. */
const BETA_ZH = "内测功能：可能有不稳定的现象，遇到问题请反馈。";

/**
 * Sign in as the seeded administrator and make sure the Project has a model (the onboarding
 * overlay covers the page without one). The model row is ADDED to the table rather than swapping
 * the table for it: the suite shares one data root, and other specs' rows have to survive this
 * one — the rule 7.196 already taught (`asr-refusal-once`).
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

/** The server's stored master switch, written the way another page would — never through this one. */
async function setMaster(page, on) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, { data: { companyMode: on } });
  expect(res.ok(), `store company mode ${on}`).toBeTruthy();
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

/** The section element holding the switch, so both the switch and its line are read together. */
function sectionOf(settings) {
  return settings.locator("section").filter({ hasText: "Enable company mode" });
}

/** The shell's Development | Company switch, which exists only while the mode is available. */
function workModeGroup(page) {
  return page.getByRole("group", { name: "Work mode" });
}

/**
 * Every `PUT /api/admin/settings` the page itself sends, body included. Listening on the page
 * rather than stubbing the route keeps the real server writing; it also tells a write asked for
 * twice (or one carrying more fields than it changed) from the single one-field PUT this page is.
 */
function recordWrites(page) {
  const writes = [];
  page.on("request", (req) => {
    if (req.method() !== "PUT") return;
    if (new URL(req.url()).pathname !== "/api/admin/settings") return;
    writes.push(req.postDataJSON());
  });
  return writes;
}

test("the flip, the beta line and the shell's mode switch read in English", async ({ page }) => {
  await ready(page);
  await setMaster(page, false);
  try {
    const writes = recordWrites(page);
    await page.goto("/");
    // The precondition every sentence below rests on: the tree is English.
    await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("en");
    await expect(page.getByPlaceholder(/Type a message/)).toBeVisible();
    // Off on the server, off here: no switch to switch, not even a disabled one.
    await expect(workModeGroup(page)).toHaveCount(0);

    const settings = await openSettings(page, "Company mode");
    const section = sectionOf(settings);
    const knob = section.getByRole("switch", { name: "Enable company mode" });
    // The switch opens on the stored value, off — and the page it sits on is the English half.
    await expect(knob).toBeEnabled();
    await expect(knob).not.toBeChecked();
    await expect(section.getByText(BETA)).toBeVisible();
    // The Chinese halves are not what an English reader gets, in either the label or the line.
    await expect(settings.getByText("启用公司模式")).toHaveCount(0);
    await expect(settings.getByText(BETA_ZH)).toHaveCount(0);

    await knob.click();
    await expect(knob).toBeChecked();
    // One request, one field: nothing else of the stored settings is resent by a flip.
    await expect.poll(() => writes.length).toBe(1);
    expect(writes).toEqual([{ companyMode: true }]);

    // The personal switch on General follows the master at once, under its English name.
    await settings.getByRole("button", { name: "General", exact: true }).click();
    await expect(settings.getByRole("switch", { name: "Company mode", exact: true })).toBeVisible();

    // Closing the dialog is not a reload: the shell's own switch has to be there already,
    // because the page re-read /api/me after writing.
    await settings.getByRole("button", { name: "Close" }).click();
    await expect(settings).toBeHidden();
    await expect(workModeGroup(page)).toBeVisible();
    // Bringing the switch back must not move the reader into the mode: they stay in Development.
    await expect(
      workModeGroup(page).getByRole("button", { name: "Development", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    const stored = await (await page.request.get(`${BASE}/api/admin/settings`)).json();
    expect(stored.settings.companyMode).toBe(true);
  } finally {
    await setMaster(page, false);
  }
});

test("turning it off takes the English mode switch away and 404s the organization routes", async ({
  page,
}) => {
  await ready(page);
  await setMaster(page, true);
  try {
    const writes = recordWrites(page);
    await page.goto("/");
    await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("en");
    const group = workModeGroup(page);
    await expect(group).toBeVisible();
    // The two options read in English too: this is the control an English reader loses. The
    // beta tag rides on the word it qualifies, so the option's accessible name carries it.
    await expect(group.getByRole("button", { name: "Company · Beta", exact: true })).toBeVisible();

    const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
      .projectId;

    const settings = await openSettings(page, "Company mode");
    const knob = sectionOf(settings).getByRole("switch", { name: "Enable company mode" });
    await expect(knob).toBeChecked();

    await knob.click();
    await expect(knob).not.toBeChecked();
    await expect.poll(() => writes.length).toBe(1);
    expect(writes).toEqual([{ companyMode: false }]);

    // The shell and the server agree without a reload: the switch is gone, and the routes the
    // switch leads to answer the server's own refusal.
    await settings.getByRole("button", { name: "Close" }).click();
    await expect(settings).toBeHidden();
    await expect(group).toHaveCount(0);

    const orgs = await page.request.get(`${BASE}/api/projects/${projectId}/organizations`);
    expect(orgs.status()).toBe(404);
    expect((await orgs.json()).error.code).toBe("company_mode_off");

    // The personal switch is gone with the master: nothing on General claims a mode nobody can enter.
    const again = await openSettings(page, "General");
    await expect(again.getByRole("switch", { name: "Company mode", exact: true })).toHaveCount(0);
  } finally {
    await setMaster(page, false);
  }
});
