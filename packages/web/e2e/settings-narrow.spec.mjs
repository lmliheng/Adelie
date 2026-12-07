/**
 * The Settings dialog at a phone's width: the shell that every settings page sits in, measured
 * where it changes shape instead of where it always looks the same.
 *
 * `PagedDialog` is the shell behind Settings, and its rail is the one thing about the dialog that
 * is laid out differently on a phone: the column of pages folds into a single horizontal strip
 * above the pane that scrolls sideways, the group headings ("个人" / "服务器") are dropped along
 * with the second dimension, and the panel itself is docked to the bottom of the screen as a
 * sheet instead of floating as a centred card. From `sm` (640px) up it is the column and the card
 * again. Every settings page's own browser suite opens the dialog at the desktop width, so none of
 * that folding had anything watching it: a strip that wrapped its rows into a clipped second line,
 * a rail that could not scroll to a page past the right edge, a group heading left behind at the
 * phone's width, a page lost when the window crossed the breakpoint with the dialog open, or the
 * close cross pushed off screen would all have stayed green.
 *
 * Three tests, all as the seeded administrator (the server group exists only for an admin, and the
 * group headings are what test 1 and test 3 are about):
 * 1. at 390 the panel is docked to the bottom, the rail is one left-to-right strip whose rows
 *    share a line and which scrolls sideways, the group headings are not drawn, the dialog and the
 *    page do not overflow sideways, and the last page of the rail is reachable by tapping its row;
 * 2. the close cross stays on screen, closing puts the dialog away, and the next opening starts on
 *    the first page again (the dialog resolves its page against the visible pages on every open);
 * 3. widening the open dialog to 1280 turns the rail back into a stacked column, draws the group
 *    headings, keeps the reader on the page they had chosen, and centres the panel as a card.
 *
 * The drawer that holds the sidebar on a phone is the way to the account menu — the account row
 * lives in the drawer's sidebar, so opening the dialog the way a person does exercises that path
 * too. The dialog itself is portalled to the body, so it outlives the drawer underneath.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** The phone this is about (the dock suite's width, so one narrow shape is exercised everywhere). */
test.use({ viewport: { width: 390, height: 844 } });

/** The first page of the rail — where an opening starts when nothing names a page. */
const FIRST_PAGE = "个人资料";
/** A page at the far end of the rail: reaching it is what "the strip scrolls" has to mean. */
const LAST_PAGE = "应用信息";

/**
 * Sign in as the seeded administrator and give the Project a model (without one the onboarding
 * overlay covers the shell), then land on the new-chat page.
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
  await page.goto(`${BASE}/chat`);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
}

/**
 * The settings dialog, opened the way a person opens it on a phone: the top bar's drawer button,
 * the account row at the drawer's foot, then 设置. Called again while the drawer is still open
 * (the dialog does not close it), the first step is skipped.
 */
async function openSettings(page) {
  const accountRow = page.getByRole("button", { name: ADMIN_ID }).last();
  if (!(await accountRow.isVisible().catch(() => false))) {
    // The top bar has one button; its name is the drawer's contents ("Session"), possibly with
    // an update hint appended, so it is found by its place rather than its words.
    await page.getByRole("banner").getByRole("button").first().click();
  }
  await accountRow.click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  return settings;
}

/** The rail of pages: the dialog's own `<nav>`, named by the dialog's title. */
function railOf(settings) {
  return settings.getByRole("navigation", { name: "设置" });
}

