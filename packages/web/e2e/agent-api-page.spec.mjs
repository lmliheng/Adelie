/**
 * The Agent API page of Settings (admin only, server-global), end to end: the switch opens on the
 * value the server stores (off, when that is what is stored — not the compiled default), turning
 * it on is the one write it sends, and turning it off asks first, in a card that writes only
 * after yes and closes only once that write landed. A page the reader leaves and enters again
 * reads the server again, and the knob stays dead until a stored value arrives.
 *
 * The page's own rules have node-only unit tests (`settings-read`), and the two refusals it draws
 * are each covered by a browser spec (`server-api-off-refusal` / `server-switch-read-refusal`).
 * What none of them watch is the page being *used*: this package's vitest has no DOM, so a switch
 * that showed the compiled default instead of the stored value, a flip on that sent more than the
 * one field it changes, a card that wrote before it was answered, a cancelled card that had
 * written anyway, a switch that stayed on after the write landed, a re-entered page that kept
 * what the window remembered, or a knob a person could press before any value had been read,
 * would all have stayed green.
 *
 * Three tests:
 * 1. the server holds the switch off; the page opens on off, and turning it on is the one PUT
 *    (`agentApiEnabled: true` alone) that lands in the server, with a fresh mount reading it back;
 * 2. turning it off asks first — the knob stays on and nothing is written while the card stands,
 *    cancelling decides nothing, yes is the one PUT that closes the card and leaves the server
 *    off, and turning it back on writes at once with no card;
 * 3. a slow read keeps the switch disabled until a stored value arrives, a press while it is out
 *    does nothing at all (no question card, no optimistic move, no write), and the value that
 *    lands is the server's.
 *
 * The settings are server-global in a data root every spec of the run shares, and other specs
 * call every Agent's API with this switch on, so every test leaves it on — including the one that
 * turns it off halfway.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;

/** S.settings.agentApiToggle: the switch's own name. */
const SWITCH = "允许 Agent API";
/** S.settings.agentApiOffTitle. */
const OFF_TITLE = "关闭 Agent API？";
/** S.settings.agentApiOffConfirm, the part that says what follows. */
const OFF_SENTENCE = "这台服务器上所有 Agent 的 API 会立即拒绝请求";

/** The server-wide switch as the server holds it. */
const stored = async (request) =>
  (await (await request.get(`${BASE}/api/admin/settings`)).json()).settings.agentApiEnabled;

/** Writes the switch the way another admin a moment ago would have, and reads it back. */
async function setEnabled(page, enabled) {
  const res = await page.request.put(`${BASE}/api/admin/settings`, {
    data: { agentApiEnabled: enabled },
  });
  expect(res.ok(), "put settings").toBeTruthy();
  expect(await stored(page.request)).toBe(enabled);
}

/**
 * The account menu, then 设置, then the Agent API page — the way a person opens it. The page it
 * starts from is the Agents list: the onboarding a Project without a model key asks for on the
 * chat page is not part of this test.
 */
async function openAgentApi(page) {
  await page.goto("/agents");
  // The sidebar's user row shares its name with the Project switcher (the initial Project is
  // named after the user), so take the last match — the bottom account menu.
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "Agent API", exact: true }).click();
  return settings;
}

/** Records the bodies of the PUTs this page sends to `/api/admin/settings`, letting them through. */
async function watchPuts(page) {
  const sent = [];
  await page.route("**/api/admin/settings", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    sent.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fallback();
  });
  return sent;
}

