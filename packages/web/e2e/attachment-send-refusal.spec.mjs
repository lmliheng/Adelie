/**
 * Regression: a Send pressed while a staged image upload is still failed says why it sent nothing
 * above the card — and keeps saying it — instead of leaving only a six-second toast.
 *
 * The press writes nothing: the failed tile and its retry button stay exactly as they were, so
 * while the reason lived in a toast the screen six seconds later read as though Send had never
 * been pressed. The line now draws above the card (`failedUploadRefusal`,
 * `data-testid="attachment-send-refusal"`) and clears when that upload succeeds or its tile is
 * removed — the two things the sentence itself asks for.
 *
 * The upload is refused at `page.route` (`POST /api/me/uploads`); everything else is the app's
 * own, including the retry that stages the image and the message that then goes out.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const MODEL = { provider: "custom", modelId: "claude-4-8" };
/** A one-pixel PNG: small enough to inline, real enough for the worker to decode and normalize. */
const DOT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
/** `chat.attachmentsFailed` in the active (zh-CN) dictionary. */
const REFUSAL = "有附件未能上传，重试或移除后再发送。";
const UPLOADS = "**/api/me/uploads**";

const refusal = (page) => page.getByTestId("attachment-send-refusal");
const notifications = (page) => page.getByRole("region", { name: "通知" });
const sendButton = (page) => page.getByRole("button", { name: "发送", exact: true });
const retryButton = (page) => page.getByRole("button", { name: /^重试上传/ });
const removeImage = (page) => page.getByRole("button", { name: /^移除图片/ });

/** A user with the mock as the Project's model, and one Session's composer in view. */
async function setUp(page, user) {
  await provisionAndLogin(page.request, user, P);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: MODEL,
      models: [{ ...MODEL, apiKey: "sk-mock", baseUrl: MOCK, contextWindow: 200000 }],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
  const created = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/default_agent/sessions`,
    { data: { ...MODEL, approvalMode: "allow-all" } },
  );
  expect(created.ok(), await created.text()).toBeTruthy();
  await page.goto(`${BASE}/chat/${(await created.json()).session.sessionId}`);
  await page.getByPlaceholder(/输入消息/).waitFor();
}

/** Refuses every staging upload until the route is removed. */
async function refuseUploads(page) {
  await page.route(UPLOADS, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await route.fulfill({ status: 500, contentType: "text/plain", body: "upload unavailable" });
  });
}

/** Picks the small PNG and waits for the tile to land in its error state. */
async function pickFailedImage(page) {
  await page.locator('input[type="file"][accept="image/*"]').setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: DOT_PNG,
  });
  await expect(retryButton(page)).toBeVisible({ timeout: 15_000 });
}

test("a Send blocked by a failed upload keeps its reason above the card, and Retry clears it", async ({
  page,
}) => {
  await setUp(page, "attachsend_retry");
  await refuseUploads(page);
  const uploads = [];
  const tasks = [];
  page.on("request", (req) => {
    if (req.method() !== "POST") return;
    const path = new URL(req.url()).pathname;
    if (path === "/api/me/uploads") uploads.push(req.url());
    if (path.endsWith("/tasks")) tasks.push(req.url());
  });
  await pickFailedImage(page);
  await page.getByPlaceholder(/输入消息/).fill("看一下这张图");
  await sendButton(page).click();

  // One line above the card, in the app's own words — not a notification.
  await expect(refusal(page)).toBeVisible();
  await expect(refusal(page)).toHaveText(REFUSAL);
  await expect(notifications(page)).not.toContainText("有附件未能上传");
  // Nothing went out, and the draft stayed put.
  await page.waitForTimeout(500);
  expect(tasks).toEqual([]);
  await expect(page.locator("textarea")).toHaveValue("看一下这张图");

  // Past the six seconds a toast lived: the sentence is still there.
  await page.waitForTimeout(7000);
  await expect(refusal(page)).toHaveText(REFUSAL);

  // Retry stages the image: the line clears, and the same press now sends.
  await page.unroute(UPLOADS);
  await retryButton(page).click();
  await expect(retryButton(page)).toHaveCount(0, { timeout: 15_000 });
  await expect(refusal(page)).toHaveCount(0);
  expect(uploads.length).toBe(2);
  await sendButton(page).click();
  await expect.poll(() => tasks.length, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(page.locator("textarea")).toHaveValue("");
});

test("removing the failed upload clears the blocked-send reason", async ({ page }) => {
  await setUp(page, "attachsend_remove");
  await refuseUploads(page);
  await pickFailedImage(page);
  await page.getByPlaceholder(/输入消息/).fill("hello");
  await sendButton(page).click();
  await expect(refusal(page)).toHaveText(REFUSAL);

  await removeImage(page).click();
  await expect(removeImage(page)).toHaveCount(0);
  await expect(refusal(page)).toHaveCount(0);
});
