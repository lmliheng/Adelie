/**
 * "Compact, then switch" whose compaction STARTED and later ended without completing: the
 * sentence stays above the input card instead of in a notification that dismisses itself.
 *
 * POST /compact answers 202 and the compaction runs asynchronously; when it fails (or is
 * aborted) the pick is still applied — holding it was about order, not a veto — and the old
 * notice was a six-second toast over a composer whose picker now reads the new level. The same
 * line the thinking-level write's own refusal uses (thinking-refusal, above the card) now says
 * both facts and stays until the control is touched again.
 *
 * The model mock answers a compaction request (the one carrying the default compaction prompt)
 * for this conversation with 400 — a definitive rejection, so the compaction settles failed at
 * once; the switch is pinned by the same PATCH an ordinary pick sends.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const MODEL = "claude-4-8";
/** The mock's turn-2 answer (mock-llm.mjs): the round is over and the Session idle. */
const REPLY = "Command finished; the result looks as expected.";
/** The Agent's default level, shown before the switch. */
const STILL = "中";
/** The picked level that lands even though the compaction failed. */
const SWITCHED = "高";
/** The line the composer draws for a failed compaction under a staged switch (S.chat.thinkingSwitchCompactFailed). */
const FAILED = "压缩未成功完成，思考等级已照常切换。";

// Exact: the "compacting" info toast is a button whose name also carries 思考等级.
const thinkingBtn = (page) => page.getByRole("button", { name: "思考等级", exact: true });
const card = (page) => page.getByRole("dialog", { name: "切换思考等级" });
const refusedLine = (page) => page.getByTestId("thinking-refusal");
const notifications = (page) => page.getByRole("region", { name: "通知" });
const composer = (page) => page.getByPlaceholder(/输入消息/);

/** Provision the user, aim the Project's model at the mock, and hand back its id. */
async function setUp(page, user) {
  await provisionAndLogin(page.request, user, P);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: MODEL },
      models: [
        {
          provider: "custom",
          modelId: MODEL,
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

/** A Session with one finished round, so a level switch has history to ask about. */
async function sessionWithConversation(page, projectId) {
  const created = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/default_agent/sessions`,
    { data: { provider: "custom", modelId: MODEL, approvalMode: "allow-all" } },
  );
  expect(created.ok(), "create session").toBeTruthy();
  const sessionId = (await created.json()).session.sessionId;
  await page.goto(`${BASE}/chat/${sessionId}`);
  const box = composer(page);
  await box.waitFor();
  // The marker makes the mock reject the compaction request; the ordinary turns answer normally.
  await box.fill("compaction fail test");
  await page.getByRole("button", { name: "发送" }).click();
  await expect(page.getByText(REPLY).first()).toBeVisible();
  await expect(thinkingBtn(page)).toBeEnabled();
  await expect(thinkingBtn(page)).toContainText(STILL);
  return sessionId;
}

test("a failed compaction keeps the switch, and says so above the card past six seconds", async ({
  page,
}) => {
  const projectId = await setUp(page, "switchcompactfailed");
  const sessionId = await sessionWithConversation(page, projectId);

  const pins = [];
  page.on("request", (req) => {
    if (req.method() === "PATCH" && new URL(req.url()).pathname === `/api/sessions/${sessionId}`) {
      pins.push(req.postDataJSON() ?? {});
    }
  });

  await thinkingBtn(page).click();
  await page.getByRole("button", { name: "高 (high)", exact: true }).click();
  const dialog = card(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "压缩后切换", exact: true }).click();

  // The compaction ended failed → the switch still applies, and the sentence sits above the
  // card that owns the picker (not only in the notification stack).
  const line = refusedLine(page);
  await expect(line).toBeVisible();
  await expect(line).toHaveText(FAILED);
  await expect(thinkingBtn(page)).toContainText(SWITCHED);
  expect(pins.some((p) => p.thinkingLevel === "high")).toBe(true);

  // It is the composer's own line: above the card, and not repeated as a notification.
  const lineBox = await line.boundingBox();
  const cardBox = await composer(page).boundingBox();
  expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(cardBox.y + 1);
  await expect(notifications(page)).not.toContainText(FAILED);

  // Past the six seconds a notification lived: the sentence is still beside the trigger.
  await page.waitForTimeout(7000);
  await expect(line).toBeVisible();
  await expect(line).toHaveText(FAILED);
  await expect(notifications(page)).not.toContainText(FAILED);
  await expect(thinkingBtn(page)).toContainText(SWITCHED);
});
