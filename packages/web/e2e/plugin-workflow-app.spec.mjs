/**
 * A plugin that ships a workflow (an app) in the browser suite: the card counts it, the filter
 * column offers it as a kind, picking that kind leaves only the plugin that carries one, and
 * the detail Modal lists the workflow's folder beside the skills it ships.
 *
 * Why this is a browser spec and not a vitest one: `groupPluginFiles` and `rowFacets` are
 * unit-tested, but the tag's copy, the filter option's label and the tree's group rows are
 * drawn by the page, and this package's vitest has no DOM. The library read, the working
 * Agent's installs and the files read are stubbed at `page.route` (their real contents belong
 * to whichever machine runs the suite); the page, login, Agent and model are real.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The library: one plugin shipping a skill and a workflow, one shipping only skills. */
const GROUPS = [
  {
    id: "demo",
    title: "Demo plugins",
    titleZh: "演示插件",
    plugins: [
      {
        source: "builtin",
        name: "demo-app",
        description: "A demo app shipped as a workflow.",
        version: "2026.12.14.1",
        skills: [{ name: "demo-run", description: "Run the demo" }],
        hooks: [],
        workflows: ["benchmark"],
      },
      {
        source: "builtin",
        name: "plain-kit",
        description: "Skills only.",
        version: "2026.12.14.1",
        skills: [{ name: "plain-run", description: "Run the plain demo" }],
        hooks: [],
      },
    ],
  },
];

/** What the detail Modal's files read answers: the skill's SKILL.md and the workflow's files. */
const FILES = {
  files: {
    "skills/demo-run/SKILL.md": "---\nname: demo-run\n---\n\nRun the demo.\n",
    "workflows/benchmark/index.ts": "export default { modules: {} };\n",
    "workflows/benchmark/ui/index.html": "<p>bench</p>\n",
  },
};

/** Sign in, give the Project a model (the onboarding overlay covers the page without one), and
 * store the English UI before the app boots. The model row is added to the table, not swapped
 * for it: the suite shares one data root with other specs. */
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
  await page.addInitScript(() => localStorage.setItem("penguin.lang", "en"));
}

/** The library, the Agent's installs (neither plugin installed) and the files read. */
async function stubLibrary(page) {
  const answer = (route, body) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/plugins**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/plugins") return answer(route, { groups: GROUPS });
    if (url.pathname === "/api/plugins/registry") return answer(route, { plugins: [] });
    if (url.pathname === "/api/plugins/directory")
      return answer(route, { path: "/tmp/plugins", plugins: [] });
    const files = /^\/api\/plugins\/([^/]+)\/files$/.exec(url.pathname);
    if (files !== null) return answer(route, files[1] === "demo-app" ? FILES : { files: {} });
    return route.fallback();
  });
  await page.route(/\/api\/projects\/[^/]+\/plugins\/installed/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return answer(route, {
      plugins: [],
      shipped: [],
      file: ".project_config.toml",
      machineId: "probe-machine",
      restartPending: false,
    });
  });
  await page.route(/\/api\/projects\/[^/]+\/agents\/[^/]+\/skills/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return answer(route, { skills: [] });
  });
  await page.route(/\/api\/projects\/[^/]+\/agents\/[^/]+\/hooks/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return answer(route, { hooks: [] });
  });
}

test("the card counts its workflow and the filter column offers that kind", async ({ page }) => {
  await ready(page);
  await stubLibrary(page);
  await page.goto("/plugins");

  await expect(page.getByText("demo-app", { exact: true })).toBeVisible();
  await expect(page.getByText("1 workflow", { exact: true })).toBeVisible();
  await expect(page.getByText("plain-kit", { exact: true })).toBeVisible();
  // The plugin without a workflow draws no such tag.
  await expect(page.getByText("1 workflow", { exact: true })).toHaveCount(1);

  const option = page.locator("aside").getByRole("button", { name: "Workflows 1", exact: true });
  await expect(option).toBeVisible();
  await option.click();

  // The kind narrows the list to the plugin that carries one.
  await expect(page.getByText("demo-app", { exact: true })).toBeVisible();
  await expect(page.getByText("plain-kit", { exact: true })).toHaveCount(0);
});

test("the detail Modal lists the workflow's folder beside the skill", async ({ page }) => {
  await ready(page);
  await stubLibrary(page);
  await page.goto("/plugins");

  await page.getByText("demo-app", { exact: true }).click();
  // The tree groups by skill name and by workflow name; the workflow's own file nests under it.
  await expect(page.getByRole("treeitem", { name: "benchmark" })).toBeVisible();
  await expect(page.getByRole("treeitem", { name: "index.ts" })).toBeVisible();
  await expect(page.getByRole("treeitem", { name: "demo-run" })).toBeVisible();
});
