/**
 * Regression: the "version conflict" confirmation raised when an Agent State snapshot is
 * imported over a same-or-older version keeps its question — with the server's words inside it
 * — when the confirmed overwrite is refused, instead of closing on the way out of the request.
 *
 * The page sends the package without `confirm`, answers 409 `version_conflict`, and resends the
 * same package with `confirm: true` from the confirmation. The confirmation used to close when
 * that resend was refused: the Agent State was still the old one, the reason landed in the
 * section behind the card, and the picked file was already gone (the file input clears itself
 * on pick), so retrying meant picking the package again. It now stays open with the reason
 * drawn under its sentence (`ConfirmModal`'s `refusal` slot), so the retry is the same button.
 *
 * The route is stubbed at `page.route`, so the reason on screen is the stub's own words.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const AGENT = "default_agent";

/** The refused overwrite: a 500 with its own words proves the reason came back into the card. */
const REFUSAL = { code: "probe_refused", message: "the agent state is read-only" };
const REFUSAL_LINE = `操作被拒绝：${REFUSAL.message}`;

/** The snapshot bytes the spec hands the picker; its base64 is what the page sends. */
const PACKAGE = "snapshot";
const PACKAGE_B64 = Buffer.from(PACKAGE).toString("base64");

/** Sign in a fresh owner and give the Project a model (the onboarding overlay covers the page). */
async function ready(page) {
  await provisionAndLogin(page.request, "r517import", P);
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
}

/**
 * Take over the snapshot import. Every POST is kept in `state.calls`; the first (non-confirm)
 * request is answered 409 `version_conflict` to raise the confirmation, and `state.refuse`
 * decides whether the confirmed overwrite is refused.
 */
async function stubImport(page, state) {
  const answer = (route, status, body) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  await page.route("**/api/projects/*/agents/*/import", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    state.calls.push(body);
    if (!body.confirm) {
      return answer(route, 409, {
        error: {
          code: "version_conflict",
          message: "The snapshot's version is not newer than the current one.",
        },
      });
    }
    if (state.refuse) return answer(route, 500, { error: REFUSAL });
    return answer(route, 200, { version: 2 });
  });
}

/** Hand the Agent State section's snapshot picker a package file. */
async function pickSnapshot(page) {
  await page.locator('input[type="file"][accept*=".tar.gz"]').setInputFiles({
    name: "snapshot.tar.gz",
    mimeType: "application/gzip",
    buffer: Buffer.from(PACKAGE),
  });
}

test("a refused snapshot overwrite keeps its confirmation open with the reason in it", async ({
  page,
}) => {
  await ready(page);
  const state = { calls: [], refuse: true };
  await stubImport(page, state);

  await page.goto(`/agents/${AGENT}`);
  await expect(page.getByText("Agent State", { exact: true })).toBeVisible();

  await pickSnapshot(page);
  const confirm = page.getByRole("dialog", { name: "版本冲突" });
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText("快照包版本不高于当前版本");

  // The confirmation's confirm resends with confirm: true; the stub refuses it.
  await confirm.getByRole("button", { name: "确认", exact: true }).click();

  // The reason is inside the confirmation, not in the section behind the card.
  const alert = confirm.getByRole("alert");
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();
  await expect(page.locator("section p.text-red-600")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" })).not.toContainText(REFUSAL.message);
  expect(state.calls).toEqual([
    { dataBase64: PACKAGE_B64 },
    { dataBase64: PACKAGE_B64, confirm: true },
  ]);

  // Past the six seconds a notification lived: the sentence is still in the confirmation.
  await page.waitForTimeout(7000);
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();

  // Closing the confirmation decides nothing; picking the same package asks a fresh question,
  // without the old sentence.
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).toHaveCount(0);
  await pickSnapshot(page);
  const reopened = page.getByRole("dialog", { name: "版本冲突" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry is the same confirmation; this time the write lands and the confirmation closes.
  state.refuse = false;
  await reopened.getByRole("button", { name: "确认", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  expect(state.calls).toHaveLength(4);
  expect(state.calls[3]).toEqual({ dataBase64: PACKAGE_B64, confirm: true });
});
