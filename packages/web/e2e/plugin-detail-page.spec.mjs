/**
 * One plugin's detail page in the browser suite: the specifier's slash survives the route, the
 * entry is found by that whole string, the readme is a fetch of its own whose failure is not a
 * page error, and an unknown specifier has its own sentence.
 *
 * The page had no browser coverage at all. Three of its rules live only in comments, and this
 * package's vitest has no DOM for any of them:
 *
 * 1. The specifier is the page's identity and arrives as the route's splat (`/plugins/registry/*`),
 *    because a scoped name (`@demo/kit`) contains a slash of its own — a router that split it
 *    would look up `@demo` and say the plugin does not exist.
 * 2. "A missing readme is not a page error": the metadata above it is still worth showing, so a
 *    null readme must leave the header and facts in place with one quiet line below, while a
 *    failed index read is the page's error, with the reason and a retry.
 * 3. Every label on the page is the app's own copy, so an English reader must get the English
 *    dictionary — no Chinese label may leak into that page.
 *
 * Both reads are stubbed at `page.route` rather than provoked from the server: what is under test
 * is what the page does with an answer (the real registry's contents belong to whichever machine
 * runs the suite). The entry and its readme are shaped exactly like the server's
 * `PluginIndexEntry` / `PluginReadmeResponse`.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** A scoped specifier — the case the route has to hand over whole. */
const ENTRY = {
  name: "@demo/kit",
  version: "1.2.3",
  description: "Demo skills and hooks for the browser suite.",
  authors: ["Ada", "Grace"],
  license: "MIT",
  repository: "https://example.com/demo/kit",
  homepage: "https://example.com/demo",
  keywords: ["skills", "hooks"],
};

const README = "# Demo kit\n\nThis kit **documents** itself.\n";

/**
 * Sign in as the seeded administrator and give the Project a model — the onboarding overlay
 * covers the page without one. The row is ADDED to the table rather than swapping the table for
 * it: the suite shares one data root, and other specs' rows have to survive this one (7.196).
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
 * Serve the registry index and one readme; `seen` records what the page asked for, so a case can
 * assert that the readme was fetched under the whole specifier. `readme` may be a function so a
 * case can answer differently across requests.
 */
async function stubRegistry(page, { entries, readme, seen }) {
  await page.route("**/api/plugins/registry**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/plugins/registry") {
      seen.index.push(url.pathname);
      const next = typeof entries === "function" ? entries(seen.index.length) : entries;
      if (next.status) {
        return route.fulfill({
          status: next.status,
          contentType: "application/json",
          body: JSON.stringify(next.body),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ plugins: next }),
      });
    }
    if (url.pathname !== "/api/plugins/registry/readme") return route.fallback();
    const name = url.searchParams.get("name");
    seen.readmes.push(name);
    const text = typeof readme === "function" ? readme(name) : readme;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ name, readme: text }),
    });
  });
}

