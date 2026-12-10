/**
 * The plugin market's list page in the English interface: the two section heads, the directory
 * line, the filter column, the search box, a module row, and the verbs on both kinds of row.
 *
 * The page's copy comes from the app's own dictionaries, and this package's vitest has no DOM —
 * a label that never entered the English half (or a verb still glued to a Chinese one) would
 * only be caught by a browser. The list is also where four different row shapes meet: a library
 * card (per Agent), a module plugin the Project asks for, a shipped module it does not, and a
 * published entry the build does not carry. Each draws its own English verbs.
 *
 * The library, registry, directory and deployment reads are stubbed at `page.route`: the real
 * ones depend on the machine running the suite (which plugins it ships) and would make the
 * asserted rows untestable. Their shapes are the server's own — `PluginLibraryResponse`,
 * `PluginIndexResponse`, `PluginDirectoryResponse`, `InstalledPluginsResponse` — and the page,
 * login, Agents, model and data root are real.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** One library plugin, grouped under a category whose English half differs from the Chinese one. */
const GROUPS = [
  {
    id: "demo",
    title: "Demo plugins",
    titleZh: "演示插件",
    plugins: [
      {
        source: "builtin",
        name: "demo-kit",
        description: "Demo skills from the fixture build.",
        descriptionZh: "夹具构建自带的演示技能。",
        version: "2026.12.1.1",
        skills: [{ name: "demo-run", description: "Run the demo", descriptionZh: "跑一下演示" }],
        hooks: [],
      },
    ],
  },
];

/** The registry: the shipped module this Project lists, one it does not, and one it does not ship. */
const INDEX = [
  {
    name: "@adelie/sandbox-bwrap",
    version: "0.3.0",
    description: "Sandbox that runs agent commands in bubblewrap.",
    authors: ["Adelie"],
    license: "Apache-2.0",
    categories: ["sandbox"],
    keywords: ["linux"],
    updatedAt: 1765000000,
  },
  {
    name: "@adelie/sandbox-dsh",
    version: "0.2.0",
    description: "Sandbox driven by a remote shell host.",
    authors: ["Adelie"],
    license: "Apache-2.0",
    categories: ["sandbox"],
  },
  {
    name: "@demo/published",
    version: "1.0.0",
    description: "A published plugin this build does not carry.",
    authors: ["Ada"],
    license: "MIT",
    keywords: ["demo"],
  },
];

/** What this Project asks for: one shipped module, running here; the other shipped one is offerable. */
const DEPLOYMENT = {
  plugins: [
    {
      specifier: "@adelie/sandbox-bwrap",
      active: true,
      builtin: true,
      modules: [],
      replaces: [],
      everywhere: true,
      machines: [],
      here: true,
    },
  ],
  shipped: ["@adelie/sandbox-bwrap", "@adelie/sandbox-dsh"],
  file: ".project_config.toml",
  machineId: "probe-machine",
  restartPending: false,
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

/** Answer the page's four reads from fixtures; `seen` records which of them were asked for. */
async function stubMarket(page, seen) {
  const answer = (route, body) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/plugins**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/plugins") {
      seen.push("library");
      return answer(route, { groups: GROUPS });
    }
    if (url.pathname === "/api/plugins/registry") {
      seen.push("registry");
      return answer(route, { plugins: INDEX });
    }
    if (url.pathname === "/api/plugins/directory") {
      seen.push("directory");
      return answer(route, {
        path: "/root/adelie-fork-data/r437/plugins",
        plugins: [],
      });
    }
    return route.fallback();
  });
  await page.route(/\/api\/projects\/[^/]+\/plugins\/installed/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    seen.push("deployment");
    return answer(route, DEPLOYMENT);
  });
}

/** The lines an English reader must never meet on this page. */
const CHINESE = [
  "已安装的插件",
  "可安装 (",
  "搜索插件",
  "用户插件目录",
  "尚未安装",
  "未安装",
  "分类",
  "包含",
  "分类栏",
];

async function expectNoChinese(page) {
  for (const line of CHINESE) {
    await expect(page.getByText(line, { exact: false })).toHaveCount(0);
  }
}