test("the page opens on the stored value, and turning it on is the one write it sends", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  // The server holds the switch off — what the page must open on, rather than the compiled
  // default the component starts with.
  await setEnabled(page, false);

  const puts = await watchPuts(page);
  await openAgentApi(page);
  const knob = page.getByRole("switch", { name: SWITCH });
  await expect(knob).toBeEnabled();
  await expect(knob).toHaveAttribute("aria-checked", "false");

  // Turning it on is one write, carrying only the field it changes, and the server holds it.
  await knob.click();
  await expect(knob).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0]).toEqual({ agentApiEnabled: true });
  expect(await stored(page.request)).toBe(true);

  // A fresh mount reads it back from the server instead of starting over from the default.
  await page.reload();
  await openAgentApi(page);
  const again = page.getByRole("switch", { name: SWITCH });
  await expect(again).toBeEnabled();
  await expect(again).toHaveAttribute("aria-checked", "true");
});

test("turning it off asks first: cancelling writes nothing, and yes is the one write that closes the card", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await setEnabled(page, true);

  const puts = await watchPuts(page);
  await openAgentApi(page);
  const knob = page.getByRole("switch", { name: SWITCH });
  await expect(knob).toHaveAttribute("aria-checked", "true");

  // The question stands in its own card, naming what follows — and nothing has been written
  // while it stands: the knob is still on, which is what the server still holds.
  await knob.click();
  const card = page.getByRole("dialog", { name: OFF_TITLE });
  await expect(card).toBeVisible();
  await expect(card).toContainText(OFF_SENTENCE);
  await expect(knob).toHaveAttribute("aria-checked", "true");
  expect(puts).toHaveLength(0);
  expect(await stored(page.request)).toBe(true);

  // Cancelling decides nothing, and the switch is exactly where it was.
  await card.getByRole("button", { name: "取消" }).click();
  await expect(card).toHaveCount(0);
  await expect(knob).toHaveAttribute("aria-checked", "true");
  expect(puts).toHaveLength(0);

  // Asking again and answering yes is the one write; the card closes only once it landed.
  await knob.click();
  const reopened = page.getByRole("dialog", { name: OFF_TITLE });
  await expect(reopened).toBeVisible();
  await reopened.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(reopened).toHaveCount(0);
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0]).toEqual({ agentApiEnabled: false });
  await expect(knob).toHaveAttribute("aria-checked", "false");
  expect(await stored(page.request)).toBe(false);

  // Turning it back on asks nothing and writes at once, and leaves the switch on for the specs
  // that call every Agent's API after this one.
  await knob.click();
  await expect.poll(() => puts.length).toBe(2);
  expect(puts[1]).toEqual({ agentApiEnabled: true });
  await expect(knob).toHaveAttribute("aria-checked", "true");
  expect(await stored(page.request)).toBe(true);
});

test("the switch stays dead until a stored value arrives, and the value that lands is the server's", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await setEnabled(page, false);

  // Hold the settings read: the section mounts, but no stored value has arrived yet.
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route("**/api/admin/settings", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await gate;
    await route.fallback();
  });

  const puts = await watchPuts(page);
  await openAgentApi(page);
  const knob = page.getByRole("switch", { name: SWITCH });
  await expect(knob).toBeVisible();
  await expect(knob).toBeDisabled();
  // The component starts from its compiled default (on), so that is what a reader sees while the
  // read is out — not the stored off.
  await expect(knob).toHaveAttribute("aria-checked", "true");

  // A press that lands while the read is out does nothing at all: no question card (turning this
  // switch off asks first), no optimistic move, no write. The press is expected to time out on a
  // disabled element — that is the point: the page must not act on a value nobody has read. The
  // cost of not having this line is a page that either flips from a guess or asks its question
  // about a state the server never had.
  await knob.click({ timeout: 1_000 }).catch(() => {});
  await expect(page.getByRole("dialog", { name: OFF_TITLE })).toHaveCount(0);
  expect(puts).toEqual([]);
  await expect(knob).toHaveAttribute("aria-checked", "true");

  // The read lands: the knob becomes usable and shows what the server stores, not the value the
  // component started from.
  release();
  await expect(knob).toBeEnabled();
  await expect(knob).toHaveAttribute("aria-checked", "false");

  // Leave the switch on for the specs that call every Agent's API after this one.
  await setEnabled(page, true);
});
