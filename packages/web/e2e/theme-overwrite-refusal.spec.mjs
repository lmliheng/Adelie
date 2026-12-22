/**
 * Regression: the overwrite confirmation raised by importing a theme over an installed one keeps
 * its question — with the server's words inside it — when the overwrite is refused, instead of
 * closing on the way out of the request.
 *
 * Two surfaces share the question: a card in the theme library whose catalogue entry has not
 * caught up with the directory (so the first request goes without `overwrite`) and the import
 * dialog on the appearance page (by address here, so no file has to be written). Both send the
 * first request without `overwrite`, answer 409 `theme_exists`, and resend the same request with
 * `overwrite: true` from the confirmation. The confirmation used to close before the answer
 * returned: when the overwrite was refused, the theme on disk was still the old one, yet the
 * reason landed on the card or in the dialog behind the mask — and the confirmation itself looked
 * as if the press did nothing. It now stays open with the reason drawn under its sentence
 * (`ConfirmModal`'s `refusal` slot), so the retry is the same button.
 *
 * The routes are stubbed at `page.route`, so the reason on screen is the stub's own words; the
 * catalogue is stubbed too, like `theme-import-refusal.spec.mjs`.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The refused overwrite: a 500 with its own words proves the reason came back into the card. */
const REFUSAL = { code: "probe_refused", message: "the theme store is read-only" };
const REFUSAL_LINE = `操作被拒绝：${REFUSAL.message}`;

/** What an import that lands answers: the file it wrote and the theme inside it. */
const IMPORTED = { file: "probe-warm.json", theme: { id: "probe-warm", name: "Probe Warm" } };

/** The catalogue: two cards the directory does not carry yet (a stale read is how a 409 arises). */
const CATALOGUE = {
  base: "https://registry.example.invalid/",
  name: "probe registry",
  updatedAt: "2026-11-01T00:00:00Z",
  fetchedAt: 0,
  themes: [
    {
      id: "probe-warm",
      name: "Probe Warm",
      author: "probe",
      description: "a warm card",
      file: "themes/probe-warm.json",
      version: "1.0.0",
      installed: false,
    },
    {
      id: "probe-cool",
      name: "Probe Cool",
      author: "probe",
      description: "a cool card",
      file: "themes/probe-cool.json",
      version: "1.0.0",
      installed: false,
    },
  ],
};

/**
 * Sign in as the seeded administrator (both surfaces are the admin's) and give the Project a
 * model — the onboarding overlay covers the page without one.
 */
async function ready(page) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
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
  expect(put.ok(), "put models").toBeTruthy();
  return projectId;
}

/** The settings dialog, opened the way a person opens it: the user menu, then 外观. */
async function openAppearance(page) {
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "外观", exact: true }).click();
  return settings;
}

/** Stub the catalogue every test reads, so no remote registry is reached. */
async function stubCatalogue(page) {
  await page.route("**/api/themes/registry", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(CATALOGUE),
    }),
  );
}

/** One card of the registry grid, found by the name it shows: the card is the name's nearest div. */
function cardOf(scope, name) {
  return scope.getByText(name, { exact: true }).locator("xpath=ancestor::div[1]");
}

/** The notification region: a refusal must stay in the confirmation, not be announced there. */
const notifications = (page) => page.getByRole("region", { name: "通知" });

/**
 * Take over one import route: every POST is kept in `state.calls`, the first (non-overwrite)
 * request is answered 409 `theme_exists` to raise the confirmation, and `state.refuse` decides
 * whether the overwrite itself is refused.
 */
async function stubImportRoute(page, pattern, state) {
  await page.route(pattern, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    state.calls.push(body);
    if (!body.overwrite) {
      return route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "theme_exists", message: "A theme with this id is already installed" },
        }),
      });
    }
    if (state.refuse) {
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: REFUSAL }),
      });
    }
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify(IMPORTED),
    });
  });
}

test("a refused registry overwrite keeps its confirmation open with the reason in it", async ({
  page,
}) => {
  await ready(page);
  await stubCatalogue(page);
  const state = { calls: [], refuse: true };
  await stubImportRoute(page, "**/api/themes/registry/import", state);

  await page.goto("/");
  const settings = await openAppearance(page);
  const warm = cardOf(settings, "Probe Warm");
  await expect(warm).toBeVisible();

  await warm.getByRole("button", { name: "导入", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "覆盖已导入的主题" });
  await expect(confirm).toBeVisible();

  // The confirmation's confirm resends with overwrite; the stub refuses it.
  await confirm.getByRole("button", { name: "覆盖导入", exact: true }).click();

  // The reason is inside the confirmation, not on the card behind the mask and not a toast.
  const alert = confirm.getByRole("alert");
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();
  await expect(warm.getByRole("alert")).toHaveCount(0);
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(state.calls).toHaveLength(2);
  expect(state.calls[0].id).toBe("probe-warm");
  expect(state.calls[0].overwrite).toBeUndefined();
  expect(state.calls[1].id).toBe("probe-warm");
  expect(state.calls[1].overwrite).toBe(true);

  // Past the six seconds a notification lived: the sentence is still in the confirmation.
  await page.waitForTimeout(7000);
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();

  // Closing the confirmation decides nothing; the card asks a fresh question, with no old sentence.
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).toHaveCount(0);
  await warm.getByRole("button", { name: "导入", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "覆盖已导入的主题" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry is the same confirmation; this time the write lands and the confirmation closes.
  state.refuse = false;
  await reopened.getByRole("button", { name: "覆盖导入", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  expect(state.calls).toHaveLength(4);
  expect(state.calls[3].overwrite).toBe(true);
});

test("a refused theme dialog overwrite keeps its confirmation open with the reason in it", async ({
  page,
}) => {
  await ready(page);
  await stubCatalogue(page);
  const state = { calls: [], refuse: true };
  await stubImportRoute(page, "**/api/themes/download", state);

  await page.goto("/");
  await openAppearance(page);
  await page.getByRole("button", { name: "导入主题…", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "导入主题" });
  await expect(dialog).toBeVisible();

  // By address, so no file has to be written: the server would fetch it, and the route answers first.
  await dialog.getByRole("button", { name: "地址", exact: true }).click();
  await dialog.getByLabel("主题文件地址").fill("https://example.com/theme.json");
  await dialog.getByRole("button", { name: "下载并导入", exact: true }).click();

  const confirm = page.getByRole("dialog", { name: "覆盖已导入的主题" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "覆盖导入", exact: true }).click();

  // The reason is inside the confirmation; the dialog underneath keeps its address and no sentence.
  const alert = confirm.getByRole("alert");
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(REFUSAL.message)).toHaveCount(0);
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(state.calls).toHaveLength(2);
  expect(state.calls[0].url).toBe("https://example.com/theme.json");
  expect(state.calls[0].overwrite).toBeUndefined();
  expect(state.calls[1].url).toBe("https://example.com/theme.json");
  expect(state.calls[1].overwrite).toBe(true);

  // Past the six seconds a notification lived: the sentence is still in the confirmation.
  await page.waitForTimeout(7000);
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();

  // Cancelling the confirmation leaves the dialog with its address and no leftover sentence; the
  // same confirm asks a fresh question, without the old refusal.
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(dialog.getByLabel("主题文件地址")).toHaveValue("https://example.com/theme.json");
  await dialog.getByRole("button", { name: "下载并导入", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "覆盖已导入的主题" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry is the same confirmation; this time both dialogs close.
  state.refuse = false;
  await reopened.getByRole("button", { name: "覆盖导入", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  expect(state.calls).toHaveLength(4);
  expect(state.calls[3].overwrite).toBe(true);
});