test("the market's list page reads its section heads, filter column and rows in English", async ({
  page,
}) => {
  await ready(page);
  const seen = [];
  await stubMarket(page, seen);

  await page.goto("/plugins");
  await expect(page.getByRole("heading", { level: 1, name: "Plugins" })).toBeVisible();
  // The card's per-Agent verb appears only once the Agent list and the install snapshot have
  // landed, which is also when the library row moves into the Available list. Everything below
  // reads the settled page.
  await expect(page.getByRole("button", { name: /^Install to .+ demo-kit$/ })).toBeVisible();
  expect(seen).toContain("library");
  expect(seen).toContain("registry");
  expect(seen).toContain("deployment");

  // The directory line, the search box and the filter column.
  await expect(page.getByText("User plugin directory")).toBeVisible();
  await expect(page.getByPlaceholder("Search plugins")).toBeVisible();
  await expect(page.getByText("Categories", { exact: true })).toBeVisible();
  await expect(page.getByText("Contains", { exact: true })).toBeVisible();
  await expect(page.getByText("Status", { exact: true })).toBeVisible();

  // The installed list starts folded; a person opens it.
  const installed = page.getByRole("button", { name: "Installed plugins (1)", exact: true });
  await expect(installed).toBeVisible();
  await installed.click();
  await expect(page.getByText("@adelie/sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(page.getByText("Sandbox that runs agent commands in bubblewrap.")).toBeVisible();
  await expect(page.getByText("running", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Remove @adelie/sandbox-bwrap", exact: true }),
  ).toBeVisible();

  // What can be installed: the library card (about the current Agent), the shipped module this
  // Project does not list, and the published entry the build does not carry.
  await expect(page.getByRole("button", { name: "Available (3)", exact: true })).toBeVisible();
  await expect(page.getByText("demo-kit", { exact: true })).toBeVisible();
  await expect(page.getByText("Demo skills from the fixture build.")).toBeVisible();
  await expect(page.getByText("Not installed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Install to .+ demo-kit$/ })).toBeVisible();
  const dsh = page.getByRole("link", { name: /@adelie\/sandbox-dsh/ });
  await expect(dsh).toContainText("@adelie/sandbox-dsh");
  await expect(dsh).toContainText("not installed");
  await expect(
    page.getByRole("button", { name: "Install @adelie/sandbox-dsh", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("@demo/published", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add to the library @demo/published", exact: true }),
  ).toBeVisible();

  // "built in" on the build's rows, never the dictionary's Chinese half.
  expect(await page.getByText("built in", { exact: true }).count()).toBeGreaterThanOrEqual(2);
  await expectNoChinese(page);
});

test("search and the module install verb stay English", async ({ page }) => {
  await ready(page);
  await stubMarket(page, []);

  await page.goto("/plugins");
  const search = page.getByPlaceholder("Search plugins");

  // The query reaches the English description: only the bubblewrap row survives.
  await search.fill("bubblewrap");
  await expect(page.getByText("@adelie/sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(page.getByText("@adelie/sandbox-dsh", { exact: true })).toHaveCount(0);
  await expect(page.getByText("@demo/published", { exact: true })).toHaveCount(0);
  await expect(page.getByText("demo-kit", { exact: true })).toHaveCount(0);

  // Nothing matches: the page's own sentence, not a silent empty list.
  await search.fill("no-such-plugin");
  await expect(page.getByText("No plugin matches that.", { exact: true })).toBeVisible();

  // Clearing brings every row back.
  await search.fill("");
  await expect(page.getByText("@adelie/sandbox-dsh", { exact: true })).toBeVisible();
  await expect(page.getByText("demo-kit", { exact: true })).toBeVisible();

  // The module row's verb asks first, in English, and cancelling sends nothing. The confirmation
  // is headerless: its title is the dialog's accessible name, not a text node inside it.
  await page.getByRole("button", { name: "Install @adelie/sandbox-dsh", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Install @adelie/sandbox-dsh?" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText("Agent runs in progress in every Project will be stopped."),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Install", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Install @adelie/sandbox-dsh", exact: true }),
  ).toBeVisible();

  await expectNoChinese(page);
});
