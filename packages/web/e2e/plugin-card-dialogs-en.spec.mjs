/**
 * The two dialogs a plugin card opens — the detail Modal and the manage-installs Modal — in the
 * English interface.
 *
 * Both dialogs are built from the app's own dictionaries, and this package's vitest has no DOM:
 * a label that never entered the English half, or a verb still glued to a Chinese one, would only
 * be caught by a browser. The two dialogs also carry behavior written nowhere but in comments:
 *
 * 1. The detail Modal's groups come from the files response's paths — one directory per skill,
 *    SKILL.md leading it, and the hook package's scripts under a group named by the dictionary
 *    (`Hooks`), so that last label is the one that has to be translated. The first file of the
 *    first group opens on arrival, and the card's own metadata line is repeated under the title.
 * 2. The "View market entry" link is drawn only when the shelf has an entry for this plugin's
 *    package — no entry, no link (rather than a broken one).
 * 3. Install from a row is one request with no confirmation, and a write that moves the Agent the
 *    page works with closes the list; uninstall is a confirmation first, and cancelling it sends
 *    nothing and leaves the row as it was.
 *
 * The library, the registry index, the plugin's files and the per-Agent install snapshot are
 * stubbed at `page.route` — the real ones depend on which plugins the machine running the suite
 * ships. Their shapes are the server's own (`PluginLibraryResponse`, `PluginIndexResponse`,
 * `PluginFilesResponse`, `AgentSkillsResponse` / `AgentHooksResponse`); the page, login, Agents,
 * model and data root are real.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** One user plugin: a skill and a hook package, so both kinds of tree group exist. */
const PLUGIN = {
  source: "user",
  name: "probe-plugin",
  description: "A probe plugin for the browser suite.",
  descriptionZh: "浏览器套件用的探针插件。",
  version: "2026.12.10.1",
  skills: [
    {
      name: "probe-skill",
      description: "A probe skill.",
      descriptionZh: "一个探针技能。",
      version: "2026.12.10.1",
    },
  ],
  hooks: ["stop", "user_prompt"],
};

/** What the plugin ships, exactly as `GET /api/plugins/:name/files` answers it. */
const FILES = {
  "skills/probe-skill/SKILL.md": "---\nname: probe-skill\n---\nBody of the probe skill.\n",
  "skills/probe-skill/reference/notes.md": "# Notes\n\nRead on demand.\n",
  "hooks/stop.mjs": "export default () => {};\n",
};

/** The shelf's entry for this plugin's package: same name, same version, so the link appears. */
const ENTRY = {
  name: "@demo/probe-plugin",
  version: PLUGIN.version,
  description: "A probe plugin package.",
  authors: ["Ada"],
  license: "MIT",
};

/**
 * Sign in as the seeded administrator and give the Project a model — the onboarding overlay
 * covers the page without one. The row is ADDED to the table rather than swapping it, because
 * the suite shares one data root with other specs (7.196).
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
  // The stored choice, before the app boots (state/locale.tsx: nothing stored means Chinese).
  await page.addInitScript(() => localStorage.setItem("penguin.lang", "en"));
}

/**
 * The plugin's copies, as the page's snapshot reads them: nothing installed until `state.installed`
 * is flipped (which a case does after the install write answers), and one per-Agent skills/hooks
 * pair otherwise. The install write itself is taken over too — the real one would put a fixture
 * plugin on the data root — and its answer is the same shape the server sends.
 */
async function stubCopies(page, state) {
  const answer = (route, body) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/projects/*/agents/*/skills", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return answer(route, { skills: state.installed ? PLUGIN.skills : [] });
  });
  await page.route("**/api/projects/*/agents/*/hooks", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return answer(route, { hooks: [] });
  });
  await page.route("**/api/projects/*/agents/*/plugins", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    state.writes.push(route.request().postDataJSON());
    state.installed = true;
    return answer(route, {
      skills: PLUGIN.skills.map((s) => ({ name: s.name, version: s.version })),
      hooks: [],
    });
  });
  await page.route("**/api/projects/*/agents/*/skills/*", async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    state.writes.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 204 });
  });
}

/** The page's reads — library, registry, plugin files — from fixtures. */
async function stubPageReads(page) {
  const answer = (route, body) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/plugins**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/plugins") {
      return answer(route, {
        groups: [{ id: "probe", title: "Probe", titleZh: "探针", plugins: [PLUGIN] }],
      });
    }
    if (url.pathname === "/api/plugins/registry") {
      return answer(route, { plugins: [ENTRY] });
    }
    if (url.pathname === `/api/plugins/${PLUGIN.name}/files`) {
      return answer(route, { files: FILES });
    }
    return route.fallback();
  });
}

/** Entry every case shares: the page with the one card, its copies still "not installed". */
async function openPage(page, state) {
  await ready(page);
  await stubPageReads(page);
  await stubCopies(page, state);
  await page.goto("/plugins");
  await expect(page.getByRole("heading", { level: 1, name: "Plugins" })).toBeVisible();
  await expect(page.getByText(PLUGIN.name, { exact: true })).toBeVisible();
}

