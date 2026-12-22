/**
 * Regression: the overwrite confirmation raised by importing a plugin over a user plugin of the
 * same name keeps its question — with the server's words inside it — when the overwrite is
 * refused, instead of closing on the way out of the request.
 *
 * Two surfaces share the question: the published plugin's shelf row ("add to the library") and
 * the header's remote-download dialog. Both send the first request without `overwrite`, answer
 * 409 `plugin_exists`, and resend the same request with `overwrite: true` from the confirmation.
 * The confirmation used to close before the answer returned: when the overwrite was refused, the
 * plugin on disk was still the old one, yet the reason landed in the row or in the dialog behind
 * the mask — and the confirmation itself looked as if the press did nothing. It now stays open
 * with the reason drawn under its sentence (`ConfirmModal`'s `refusal` slot), so the retry is the
 * same button.
 *
 * The routes are stubbed at `page.route`, so the reason on screen is the stub's own words; the
 * registry is stubbed too, like `plugin-library-add-refusal.spec.mjs`, so the shelf has a row.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** A published package the build does not ship and the library does not hold: a shelf row. */
const SPEC = "@adelie/probe-shelf";

/** The refused overwrite: a 500 with its own words proves the reason came back into the confirmation. */
const REFUSAL = { code: "probe_refused", message: "the plugin store is read-only" };
const REFUSAL_LINE = `操作被拒绝：${REFUSAL.message}`;

/** The registry entry, shaped like the server's own rows. */
const ENTRY = {
  name: SPEC,
  version: "2026.11.6.1",
  description: "A published plugin the shelf offers",
  authors: ["adelie"],
  license: "MIT",
  keywords: ["probe"],
  categories: ["tooling"],
  updatedAt: 1762387200,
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

/** The registry read: one entry the shelf offers, so a published row exists. */
async function stubRegistry(page) {
  await page.route("**/api/plugins/registry", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ plugins: [ENTRY] }),
    });
  });
}

/**
 * Take over the import both surfaces send. Every POST is kept in `state.calls`; the first
 * (non-overwrite) request is answered 409 `plugin_exists` to raise the confirmation, and
 * `state.refuse` decides whether the overwrite itself is refused.
 */
async function stubDownload(page, state) {
  const answer = (route, status, body) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  await page.route("**/api/plugins/download", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    state.calls.push(body);
    if (!body.overwrite) {
      return answer(route, 409, {
        error: {
          code: "plugin_exists",
          message: `A user plugin named ${SPEC.split("/").pop()} is already installed.`,
        },
      });
    }
    if (state.refuse) {
      return answer(route, 500, { error: REFUSAL });
    }
    return answer(route, 200, {
      plugin: { name: SPEC.split("/").pop(), version: ENTRY.version, description: "" },
      path: "/tmp/probe-shelf",
    });
  });
}

/** Open the plugins page and find the shelf row for the stubbed entry. */
async function openShelf(page) {
  await page.goto("/plugins");
  const search = page.getByPlaceholder("搜索插件");
  await expect(search).toBeVisible();
  await search.fill("probe-shelf");
  const row = page.getByRole("link", { name: new RegExp("probe-shelf") }).first();
  await expect(row).toBeVisible();
  return row;
}

/** The row's one verb, by the accessible name it carries for this specifier. */
const addVerb = (page) => page.getByRole("button", { name: `装入插件库 ${SPEC}` });

test("a refused library overwrite keeps its confirmation open with the reason in it", async ({
  page,
}) => {
  await ready(page);
  const state = { calls: [], refuse: true };
  await stubRegistry(page);
  await stubDownload(page, state);
  await openShelf(page);

  await addVerb(page).click();
  const confirm = page.getByRole("dialog", { name: "覆盖同名用户插件" });
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText("probe-shelf");

  // The confirmation's confirm resends with overwrite; the stub refuses it.
  await confirm.getByRole("button", { name: "覆盖导入", exact: true }).click();

  // The reason is inside the confirmation, not in the row behind the mask and not a toast.
  const alert = confirm.getByRole("alert");
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "装入插件库失败" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).not.toContainText(REFUSAL.message);
  expect(state.calls).toHaveLength(2);
  expect(state.calls[0]).toEqual({ url: SPEC });
  expect(state.calls[1]).toEqual({ url: SPEC, overwrite: true });

  // Past the six seconds a notification lived: the sentence is still in the confirmation.
  await page.waitForTimeout(7000);
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();

  // Closing the confirmation decides nothing; the row asks a fresh question, with no old sentence.
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(addVerb(page)).toBeEnabled();
  await addVerb(page).click();
  const reopened = page.getByRole("dialog", { name: "覆盖同名用户插件" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry is the same confirmation; this time the write lands and the confirmation closes.
  state.refuse = false;
  await reopened.getByRole("button", { name: "覆盖导入", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  expect(state.calls).toHaveLength(4);
  expect(state.calls[3]).toEqual({ url: SPEC, overwrite: true });
});

test("a refused dialog overwrite keeps its confirmation open with the reason in it", async ({
  page,
}) => {
  await ready(page);
  const state = { calls: [], refuse: true };
  await stubDownload(page, state);

  await page.goto("/plugins");
  await page.getByRole("button", { name: "远程下载", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "从地址或 npm 下载插件" });
  await expect(dialog).toBeVisible();
  const urlField = dialog.getByRole("textbox", { name: "插件地址或 npm 包名" });
  await urlField.fill(SPEC);
  await dialog.getByRole("button", { name: "下载并导入", exact: true }).click();

  const confirm = page.getByRole("dialog", { name: "覆盖同名用户插件" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "覆盖导入", exact: true }).click();

  // The reason is inside the confirmation; the dialog underneath keeps its address and no sentence.
  const alert = confirm.getByRole("alert");
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(REFUSAL.message)).toHaveCount(0);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).not.toContainText(REFUSAL.message);
  expect(state.calls).toHaveLength(2);
  expect(state.calls[0]).toEqual({ url: SPEC });
  expect(state.calls[1]).toEqual({ url: SPEC, overwrite: true });

  // Past the six seconds a notification lived: the sentence is still in the confirmation.
  await page.waitForTimeout(7000);
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();

  // Cancelling the confirmation leaves the dialog with its address and no leftover sentence; the
  // same confirm asks a fresh question, without the old refusal.
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(urlField).toHaveValue(SPEC);
  await dialog.getByRole("button", { name: "下载并导入", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "覆盖同名用户插件" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry is the same confirmation; this time both dialogs close.
  state.refuse = false;
  await reopened.getByRole("button", { name: "覆盖导入", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  expect(state.calls).toHaveLength(4);
  expect(state.calls[3]).toEqual({ url: SPEC, overwrite: true });
});
