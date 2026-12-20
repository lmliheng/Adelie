/**
 * Regression: when the ignore-rules read fails, the rule box says the read failed — with the
 * server's reason and a 重试 button beside it — instead of claiming "no ignore rules yet".
 *
 * The box's empty state and a failed read used to look identical, with only a six-second toast
 * saying the read had not answered; a reader saw the Project declared rule-less (and with it that
 * nothing was being held back) for a list that was never read. The refusal now stands in the box
 * (`ignore-rules-load-refusal`) until Retry answers, and Retry reads the list again.
 *
 * Only the GET that lists the rules is refused at `page.route`; everything else is the app's own.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const P = "password123";
/** `usage.errorsIgnoreRuleNone` in the active (zh-CN) dictionary. */
const EMPTY = "还没有忽略规则。";
const RULES = "**/api/projects/*/usage/errors/ignores";
const FAILURE = { code: "errors_read_failed", message: "rules store is closed" };

const refusal = (page) => page.getByTestId("ignore-rules-load-refusal");
const notifications = (page) => page.getByRole("region", { name: "通知" });
const retryButton = (page) => page.getByRole("button", { name: "重试", exact: true });

/** Provision a fresh owner and open the cost center with the 已忽略 view available. */
async function setUp(page, user) {
  await provisionAndLogin(page.request, user, P);
  await page.goto(`${BASE}/usage`);
  await expect(page.getByRole("button", { name: "已忽略", exact: true })).toBeVisible({
    timeout: 30_000,
  });
}

test("a failed rules read stays in the rule box and Retry reads the list again", async ({
  page,
}) => {
  const user = `rulesread_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  await setUp(page, user);

  await page.route(RULES, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: FAILURE }),
    });
  });

  await page.getByRole("button", { name: "已忽略", exact: true }).click();

  // The reason is in the box, in the app's own wording, and the box does not claim there are no
  // rules — nor is the sentence a dismissible notification.
  await expect(refusal(page)).toBeVisible();
  await expect(refusal(page)).toContainText(FAILURE.message);
  await expect(refusal(page)).toContainText("没能读出忽略规则");
  await expect(page.getByText(EMPTY)).toHaveCount(0);
  await expect(notifications(page).getByRole("button")).toHaveCount(0);

  // Past the six seconds a toast lived: box, reason and retry button are still there.
  await page.waitForTimeout(7000);
  await expect(refusal(page)).toBeVisible();
  await expect(retryButton(page)).toBeVisible();
  await expect(notifications(page).getByRole("button")).toHaveCount(0);

  // The same button, let through, reads the list: no rule yet is now a true statement, and the
  // refusal goes with the read that answered.
  await page.unroute(RULES);
  await retryButton(page).click();
  await expect(refusal(page)).toHaveCount(0);
  await expect(page.getByText(EMPTY)).toBeVisible();
});
