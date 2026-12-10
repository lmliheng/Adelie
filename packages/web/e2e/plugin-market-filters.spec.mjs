/**
 * The plugin market's filter column in use: picking a category, a status and a kind narrows both
 * lists, a pick inside one facet widens (OR) and across facets narrows (AND), the counts are of
 * the whole page and do not move with a pick, a pick unfolds the lists, and "Clear filters" puts
 * every row — and the search box — back.
 *
 * The page's rules live in three pure functions (`rowFacets`, `pluginFacets`, `rowMatches`) and
 * in the wiring around them; this package's vitest reaches the first and not the other two, and
 * it has no DOM at all — so "a pick does not actually narrow the lists", "a count follows the
 * pick", "a second pick in the same facet does not widen" and "Clear leaves the lists folded" are
 * all invisible to it. `plugin-market-labels-en.spec.mjs` already reads the column's English
 * labels and the search box; this spec asks what a pick does.
 *
 * The library, registry, directory and deployment reads are stubbed at `page.route`: the real
 * ones depend on the machine running the suite, which would make the asserted rows untestable.
 * Their shapes are the server's own (`PluginLibraryResponse`, `PluginIndexResponse`,
 * `PluginDirectoryResponse`, `InstalledPluginsResponse`); the per-Agent skill list is stubbed so
 * exactly one library plugin files as installed. The page, login, Agents, model and data root
 * are real.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** Two library categories: one the working Agent holds (installed list), one it does not. */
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
  {
    id: "extra",
    title: "Extra plugins",
    titleZh: "额外插件",
    plugins: [
      {
        source: "builtin",
        name: "extra-kit",
        description: "Extra skills from the fixture build.",
        descriptionZh: "夹具构建自带的额外技能。",
        version: "2026.12.1.1",
        skills: [
          { name: "extra-run", description: "Run the extra demo", descriptionZh: "跑一下额外演示" },
        ],
        hooks: [],
      },
    ],
  },
];

/** The registry: one module this Project runs, one it does not list, one the build does not carry. */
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

/** What this Project asks for: the bubblewrap module, running here; dsh ships but is not listed. */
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

/** Answer the page's reads from fixtures; the working Agent holds demo-kit's one skill. */
async function stubMarket(page) {
  const answer = (route, body) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/plugins**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/plugins") {
      return answer(route, { groups: GROUPS });
    }
    if (url.pathname === "/api/plugins/registry") {
      return answer(route, { plugins: INDEX });
    }
    if (url.pathname === "/api/plugins/directory") {
      return answer(route, { path: "/root/adelie-fork-data/r440/plugins", plugins: [] });
    }
    return route.fallback();
  });
  await page.route(/\/api\/projects\/[^/]+\/plugins\/installed/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return answer(route, DEPLOYMENT);
  });
  await page.route(/\/api\/projects\/[^/]+\/agents\/[^/]+\/skills/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const agentId = new URL(route.request().url()).pathname.split("/").at(-2);
    return answer(route, {
      skills: agentId === "default_agent" ? GROUPS[0].plugins[0].skills : [],
    });
  });
  await page.route(/\/api\/projects\/[^/]+\/agents\/[^/]+\/hooks/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return answer(route, { hooks: [] });
  });
}

/** The filter column's one option, by its label and its count (the accessible name joins both). */
function filterOption(page, name) {
  return page.locator("aside").getByRole("button", { name, exact: true });
}

/** A section head, by the title the page gives it at that moment. */
function sectionHead(page, title) {
  return page.getByRole("button", { name: title, exact: true });
}

