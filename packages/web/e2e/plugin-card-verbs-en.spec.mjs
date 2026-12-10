/**
 * The plugin market's user-plugin card in the English interface: the verbs on its action row, the
 * two confirmations they open (update every outdated Agent, delete the plugin from disk), and
 * quick start's pre-filled draft.
 *
 * Every verb is an icon button, so the words a reader actually meets live in the accessible name
 * and the title — both from the dictionaries. This package's vitest has no DOM, so a verb that
 * never entered the English half, or a confirmation still glued to a Chinese one, would only be
 * caught here. `plugin-card-refusal.spec.mjs` asks the other question in Chinese (a refusal keeps
 * the question, reason and card); this spec asks what the English reader meets and proves that
 * cancelling either confirmation sends nothing.
 *
 * The library, the registry, the user plugin directory and the Agent's install snapshot are
 * stubbed with the server's own shapes; `pluginUpdates` is edited into the real Agent summaries,
 * because the server compares against ITS plugin directory, which the stubbed library cannot move.
 * The page, login, Agents and the draft quick start opens are real.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const AGENT = "default_agent";

/** The plugin under test: a user plugin with one skill, so the card carries every verb. */
const PLUGIN = {
  source: "user",
  name: "probe-plugin",
  description: "A probe plugin.",
  descriptionZh: "一个探针插件。",
  version: "2026.12.10.2",
  skills: [
    {
      name: "probe-skill",
      description: "A probe skill.",
      descriptionZh: "一个探针技能。",
      version: "2026.10.22.1",
    },
  ],
  hooks: [],
};

const answer = (route, body) =>
  route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

/** Log in and pin the UI language: nothing stored means Chinese. */
async function ready(page) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.addInitScript(() => localStorage.setItem("penguin.lang", "en"));
}

/** The library, the directory line and the two other lists, each as an empty step around our one card. */
async function stubMarket(page) {
  await page.route("**/api/plugins", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname !== "/api/plugins" || route.request().method() !== "GET")
      return route.fallback();
    await answer(route, {
      groups: [{ id: "probe", title: "Probe", titleZh: "探针", plugins: [PLUGIN] }],
    });
  });
  await page.route("**/api/plugins/registry", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, { plugins: [] });
  });
  await page.route("**/api/plugins/directory", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, { path: "/root/adelie-fork-data/r439/plugins", plugins: [PLUGIN.name] });
  });
  await page.route(/\/api\/projects\/[^/]+\/plugins\/installed/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, { plugins: [] });
  });
}

/**
 * The plugin's copies on the Agents, as the page's install snapshot reads them: `state.installed`
 * decides whether the working Agent holds the skill, so one spec can show the card both ways.
 */
async function stubInstalled(page, state) {
  await page.route("**/api/projects/*/agents/*/skills", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const agentId = new URL(route.request().url()).pathname.split("/").at(-2);
    const installed = agentId === AGENT && state.installed;
    await answer(route, { skills: installed ? PLUGIN.skills : [] });
  });
  await page.route("**/api/projects/*/agents/*/hooks", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, { hooks: [] });
  });
}

/** Serve the real Agent list with our plugin marked as behind the library on the working Agent. */
async function stubOutdatedAgent(page) {
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const list = await (await page.request.get(`${BASE}/api/projects/${projectId}/agents`)).json();
  for (const agent of list.agents) {
    if (agent.agentId !== AGENT) continue;
    agent.pluginUpdates = [
      ...(agent.pluginUpdates ?? []),
      { name: PLUGIN.name, version: PLUGIN.version },
    ];
  }
  await page.route("**/api/projects/*/agents**", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    if (!new URL(route.request().url()).pathname.endsWith("/agents")) return route.fallback();
    await answer(route, list);
  });
}

/** Take over the two writes the confirmations guard, so a cancel can be shown to send nothing. */
async function stubWrites(page, writes) {
  await page.route("**/api/projects/*/agents/*/plugins", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    writes.push({ kind: "update", body: route.request().postDataJSON() });
    await answer(route, { skills: PLUGIN.skills, hooks: [] });
  });
  await page.route("**/api/plugins/*", async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    writes.push({ kind: "delete", path: new URL(route.request().url()).pathname });
    await route.fulfill({ status: 204 });
  });
}

/** The card's verbs, each named by its own dictionary entry plus the plugin's name. */
const updateButton = (page) =>
  page.getByRole("button", {
    name: "Update available: update 1 agent install(s) probe-plugin",
    exact: true,
  });
const quickButton = (page) =>
  page.getByRole("button", { name: "Quick start probe-plugin", exact: true });
