/**
 * The plugin market's filter column at a phone width: under the lists, in the same column as
 * them, and scrolling away with the page instead of sticking. The desktop arrangement it breaks
 * away from is asserted in the same file, because the two are one media query apart (`md:grid`
 * for the two columns, `md:sticky` for the column) and a breakpoint that stops taking effect is
 * invisible to every other spec: they all run at the suite's default width, where both classes
 * are on.
 *
 * What would go unnoticed without this file: the column staying beside the lists on a 390 px
 * screen and squeezing them to an unreadable width; the column sticking to the top of a phone
 * viewport where there is no second column to keep it company, so it covers the lists as they
 * scroll under it; the column landing above the lists (DOM order alone does not promise where a
 * block lands once the grid is gone).
 *
 * The library, registry, directory and deployment reads are stubbed at `page.route` in the
 * server's own response shapes, as in `plugin-market-filters.spec.mjs`, so the asserted rows do
 * not depend on the machine running the suite. The page, login, Agents, model and data root are
 * real.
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
      return answer(route, { path: "/root/adelie-fork-data/r442/plugins", plugins: [] });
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

/** The filter column — the page's other `aside` is the navigation rail and has no Clear button. */
function filterColumn(page) {
  return page.locator('aside:has(button:text-is("Clear filters"))');
}

/** The page's own scroll area (PageFrame's `h-full overflow-y-auto` div), from the search box up. */
function scrollArea(page) {
  return page
    .locator('input[placeholder="Search plugins"]')
    .locator("xpath=ancestor::div[contains(@class,'overflow-y-auto')][1]");
}

/** The column's placement, the search box's edge and the column's computed position. */
async function geometry(page) {
  const column = filterColumn(page);
  const box = await column.boundingBox();
  const search = await page.getByPlaceholder("Search plugins").boundingBox();
  const last = await page.getByText("@demo/published", { exact: true }).boundingBox();
  return {
    column,
    box,
    search,
    last,
    position: await column.evaluate((el) => getComputedStyle(el).position),
  };
}

/** Scroll the page's own area, and confirm it actually moved. */
async function scrollBy(page, distance) {
  const area = scrollArea(page);
  await area.evaluate((el, d) => {
    el.scrollTop = d;
  }, distance);
  await page.waitForTimeout(200);
  expect(await area.evaluate((el) => el.scrollTop)).toBeGreaterThan(distance / 2);
}

test("at a phone width the filter column sits under the lists, in their column, and scrolls away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await ready(page);
  await stubMarket(page);
  await page.goto("/plugins");
  await expect(page.getByRole("button", { name: /^Install to .+ extra-kit$/ })).toBeVisible();

  const before = await geometry(page);
  // Under the lists: below the last row, not above them.
  expect(before.box.y).toBeGreaterThan((before.last?.y ?? 0) + (before.last?.height ?? 0));
  // In the same column: flush with the search box's left edge rather than beside it.
  expect(Math.abs(before.box.x - (before.search?.x ?? 0))).toBeLessThanOrEqual(1);
  expect(before.box.width).toBeGreaterThan((before.search?.width ?? 0) - 1);
  // The desktop-only sticky class is not in effect at this width.
  expect(before.position).toBe("static");

  // The column travels with the page: its top moves down by exactly the scrolled distance.
  await scrollBy(page, 300);
  const after = await geometry(page);
  expect(Math.abs(before.box.y - after.box.y - 300)).toBeLessThanOrEqual(2);

  // The wiring is the same at this width: a pick still narrows both lists.
  await filterColumn(page).getByRole("button", { name: "sandbox 2", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Installed plugins \(1\)$/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page.getByRole("button", { name: /^Available \(1\)$/ })).toBeVisible();
  await expect(page.getByText("@adelie/sandbox-dsh", { exact: true })).toBeVisible();
  await expect(page.getByText("extra-kit", { exact: true })).toHaveCount(0);
  await expect(page.getByText("@demo/published", { exact: true })).toHaveCount(0);
});

test("at desktop width the column moves beside the lists and sticks while the page scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await ready(page);
  await stubMarket(page);
  await page.goto("/plugins");
  await expect(page.getByRole("button", { name: /^Install to .+ extra-kit$/ })).toBeVisible();

  const before = await geometry(page);
  // Beside the lists: past the search box's right edge, on the same top line.
  expect(before.box.x).toBeGreaterThanOrEqual(
    (before.search?.x ?? 0) + (before.search?.width ?? 0),
  );
  expect(Math.abs(before.box.y - (before.search?.y ?? 0))).toBeLessThanOrEqual(1);
  expect(before.position).toBe("sticky");

  // The lists scroll away under the column, which stays at the top of the scroll area.
  await scrollBy(page, 300);
  const after = await geometry(page);
  expect((after.search?.y ?? 0) - (before.search?.y ?? 0)).toBeLessThan(-200);
  expect(after.box.y - before.box.y).toBeGreaterThan(-150);
  expect(after.box.y).toBeLessThan(before.box.y);
  expect(after.box.y).toBeGreaterThanOrEqual(0);
});