test("a plugin's page reads its whole scoped specifier, its facts and its readme in English", async ({
  page,
}) => {
  await ready(page);
  const seen = { index: [], readmes: [] };
  await stubRegistry(page, { entries: [ENTRY], readme: README, seen });

  await page.goto("/plugins/registry/@demo/kit");
  // The precondition every sentence below rests on: the document is English.
  await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("en");
  // The page's identity is the whole splat — the tab title says so too.
  await expect(page).toHaveTitle("@demo/kit · Adelie");
  await expect(
    page.getByRole("heading", { level: 1, name: "@demo/kit", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("v1.2.3", { exact: true })).toBeVisible();
  await expect(page.getByText(ENTRY.description, { exact: true })).toBeVisible();

  // The way back names the list it came from, in English.
  await expect(page.getByRole("link", { name: "Back to Plugins", exact: true })).toBeVisible();
  await expect(page.getByText("返回插件市场")).toHaveCount(0);

  // The copy control is labelled and carries the hover explanation (7.x's native-title gate).
  const copy = page.getByRole("button", { name: "Copy specifier", exact: true });
  await expect(copy).toBeVisible();
  await expect(copy).toHaveAttribute("data-tooltip", "Copy specifier");

  // The index entry's facts, each under its own English label.
  const facts = page.locator("dl");
  await expect(facts.getByText("License", { exact: true })).toBeVisible();
  await expect(facts.getByText("MIT", { exact: true })).toBeVisible();
  await expect(facts.getByText("Authors", { exact: true })).toBeVisible();
  await expect(facts.getByText("Ada, Grace", { exact: true })).toBeVisible();
  await expect(facts.getByText("Repository", { exact: true })).toBeVisible();
  await expect(facts.getByText("Homepage", { exact: true })).toBeVisible();
  const repo = page.getByRole("link", { name: ENTRY.repository, exact: true });
  await expect(repo).toHaveAttribute("href", ENTRY.repository);
  // Publisher-supplied URLs open isolated from the app's origin.
  await expect(repo).toHaveAttribute("target", "_blank");
  await expect(repo).toHaveAttribute("rel", /noreferrer/);
  await expect(page.getByRole("link", { name: ENTRY.homepage, exact: true })).toHaveAttribute(
    "href",
    ENTRY.homepage,
  );
  for (const keyword of ENTRY.keywords) {
    await expect(page.getByText(keyword, { exact: true })).toBeVisible();
  }
  // The install hint is the page's one paragraph about what installing means.
  await expect(
    page.getByText(
      "Two ways to install: a skills/hooks plugin goes to an agent (one click on the Plugins page); a server plugin is asked for by the current Project, with Install on its row.",
      { exact: true },
    ),
  ).toBeVisible();

  // The readme, fetched under the whole specifier and rendered from Markdown.
  await expect(page.getByRole("heading", { name: "Documentation", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Demo kit", exact: true })).toBeVisible();
  await expect(page.locator("strong", { hasText: "documents" })).toBeVisible();
  expect(seen.readmes).toEqual(["@demo/kit"]);

  // No Chinese label on the English page.
  for (const chinese of ["返回插件市场", "许可证", "作者", "说明文档", "找不到这个插件。"]) {
    await expect(page.getByText(chinese)).toHaveCount(0);
  }
});

test("a missing readme is not a page error; an unknown specifier says it is not found", async ({
  page,
}) => {
  await ready(page);
  const seen = { index: [], readmes: [] };
  // The index knows one entry; its readme is null.
  await stubRegistry(page, { entries: [ENTRY], readme: null, seen });

  await page.goto("/plugins/registry/@demo/kit");
  await expect(
    page.getByRole("heading", { level: 1, name: "@demo/kit", exact: true }),
  ).toBeVisible();
  // The facts survive a readme that does not exist…
  await expect(page.getByText(ENTRY.description, { exact: true })).toBeVisible();
  await expect(page.locator("dl").getByText("MIT", { exact: true })).toBeVisible();
  // …and the page says so quietly, below the facts, with no error line and no retry.
  await expect(
    page.getByText("This plugin has no documentation yet.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toHaveCount(0);
  await expect(
    page.getByText("The server hit an internal error. Please try again shortly."),
  ).toHaveCount(0);

  // A specifier the index does not carry is not an error either — its own sentence, and the page
  // keeps the specifier as its identity.
  await page.goto("/plugins/registry/@demo/absent");
  await expect(page.getByText("No such plugin.", { exact: true })).toBeVisible();
  await expect(page).toHaveTitle("@demo/absent · Adelie");
  await expect(page.getByText(ENTRY.description, { exact: true })).toHaveCount(0);
  expect(seen.readmes).toEqual(["@demo/kit", "@demo/absent"]);
});

test("a failed index read is the page's error, and Retry reads it again", async ({ page }) => {
  await ready(page);
  const seen = { index: [], readmes: [] };
  // First index read fails; every later one answers with the entry.
  await stubRegistry(page, {
    entries: (n) => (n === 1 ? { status: 500, body: { error: { code: "internal" } } } : [ENTRY]),
    readme: README,
    seen,
  });

  await page.goto("/plugins/registry/@demo/kit");
  await expect(
    page.getByText("The server hit an internal error. Please try again shortly.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "@demo/kit", exact: true })).toHaveCount(
    0,
  );

  // Retry is a full reload of the page (window.location.reload), so the second read answers.
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "@demo/kit", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("The server hit an internal error. Please try again shortly."),
  ).toHaveCount(0);
  expect(seen.index.length).toBe(2);
});