const manageButton = (page) =>
  page.getByRole("button", { name: "Manage installs probe-plugin", exact: true });
const exportButton = (page) =>
  page.getByRole("button", { name: "Export plugin probe-plugin", exact: true });
const deleteButton = (page) =>
  page.getByRole("button", { name: "Delete plugin probe-plugin", exact: true });
const search = (page) => page.getByRole("searchbox", { name: "Search plugins" });

test("the card's verbs and its update and delete confirmations read the English half", async ({
  page,
}) => {
  await ready(page);
  const writes = [];
  await stubMarket(page);
  await stubInstalled(page, { installed: true });
  await stubOutdatedAgent(page);
  await stubWrites(page, writes);

  await page.goto("/plugins");
  // The card is installed, so it sits in the folded section: a search opens both and lands on it.
  await search(page).fill(PLUGIN.name);

  // All five verbs are English, and each says the same thing twice — accessible name and hover.
  await expect(updateButton(page)).toHaveAttribute(
    "data-tooltip",
    "Update available: update 1 agent install(s)",
  );
  await expect(quickButton(page)).toHaveAttribute("data-tooltip", "Quick start");
  await expect(manageButton(page)).toHaveAttribute("data-tooltip", "Manage installs");
  await expect(exportButton(page)).toHaveAttribute("data-tooltip", "Export plugin");
  await expect(deleteButton(page)).toHaveAttribute("data-tooltip", "Delete plugin");
  // And no Chinese verb is reachable under the same plugin.
  for (const verb of ["快捷调用", "管理安装", "导出插件", "删除插件", "有新版本"]) {
    await expect(
      page.getByRole("button", { name: new RegExp(`^${verb} .*probe-plugin`) }),
    ).toHaveCount(0);
  }

  // Update: the question names every outdated Agent's old → new version; cancelling sends nothing.
  await updateButton(page).click();
  const update = page.getByRole("dialog", { name: `Update ${PLUGIN.name}` });
  await expect(update).toBeVisible();
  await expect(update.getByText("any local edits are lost", { exact: false })).toBeVisible();
  await expect(update.getByText("General Agent", { exact: true })).toBeVisible();
  await expect(update.getByText("2026.10.22.1 → 2026.12.10.2", { exact: true })).toBeVisible();
  await expect(update.getByRole("button", { name: "Update", exact: true })).toBeVisible();
  await update.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(update).toHaveCount(0);
  expect(writes).toEqual([]);

  // Delete: the question says the directory goes from disk; cancelling sends nothing either.
  await deleteButton(page).click();
  const remove = page.getByRole("dialog", { name: `Delete ${PLUGIN.name}` });
  await expect(remove).toBeVisible();
  await expect(
    remove.getByText(
      `Delete the user plugin ${PLUGIN.name}? Its directory is removed from disk and cannot be recovered.`,
      { exact: true },
    ),
  ).toBeVisible();
  await expect(remove.getByRole("button", { name: "Delete plugin", exact: true })).toBeVisible();
  await remove.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(remove).toHaveCount(0);
  expect(writes).toEqual([]);
  // Both cards are gone only from the screen's dialog layer — the plugin is still on disk.
  await expect(deleteButton(page)).toBeVisible();
});

test("quick start waits for the install, then pre-fills the English invocation", async ({
  page,
}) => {
  await ready(page);
  const state = { installed: false };
  await stubMarket(page);
  await stubInstalled(page, state);

  await page.goto("/plugins");
  await search(page).fill(PLUGIN.name);

  // Nothing of the plugin on the working Agent: the button is there, disabled, and its hover says
  // why — in English.
  await expect(quickButton(page)).toBeVisible();
  await expect(quickButton(page)).toBeDisabled();
  await expect(quickButton(page)).toHaveAttribute(
    "data-tooltip",
    "Install this plugin on the current agent first to quick-start",
  );

  // The install lands: the card offers the verb, and it pre-fills the invocation in the active
  // dictionary with one of the plugin's skills pre-selected.
  state.installed = true;
  await page.reload();
  await search(page).fill(PLUGIN.name);
  await expect(quickButton(page)).toBeEnabled();
  await expect(quickButton(page)).toHaveAttribute("data-tooltip", "Quick start");
  await quickButton(page).click();

  await page.waitForURL(/\/chat\/new$/);
  await expect(page.getByPlaceholder(/^Type a message/)).toHaveValue("use the probe-skill skill");
  await expect(page.getByRole("button", { name: "Choose agent" })).toContainText("General Agent");
});
