/**
 * Regression: the three help folds under the Messaging form speak the selected channel's own
 * language. Choosing 邮箱 once showed Feishu's prose — "create a self-built Feishu app", "message
 * the bot in Feishu first" — while the form above asked for an SMTP authorization code, because
 * an inline chain named every channel except email and fell through to Feishu.
 *
 * The folds are now one table keyed by the channel (features/messaging/messaging-help.ts). What
 * this spec pins is the reading, on the real panel: the email fold is titled for a mailbox, its
 * steps are about SMTP and the authorization code, and no Feishu sentence is left in it; switching
 * back to Feishu brings its own title and steps back, so a pass cannot come from a fold that
 * always shows one channel's copy.
 *
 * Every assertion reads the body of a fold it just opened, through the trigger's `aria-controls`:
 * the fold's collapsed state is what makes the assertion mean "this is what the reader sees".
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const USER = "messaging_help_reader";
const PASSWORD = "password123";
const AGENT = "default_agent";

/** The two titles this spec turns on (`S.email.setupTitle` and `S.messaging.faqSetupTitle`). */
const EMAIL_SETUP = "如何准备邮箱";
const FEISHU_SETUP = "如何创建机器人";

/** Provision the user, aim the Project's model at the mock, and open one conversation. */
async function openSession(page) {
  await provisionAndLogin(page.request, USER, PASSWORD);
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
  const created = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/${AGENT}/sessions`,
    { data: { provider: "custom", modelId: "claude-4-8", approvalMode: "allow-all" } },
  );
  expect(created.ok(), "create session").toBeTruthy();
  return (await created.json()).session.sessionId;
}

/** Open the conversation with the Messaging panel shown in the right dock. */
async function openPanel(page, sessionId) {
  await page.goto(`${BASE}/chat/${sessionId}`);
  await page.getByPlaceholder(/输入消息/).waitFor();
  await page.getByTestId("dock-toggle-right").click();
  await page.getByTestId("dock-pick-messaging").click();
  const panel = page.locator('[data-testid="dock"][data-position="right"][data-open="true"]');
  await expect(panel.locator('[data-tab-id="messaging"][data-active="true"]')).toBeVisible();
  return panel;
}

/** The channel selector's chip: a Segmented option is a button with `aria-pressed`. */
async function pickChannel(panel, name) {
  await panel.getByRole("button", { name, exact: true }).click();
  await expect(panel.getByRole("button", { name, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

/** Open one fold and read its body — the element its trigger names through `aria-controls`. */
async function openFold(panel, title) {
  const trigger = panel.getByRole("button", { name: title, exact: true });
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const id = await trigger.getAttribute("aria-controls");
  expect(id, "the fold names the body it controls").toBeTruthy();
  const body = panel.locator(`[id="${id}"]`);
  await expect(body).toBeVisible();
  return body;
}

test("the help folds follow the selected channel, email included", async ({ page }) => {
  const sessionId = await openSession(page);
  const panel = await openPanel(page, sessionId);

  // Feishu is the form the panel opens on: its fold says how to create a bot.
  await expect(panel.getByRole("button", { name: FEISHU_SETUP, exact: true })).toBeVisible();
  const feishuBody = await openFold(panel, FEISHU_SETUP);
  await expect(feishuBody).toContainText("飞书开发者后台");
  // Close it: the two folds share one slot, and this spec opens both during the run.
  await panel.getByRole("button", { name: FEISHU_SETUP, exact: true }).click();

  // 邮箱: a mailbox is prepared, not created — its own title, its own steps, no Feishu prose.
  await pickChannel(panel, "邮箱");
  await expect(panel.getByRole("button", { name: EMAIL_SETUP, exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: FEISHU_SETUP, exact: true })).toHaveCount(0);
  const emailBody = await openFold(panel, EMAIL_SETUP);
  await expect(emailBody).toContainText("SMTP");
  await expect(emailBody).toContainText("授权码");
  await expect(emailBody).not.toContainText("飞书");

  // The other two folds under the same form are this channel's too: "what binding does" says
  // mailbox and "sends only", troubleshooting says authorization code — and neither borrows a
  // Feishu sentence.
  await panel.getByRole("button", { name: EMAIL_SETUP, exact: true }).click();
  const whatBody = await openFold(panel, "绑定后会发生什么");
  await expect(whatBody).toContainText("邮箱");
  await expect(whatBody).toContainText("只发送");
  await expect(whatBody).not.toContainText("飞书");
  await panel.getByRole("button", { name: "绑定后会发生什么", exact: true }).click();
  const troubleBody = await openFold(panel, "常见问题");
  await expect(troubleBody).toContainText("授权码");
  await expect(troubleBody).not.toContainText("飞书");
  await panel.getByRole("button", { name: "常见问题", exact: true }).click();

  // Back to Feishu: its own fold returns, so the email reading above was not one fold's copy
  // shown for every channel.
  await pickChannel(panel, "飞书");
  await expect(panel.getByRole("button", { name: FEISHU_SETUP, exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: EMAIL_SETUP, exact: true })).toHaveCount(0);
  const backBody = await openFold(panel, FEISHU_SETUP);
  await expect(backBody).toContainText("飞书开发者后台");
});