const manageButton = (page) =>
  page.getByRole("button", { name: `Manage installs ${PLUGIN.name}`, exact: true });

/** The lines an English reader must never meet inside these dialogs. */
const CHINESE = ["管理安装", "卸载", "钩子", "文件树", "下载", "查看市场条目"];

async function expectNoChinese(scope) {
  for (const line of CHINESE) {
    await expect(scope.getByText(line, { exact: false })).toHaveCount(0);
  }
}

test("the detail Modal reads its title, metadata, hooks group and preview in English", async ({
  page,
}) => {
  const state = { installed: false, writes: [] };
  await openPage(page, state);

  // The card's body is the button that opens the detail (its accessible name starts with the
  // plugin's name, which is also the Modal's title).
  await page.getByText(PLUGIN.name, { exact: true }).click();
  const dialog = page.getByRole("dialog", { name: PLUGIN.name });
  await expect(dialog).toBeVisible();

  // Header: the full description and the card's metadata line, in English.
  await expect(dialog.getByText(PLUGIN.description, { exact: true })).toBeVisible();
  await expect(dialog.getByText(`v${PLUGIN.version}`, { exact: false })).toBeVisible();
  // The metadata line is one paragraph (`v… · <relative date> · not used yet`), so this reads it
  // as a substring rather than insisting on the whole line's date wording.
  await expect(dialog.getByText("not used yet")).toBeVisible();

  // The hook points are identifiers, and the group the hook package's scripts land in is a
  // dictionary label — the one word here that has to be translated.
  await expect(dialog.getByText("stop", { exact: true })).toBeVisible();
  await expect(dialog.getByText("user_prompt", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Hooks", { exact: true })).toBeVisible();

  // The link to the plugin package's market page is drawn because the shelf has an entry, and it
  // points at the entry's whole specifier.
  const market = dialog.getByRole("link", { name: "View market entry", exact: true });
  await expect(market).toBeVisible();
  await expect(market).toHaveAttribute("href", "/plugins/registry/@demo/probe-plugin");

  // The first file opens on arrival: SKILL.md's body, frontmatter stripped, and the tree the
  // groups are drawn into is labelled from the dictionary.
  await expect(dialog.getByText("Body of the probe skill.")).toBeVisible();
  await expect(dialog.getByRole("tree", { name: "File tree", exact: true })).toBeVisible();

  await expectNoChinese(dialog);
});

test("the manage-installs list stays English through install and the uninstall question", async ({
  page,
}) => {
  const state = { installed: false, writes: [] };
  await openPage(page, state);

  await manageButton(page).click();
  const list = page.getByRole("dialog", { name: `Manage installs: ${PLUGIN.name}` });
  await expect(list).toBeVisible();

  // Nothing is installed: one row per Agent, its verb "Install".
  const installRow = list.getByRole("button", { name: /^Install / }).first();
  await expect(installRow).toBeVisible();
  await expect(installRow).toHaveText("Install");

  // Install is one request with no question, and a write that moves the working Agent closes the
  // list (that Agent is the one whose state files the card).
  await installRow.click();
  await expect(list).toHaveCount(0);
  expect(state.writes).toEqual([{ names: [PLUGIN.name] }]);

  // Reopened, the same row is the installed copy: the verb reads "Installed" and its accessible
  // name is the uninstall it would run. The card has moved into the installed section, which
  // starts folded — a person opens it before reaching the card again.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Plugins" })).toBeVisible();
  const installedSection = page.getByRole("button", {
    name: "Installed plugins (1)",
    exact: true,
  });
  await installedSection.click();
  await expect(installedSection).toHaveAttribute("aria-expanded", "true");
  await manageButton(page).click();
  const installedRow = page
    .getByRole("dialog", { name: `Manage installs: ${PLUGIN.name}` })
    .getByRole("button", { name: /^Uninstall / })
    .first();
  await expect(installedRow).toBeVisible();
  // The button carries both words; CSS shows "Installed" until hover, when it becomes "Uninstall".
  await expect(installedRow.getByText("Installed", { exact: true })).toBeVisible();
  await expect(installedRow.getByText("Uninstall", { exact: true })).toBeHidden();

  // Uninstall asks first, in English, naming the Agent; cancelling sends nothing and leaves the
  // row where it was.
  await installedRow.click();
  const confirm = page.getByRole("dialog", { name: `Uninstall ${PLUGIN.name}` });
  await expect(confirm).toBeVisible();
  await expect(confirm.getByText(new RegExp(`^Uninstall ${PLUGIN.name} from .+\\?`))).toBeVisible();
  await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(confirm).toHaveCount(0);
  expect(state.writes).toEqual([{ names: [PLUGIN.name] }]);
  await expect(installedRow).toBeVisible();
  // The button carries both words; CSS shows "Installed" until hover, when it becomes "Uninstall".
  await expect(installedRow.getByText("Installed", { exact: true })).toBeVisible();
  await expect(installedRow.getByText("Uninstall", { exact: true })).toBeHidden();

  await expectNoChinese(page.getByRole("dialog", { name: `Manage installs: ${PLUGIN.name}` }));
});