test("a category narrows both lists, while its counts stay those of the whole page", async ({
  page,
}) => {
  await ready(page);
  await stubMarket(page);
  await page.goto("/plugins");

  // Settled page: the working Agent holds demo-kit, so that card files under Installed (folded,
  // as that list always starts) while extra-kit is offered.
  await expect(page.getByRole("button", { name: /^Install to .+ extra-kit$/ })).toBeVisible();
  await expect(sectionHead(page, "Installed plugins (2)")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  // Folded means zero height, not unmounted: the card is still in the DOM, in the folded list.
  await expect(page.getByText("demo-kit", { exact: true })).toHaveCount(1);
  await expect(page.getByText("extra-kit", { exact: true })).toBeVisible();

  // The counts are the whole page's: sandbox has the two modules, each library category one.
  const sandbox = filterOption(page, "sandbox 2");
  await expect(sandbox).toHaveAttribute("aria-pressed", "false");
  await expect(filterOption(page, "Demo plugins 1")).toBeVisible();
  await expect(filterOption(page, "Extra plugins 1")).toBeVisible();

  await sandbox.click();

  // The pick itself, and both lists unfolded by it (Installed starts folded).
  await expect(sandbox).toHaveAttribute("aria-pressed", "true");
  await expect(sectionHead(page, "Installed plugins (1)")).toHaveAttribute("aria-expanded", "true");
  await expect(sectionHead(page, "Available (1)")).toHaveAttribute("aria-expanded", "true");

  // Both lists keep exactly the sandbox rows: the installed module and the offerable one.
  await expect(page.getByText("@adelie/sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(page.getByText("@adelie/sandbox-dsh", { exact: true })).toBeVisible();
  await expect(page.getByText("demo-kit", { exact: true })).toHaveCount(0);
  await expect(page.getByText("extra-kit", { exact: true })).toHaveCount(0);
  await expect(page.getByText("@demo/published", { exact: true })).toHaveCount(0);

  // The count on the option did not follow the pick.
  await expect(sandbox).toContainText("2");
  await expect(filterOption(page, "Demo plugins 1")).toBeVisible();

  // The column now offers its way back.
  await expect(page.getByText("Clear filters", { exact: true })).toBeVisible();
});

test("a pick inside one facet widens, across facets narrows, and the lists follow", async ({
  page,
}) => {
  await ready(page);
  await stubMarket(page);
  await page.goto("/plugins");
  await expect(page.getByRole("button", { name: /^Install to .+ extra-kit$/ })).toBeVisible();

  // Status: Running. Only the running module stays; nothing is offerable, so the second list
  // is not drawn at all.
  await filterOption(page, "Running 1").click();
  await expect(sectionHead(page, "Installed plugins (1)")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("@adelie/sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(page.getByText("@adelie/sandbox-dsh", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Available \(/ })).toHaveCount(0);

  // Contains: Modules. Still just the module — a hook-less library card carries skills.
  await filterOption(page, "Modules 2").click();
  await expect(page.getByText("@adelie/sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(page.getByText("@demo/published", { exact: true })).toHaveCount(0);

  // Status: Available too — inside one facet that is an OR (running or available), so the
  // offerable module comes back; Contains still holds across facets, so the skill-only library
  // card stays out. The published entry carries no known kind, so "Modules" excludes it too —
  // the page never guesses what a plugin this build does not carry is made of.
  await filterOption(page, "Available 3").click();
  await expect(page.getByText("@adelie/sandbox-bwrap", { exact: true })).toBeVisible();
  await expect(page.getByText("@adelie/sandbox-dsh", { exact: true })).toBeVisible();
  await expect(page.getByText("@demo/published", { exact: true })).toHaveCount(0);
  await expect(page.getByText("extra-kit", { exact: true })).toHaveCount(0);
  await expect(sectionHead(page, "Available (1)")).toBeVisible();

  // Dropping Running leaves Available, still narrowed to modules: the installed module goes.
  await filterOption(page, "Running 1").click();
  await expect(page.getByText("@adelie/sandbox-bwrap", { exact: true })).toHaveCount(0);
  await expect(page.getByText("@adelie/sandbox-dsh", { exact: true })).toBeVisible();
  await expect(page.getByText("@demo/published", { exact: true })).toHaveCount(0);
});

test("Clear filters brings every row and the search box back, and folds the lists again", async ({
  page,
}) => {
  await ready(page);
  await stubMarket(page);
  await page.goto("/plugins");
  await expect(page.getByRole("button", { name: /^Install to .+ extra-kit$/ })).toBeVisible();

  // Nothing matches: the page's own sentence rather than a silent empty list.
  await page.getByPlaceholder("Search plugins").fill("no-such-plugin");
  await filterOption(page, "sandbox 2").click();
  await expect(page.getByText("No plugin matches that.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Available \(/ })).toHaveCount(0);

  await page.getByText("Clear filters", { exact: true }).click();

  // The query goes with the picks, every row is back, and the column hides its way back.
  await expect(page.getByPlaceholder("Search plugins")).toHaveValue("");
  await expect(page.getByText("extra-kit", { exact: true })).toBeVisible();
  await expect(page.getByText("@demo/published", { exact: true })).toBeVisible();
  await expect(filterOption(page, "sandbox 2")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Clear filters", { exact: true })).toBeHidden();

  // Each list is back on its own starting fold: Installed folded, Available open.
  await expect(sectionHead(page, "Installed plugins (2)")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(sectionHead(page, "Available (3)")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("demo-kit", { exact: true })).toHaveCount(1);
});