test("at 390 the dialog is a bottom sheet whose rail is one sideways-scrolling strip, and its last page is reachable", async ({
  page,
}) => {
  await ready(page);
  const settings = await openSettings(page);

  // Docked to the bottom and as wide as the screen: the sheet posture, not the centred card. The
  // panel rises into place with the shared 170 ms `anim-pop` (a scale plus travel), so the sheet
  // is measured once that entrance has settled — the poll names the shape, not a sleep.
  const viewport = page.viewportSize();
  await expect
    .poll(
      async () => {
        const b = await settings.boundingBox();
        return Math.round(viewport.height - (b.y + b.height));
      },
      { message: "docked to the bottom" },
    )
    .toBe(0);
  const box = await settings.boundingBox();
  expect(box.width, "as wide as the phone").toBeGreaterThanOrEqual(viewport.width - 1);

  // The rail is a single strip: every row on one line, laid left to right (a wrapped rail would
  // put some rows below the first, and a vertical one would stack them all).
  const rail = railOf(settings);
  const rows = await rail.getByRole("button").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y };
    }),
  );
  expect(rows.length, "every page is in the strip").toBeGreaterThan(8);
  const tops = rows.map((r) => r.y);
  expect(Math.max(...tops) - Math.min(...tops), "one line").toBeLessThanOrEqual(2);
  const xs = rows.map((r) => r.x);
  expect(xs, "left to right").toEqual([...xs].sort((a, b) => a - b));

  // It scrolls sideways rather than squeezing its labels, and the group headings are dropped.
  const railMetrics = await rail.evaluate((el) => ({
    scroll: el.scrollWidth,
    client: el.clientWidth,
  }));
  expect(railMetrics.scroll, "the strip is wider than the rail").toBeGreaterThan(
    railMetrics.client,
  );
  await expect(rail.getByText("个人", { exact: true })).toBeHidden();
  await expect(rail.getByText("服务器", { exact: true })).toBeHidden();

  // Nothing overflows sideways — neither the sheet nor the page behind it.
  const overflow = await settings.evaluate((el) => ({
    panel: el.scrollWidth - el.clientWidth,
    doc: document.scrollingElement.scrollWidth - window.innerWidth,
  }));
  expect(overflow.panel, "the sheet does not overflow sideways").toBeLessThanOrEqual(1);
  expect(overflow.doc, "the page does not overflow sideways").toBeLessThanOrEqual(1);

  // The far end of the strip is reachable by tapping its row (the click scrolls the strip).
  await rail.getByRole("button", { name: LAST_PAGE, exact: true }).click();
  await expect(settings.locator("h2").first(), "the pane followed the strip").toHaveText(LAST_PAGE);
  await expect(
    rail.getByRole("button", { name: LAST_PAGE, exact: true }),
    "the chosen row is the rail's current one",
  ).toHaveAttribute("aria-current", "page");
  // The page it opened is on screen, not below the fold of the sheet.
  const heading = await settings.locator("h2").first().boundingBox();
  expect(heading.y, "the pane heading is inside the screen").toBeGreaterThanOrEqual(0);
  expect(heading.y + heading.height).toBeLessThanOrEqual(viewport.height + 1);
});

test("the close cross stays on screen, and the next opening starts on the first page again", async ({
  page,
}) => {
  await ready(page);
  const settings = await openSettings(page);
  const rail = railOf(settings);
  await rail.getByRole("button", { name: LAST_PAGE, exact: true }).click();
  await expect(settings.locator("h2").first()).toHaveText(LAST_PAGE);

  // On a phone the close cross is the one way out that does not rely on Escape; it has to sit
  // inside the screen.
  const close = settings.getByRole("button", { name: "关闭" });
  const closeBox = await close.boundingBox();
  expect(closeBox.y, "the close cross is below the screen's top edge").toBeGreaterThanOrEqual(0);
  expect(closeBox.y + closeBox.height, "and above its bottom edge").toBeLessThanOrEqual(
    page.viewportSize().height,
  );
  expect(closeBox.x, "inside the right edge").toBeGreaterThanOrEqual(0);
  expect(closeBox.x + closeBox.width).toBeLessThanOrEqual(page.viewportSize().width + 1);

  await close.click();
  await expect(settings).toBeHidden();

  // A fresh opening resolves to the first page: the choice above is not remembered anywhere.
  const reopened = await openSettings(page);
  await expect(reopened.locator("h2").first()).toHaveText(FIRST_PAGE);
});

test("widening the open dialog restores the column and the headings and keeps the reader's page", async ({
  page,
}) => {
  await ready(page);
  const settings = await openSettings(page);
  const rail = railOf(settings);
  await rail.getByRole("button", { name: LAST_PAGE, exact: true }).click();
  await expect(settings.locator("h2").first()).toHaveText(LAST_PAGE);

  await page.setViewportSize({ width: 1280, height: 844 });

  // The rail is a column again: rows below one another, the headings drawn above their groups.
  const tops = await rail
    .getByRole("button")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
  expect(Math.max(...tops) - Math.min(...tops), "stacked rows").toBeGreaterThan(100);
  await expect(rail.getByText("个人", { exact: true })).toBeVisible();
  await expect(rail.getByText("服务器", { exact: true })).toBeVisible();

  // The page the reader had chosen is still the page, in the rail and in the pane.
  await expect(settings.locator("h2").first()).toHaveText(LAST_PAGE);
  await expect(rail.getByRole("button", { name: LAST_PAGE, exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // And the panel is a centred card rather than the phone's sheet.
  const box = await settings.boundingBox();
  expect(box.width, "a card, not the full width").toBeLessThan(1280);
  expect(Math.abs(box.x + box.width / 2 - 640), "centred in the window").toBeLessThanOrEqual(2);
});
