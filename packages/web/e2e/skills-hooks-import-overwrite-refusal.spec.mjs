/**
 * Regression: the overwrite confirmation raised by importing a zip over an installed skill or
 * hook package keeps its question — with the server's words inside it — when the overwrite is
 * refused, instead of closing on the way out of the request.
 *
 * Both tabs import through the same archive route (`…/skills/archive`, `…/hooks/archive`): the
 * first POST answers 409 `skill_exists` / `hook_exists`, which opens the overwrite confirmation,
 * and its confirm resends the same zip with `overwrite: true`. The confirmation used to close
 * before the answer returned: when the overwrite was refused, the installed copy was still the
 * old one on disk, yet the reason landed under the import modal behind the card. The card now
 * stays open with the reason drawn under its sentence (`ConfirmModal`'s `refusal` slot), so the
 * retry is the same button.
 *
 * The two tabs are the same defect in two places, mirroring the vault overwrite pair
 * (`vault-overwrite-refusal.spec.mjs`): the archive POST is stubbed at `page.route`, so the
 * reason on screen is the stub's own words.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const AGENT = "default_agent";

/** The refused overwrite: a 500 with its own words proves the reason came back into the card. */
const REFUSAL = { code: "probe_refused", message: "the archive store is read-only" };
const REFUSAL_LINE = `操作被拒绝：${REFUSAL.message}`;

/** A minimal empty zip: the browser reads it into base64, and the stubbed route never parses it. */
const ZIP = Buffer.from("PK\x05\x06" + "\0".repeat(18), "binary");

/** Provision the user and give the Project a model (the onboarding overlay covers the page). */
async function projectWithModel(page, user) {
  await provisionAndLogin(page.request, user, P);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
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
  return projectId;
}

/**
 * Take over the archive install: every POST is kept in `calls`, the first upload is answered
 * with the 409 that asks the overwrite question, and `state.refuse` decides whether the
 * overwrite itself is refused.
 */
async function stubArchive(page, kind, state) {
  const conflictCode = kind === "skills" ? "skill_exists" : "hook_exists";
  const conflictMessage =
    kind === "skills"
      ? "Skill is already installed: probe-skill"
      : "Hook package is already installed: probe-hook";
  const okBody = kind === "skills" ? { skills: [] } : { hooks: [] };
  await page.route(`**/api/projects/*/agents/*/${kind}/archive`, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    state.calls.push(body);
    if (!body.overwrite) {
      return route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: conflictCode, message: conflictMessage } }),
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
      body: JSON.stringify(okBody),
    });
  });
}

/** The notification region: a refusal must stay in the card, not be announced there. */
const notifications = (page) => page.getByRole("region", { name: "通知" });

/** Drive one tab's import-overwrite path: refused first, retried to success, reopened clean. */
async function driveOverwriteRefusal(page, cfg) {
  await projectWithModel(page, cfg.user);
  const state = { calls: [], refuse: true };
  await stubArchive(page, cfg.kind, state);

  await page.goto(`/agents/${AGENT}?tab=${cfg.tab}`);
  const openButton = page.getByRole("button", { name: cfg.importLabel, exact: true });
  await expect(openButton).toBeEnabled();
  await openButton.click();
  const importDialog = page.getByRole("dialog", { name: cfg.importLabel });
  await expect(importDialog).toBeVisible();

  const fileInput = importDialog.locator('input[type="file"]');
  await fileInput.setInputFiles({ name: cfg.fileName, mimeType: "application/zip", buffer: ZIP });

  const confirm = page.getByRole("dialog", { name: cfg.overwriteTitle });
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText(cfg.packageName);

  await confirm.getByRole("button", { name: cfg.overwriteAction, exact: true }).click();

  // The reason is in the card that asked, not under the import modal behind it and not a toast.
  const alert = confirm.getByRole("alert");
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();
  await expect(importDialog).toBeVisible();
  await expect(importDialog.getByText(REFUSAL.message)).toHaveCount(0);
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(state.calls).toHaveLength(2);
  expect(state.calls[0].overwrite).toBeUndefined();
  expect(state.calls[1].overwrite).toBe(true);
  expect(state.calls[1].dataBase64).toBe(state.calls[0].dataBase64);

  // Past the six seconds a notification lived: the sentence is still in the card.
  await page.waitForTimeout(7000);
  await expect(alert).toHaveText(REFUSAL_LINE);
  await expect(confirm).toBeVisible();

  // Closing the card decides nothing; picking the same zip again asks a fresh question.
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(importDialog).toBeVisible();
  await fileInput.setInputFiles({ name: cfg.fileName, mimeType: "application/zip", buffer: ZIP });
  const reopened = page.getByRole("dialog", { name: cfg.overwriteTitle });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  // The retry is the same card; this time the write lands and both dialogs close.
  state.refuse = false;
  await reopened.getByRole("button", { name: cfg.overwriteAction, exact: true }).click();
  await expect(reopened).toHaveCount(0);
  await expect(importDialog).toHaveCount(0);
  expect(state.calls).toHaveLength(4);
  expect(state.calls[3].overwrite).toBe(true);
}

test("a refused skill overwrite keeps the confirmation, its sentence and the old copy", async ({
  page,
}) => {
  await driveOverwriteRefusal(page, {
    user: "r514skill",
    kind: "skills",
    tab: "skills",
    importLabel: "导入技能",
    fileName: "probe-skill.zip",
    overwriteTitle: "覆盖已安装技能",
    overwriteAction: "覆盖安装",
    packageName: "probe-skill",
  });
});

test("a refused hook overwrite keeps the confirmation, its sentence and the old copy", async ({
  page,
}) => {
  await driveOverwriteRefusal(page, {
    user: "r514hook",
    kind: "hooks",
    tab: "hooks",
    importLabel: "导入钩子",
    fileName: "probe-hook.zip",
    overwriteTitle: "覆盖已安装钩子包",
    overwriteAction: "覆盖安装",
    packageName: "probe-hook",
  });
});
