/**
 * Regression: turning the server-wide "Agent API" switch ON is the one place on that page that
 * moves before the server answers, and the one place nothing watched — a refused write puts the
 * knob back on the stored value and names the reason on a line under it, the retry clears that
 * sentence and writes at once, and while the write is in flight the knob is dead so a second flip
 * cannot race the first.
 *
 * The page's happy path is `agent-api-page`; the two refusals it already covered are the off
 * write (inside the card that asked, `server-api-off-refusal`) and the settings read
 * (`server-switch-read-refusal`). Turning the switch ON moves optimistically (`agent-api-section`
 * sets the knob before the write and puts it back in `settle`), so nothing was watching that
 * revert: a knob left on over a server that still holds off would let every Agent's API answer
 * for a switch this page never managed to open, and the reader would have no line saying why —
 * this package's vitest has no DOM, and the write refusal for this control had no browser spec.
 *
 * The write is refused at `page.route` and every check reads `/api/admin/settings` back, so the
 * sentence on screen and the server's own state are both covered. The settings are server-global
 * in a data root the whole run shares and other specs call every Agent's API with this switch on,
 * so every test leaves it on.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;

/** S.settings.agentApiToggle: the switch's own name. */
const SWITCH = "允许 Agent API";
/** S.errors.byCode.internal — the app's words for the code the refusal carries. */
const REASON = "服务器内部错误，请稍后重试。";
/** The refusal as the server would answer: English on the wire, never shown as it is. */
const REFUSAL = { code: "internal", message: "RAW ENGLISH SERVER MESSAGE" };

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
 * Take over the switch's write: `state.seen` keeps every one of them, and while `state.refuse`
 * is set the write is answered with the refusal instead of reaching the real route. A held
 * `state.gate` keeps it in flight until the test lets it go.
 */
async function interceptWrite(page, state) {
  await page.route("**/api/admin/settings", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    state.seen.push(route.request().postData() ?? "");
    if (state.gate !== undefined) await state.gate;
    if (!state.refuse) return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: REFUSAL }),
    });
  });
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

/** The notification region: a refusal must not be announced there (that is the old toast). */
const notifications = (page) => page.getByRole("region", { name: "通知" });

test("a refused turn-on puts the knob back on the stored value, says why under it, and the retry clears both", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await setEnabled(page, false);

  const state = { seen: [], refuse: true };
  await interceptWrite(page, state);

  await openAgentApi(page);
  const knob = page.getByRole("switch", { name: SWITCH });
  await expect(knob).toBeEnabled();
  await expect(knob).toHaveAttribute("aria-checked", "false");

  // The knob moves with the click (that is the optimistic half), so what proves the reversion
  // is what the click settles on: the switch back on the value the server still holds — not
  // left on over a server that never opened the API.
  await knob.click();
  await expect.poll(() => state.seen.length).toBe(1);
  expect(JSON.parse(state.seen[0])).toEqual({ agentApiEnabled: true });
  await expect(knob).toHaveAttribute("aria-checked", "false");

  // The reason is a line under the switch, in the app's words for the code — not the wire
  // message, and not a notification that dismisses itself.
  await expect(page.getByText(REASON)).toBeVisible();
  await expect(page.getByText(REFUSAL.message)).toHaveCount(0);
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(await stored(page.request)).toBe(false);

  // The same knob is the retry: this time the write lands, the one write it sends is the same
  // single field, the sentence about the earlier attempt is gone, and the server holds it.
  state.refuse = false;
  await knob.click();
  await expect(knob).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => state.seen.length).toBe(2);
  expect(JSON.parse(state.seen[1])).toEqual({ agentApiEnabled: true });
  await expect(page.getByText(REASON)).toHaveCount(0);
  expect(await stored(page.request)).toBe(true);
});

test("the knob is dead while the write is in flight, and lands on what the server answered", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await setEnabled(page, false);

  // Hold the write: the click moves the knob and sends, and the answer has not arrived yet.
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const state = { seen: [], refuse: false, gate };
  await interceptWrite(page, state);

  await openAgentApi(page);
  const knob = page.getByRole("switch", { name: SWITCH });
  await expect(knob).toBeEnabled();
  await expect(knob).toHaveAttribute("aria-checked", "false");

  await knob.click();
  await expect.poll(() => state.seen.length).toBe(1);
  // In flight: the knob shows the pending value and cannot be flipped again, so a second click
  // cannot race the first write.
  await expect(knob).toHaveAttribute("aria-checked", "true");
  await expect(knob).toBeDisabled();
  expect(state.seen).toHaveLength(1);

  // The write lands: the knob stays on the value the server answered with and is usable again.
  release();
  await expect(knob).toBeEnabled();
  await expect(knob).toHaveAttribute("aria-checked", "true");
  expect(await stored(page.request)).toBe(true);
  expect(state.seen).toHaveLength(1);
});
