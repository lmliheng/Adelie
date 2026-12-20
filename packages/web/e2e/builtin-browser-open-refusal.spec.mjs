/**
 * Regression: the built-in browser's panel keeps a refused tab-open's reason in place, above the
 * page it kept, instead of leaving only a notification that dismisses itself after six seconds.
 *
 * Nothing on screen changes on the refusal — the strip, the toolbar and the page already there
 * stay exactly where the press found them — which is why the sentence has to stay on the panel
 * (src/features/builtin-browser/open-refusal.ts): the "+" button is the retry.
 *
 * The panel normally needs the desktop shell, so this spec stubs the one thing the app asks it
 * for (the `<webview>` element in the custom-element registry) and the browser routes inside the
 * page; the server, the sign-in and the Project are real. The refusal carries a known code
 * (`shell_unreachable`), so the sentence on screen can only be the dictionary's.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

const REFUSAL = { code: "shell_unreachable", message: "desktop shell is not connected" };
const SHOWN = "无法打开标签页：无法联系桌面应用。";

/** Longer than an error notification stays (6000 ms), so "it left with the toast" is measurable. */
const OUTLIVES_TOAST_MS = 7000;

const TAB = {
  id: 1,
  url: "https://example.com/",
  title: "示例站点",
  loading: false,
  canGoBack: false,
  canGoForward: false,
};
const NEW_TAB = {
  id: 2,
  url: "",
  title: "",
  loading: true,
  canGoBack: false,
  canGoForward: false,
};

/** What the desktop shell provides and a plain browser does not: a `webview` in the registry. */
const STUB_WEBVIEW = () => {
  class StubView extends HTMLElement {
    loadURL() {
      return Promise.resolve();
    }
    reload() {}
    stop() {}
    goBack() {}
    goForward() {}
    focus() {}
    openDevTools() {}
  }
  const get = CustomElementRegistry.prototype.get;
  CustomElementRegistry.prototype.get = function (name) {
    return name === "webview" ? StubView : get.call(this, name);
  };
};

const notifications = (page) => page.getByRole("region", { name: "通知" }).getByRole("button");

test("built-in browser: a refused new tab keeps its reason in the panel, and the same button retries it", async ({
  page,
}) => {
  // The browser's routes are admin-only, so this runs as the seeded administrator.
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);

  const projects = await (await page.request.get(`${BASE}/api/projects`)).json();
  const projectId = projects.projects[0].projectId;
  // A Project needs a model, or the onboarding overlay covers the toolbar.
  const models = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: "claude-4-8" },
      models: [
        {
          provider: "custom",
          modelId: "claude-4-8",
          apiKey: "sk-mock",
          baseUrl: MOCK,
          contextWindow: 200000,
        },
      ],
    },
  });
  expect(models.ok(), "put models").toBeTruthy();

  // The dock's two toggles live on a conversation's toolbar, not on the new-chat draft.
  const created = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/default_agent/sessions`,
    { data: { provider: "custom", modelId: "claude-4-8" } },
  );
  expect(created.ok(), "create session").toBeTruthy();
  const sessionId = (await created.json()).session.sessionId;

  await page.addInitScript(STUB_WEBVIEW);
  await page.route("**/api/builtin-browser/settings", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ homepage: null }),
    }),
  );
  await page.route("**/api/builtin-browser/status**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ available: true, tabs: [TAB], activeTabId: TAB.id }),
    }),
  );

  /** Every open request's body; the route refuses while `refuse`, and succeeds after. */
  const opens = [];
  let refuse = true;
  await page.route("**/api/builtin-browser/tabs**", (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() !== "POST" || url.pathname !== "/api/builtin-browser/tabs") {
      return route.fallback();
    }
    opens.push(route.request().postDataJSON());
    if (refuse) {
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: REFUSAL }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ tab: NEW_TAB }),
    });
  });

  await page.goto(`${BASE}/chat/${sessionId}`);
  await page.getByTestId("dock-toggle-right").click();
  const dock = page.locator('[data-testid="dock"][data-position="right"]');
  await dock.getByTestId("dock-pick-builtin-browser").click();

  const strip = dock.getByRole("tablist", { name: "标签页" });
  const line = dock.getByTestId("builtin-browser-open-refusal");
  await dock.getByTestId("builtin-browser-new-tab").click();

  // The refusal lands in the panel, above the page it kept, and nothing else moved.
  await expect(line).toHaveCount(1);
  await expect(line).toHaveText(SHOWN);
  await expect(line).not.toContainText("desktop shell");
  await expect(notifications(page)).toHaveCount(0);
  await expect(strip.getByRole("tab")).toHaveText(/示例站点/);
  expect(opens).toEqual([{ activate: true, sessionId }]);

  // The claim of this spec: the words are still there after an error notification would be gone.
  await page.waitForTimeout(OUTLIVES_TOAST_MS);
  await expect(line).toHaveCount(1);
  await expect(notifications(page)).toHaveCount(0);

  // A fresh attempt that fails again: the old sentence is cleared and the same one comes back.
  await dock.getByTestId("builtin-browser-new-tab").click();
  await expect(line).toHaveText(SHOWN);
  await expect.poll(() => opens.length).toBe(2);

  // Allowed this time: the next press clears the reason and the tab opens.
  refuse = false;
  await dock.getByTestId("builtin-browser-new-tab").click();
  await expect(line).toHaveCount(0);
  await expect.poll(() => opens.length).toBe(3);
  expect(opens.at(-1)).toEqual({ activate: true, sessionId });
});
