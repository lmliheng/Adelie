/**
 * Regression: a server with no install image still lets a person choose machines.
 *
 * The page used to read "this server has no image to push" as "nothing here can be done": the
 * add-machine picker and the selection bar's use verb were disabled on the strength of a field
 * that only speaks about INSTALLING. Choosing hosts and writing their ssh blocks send no files,
 * and using a machine that already carries the program only connects it — so a source checkout
 * (which has nothing to push until its first hot push) could not even open the picker that holds
 * the ssh-host form, and had to be talked out of it by a probe that stubbed the field.
 *
 * The fleet is stubbed, because the shape this test needs — one host in use and one that is not,
 * with no image — is what a development data root cannot supply. Everything else is real: the
 * server that serves the page is, and so are the page's own requests to it.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const IN_USE = "probe-gpu";
const ADDABLE = "probe-nas";

/** One machine in use for this Project: it carries the program, so using it pushes nothing. */
const MACHINE = {
  id: `ssh:${IN_USE}`,
  alias: IN_USE,
  installed: { version: "0.7.0", at: "2026-11-20T03:00:00.000Z" },
  machineId: "abcdefghijklmnop",
  local: false,
  connection: null,
  api: null,
  status: { state: "running", checkedAt: "2026-11-30T03:00:00.000Z", port: 4000 },
  root: "/root/.adelie",
};

/** A host in the ssh config nobody has installed on: what a picker row is made of. */
const HOST = {
  id: `ssh:${ADDABLE}`,
  alias: ADDABLE,
  installed: null,
  machineId: null,
  local: false,
  connection: null,
  api: null,
  status: null,
  root: "$HOME/.adelie/data",
};

const fleet = () => ({
  machines: [MACHINE, HOST],
  imageVersion: null,
  job: null,
  jobs: [],
});

const answer = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** The list, and the probe the page sends on its own while a machine is in use. */
async function stubFleet(page, state) {
  const list = async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, fleet());
  };
  await page.route("**/api/projects/*/machines", list);
  await page.route("**/api/projects/*/machines/probe", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await answer(route, fleet());
  });
  await page.route("**/api/projects/*/machines/use", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = await route.request().postDataJSON();
    state.uses.push(body);
    // A host nobody installed on cannot be brought in without an image; one that carries the
    // program is answered by the job (the list it comes back in says nothing new).
    const refused = (body.machines ?? [])
      .filter((id) => id === HOST.id)
      .map((machineId) => ({ machineId, why: "no-image" }));
    await answer(route, { ...fleet(), refused }, 202);
  });
}

test("with no image to push, the picker opens and the ssh-host form is reachable", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await stubFleet(page, { uses: [] });

  await page.goto("/machines");
  // The page still says the field that is missing, and now says what it does not take away.
  // (`attention` is the strip's name for the warning tone, as `notice-strip.tsx` spells it; the
  // seeded admin's initial-password banner is a strip of the same tone, so the text picks one.)
  await expect(
    page.locator('.ui-notice[data-tone="warning"]').filter({ hasText: "安装镜像" }),
  ).toContainText("已经装好程序的机器仍可连接");

  const picker = page.getByRole("button", { name: "添加机器…" });
  await expect(picker).toBeEnabled();
  await picker.click();

  // The host nobody installed on is offered, searchable like the rest, and the form that writes
  // one is at the foot of the same panel.
  const list = page.getByRole("listbox");
  await expect(list.getByRole("option").filter({ hasText: ADDABLE })).toBeVisible();
  await expect(page.getByPlaceholder("搜索主机…")).toBeVisible();
  await page.getByRole("button", { name: "新建", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "新建 ssh 主机" })).toBeVisible();
});

test("the selection bar's use is live without an image, and a host that needs installing says why it cannot", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = { uses: [] };
  await stubFleet(page, state);

  await page.goto("/machines");
  const card = page.locator("li").filter({ hasText: IN_USE }).first();
  await card.getByText(IN_USE).click();
  await expect(page.getByText("已选 1 台")).toBeVisible();

  // The bar's four glyphs sit in the row that carries the count: its use verb is no longer dimmed
  // by the missing image, and pressing it asks the server — which answers for the machine on
  // record, connecting it without sending anything.
  const bar = page.getByText("已选 1 台").locator("..");
  const use = bar.getByRole("button", { name: "启用", exact: true });
  await expect(use).toBeEnabled();
  await use.click();
  await expect.poll(() => state.uses.length).toBe(1);
  expect(state.uses[0]).toEqual({ machines: [MACHINE.id] });

  // A host that is not installed on is still refused, and the refusal is the sentence about the
  // image — the picker stays a thing a person can open, not a dead end they cannot leave. It
  // names the host it is about: in a batch, the notice alone left "which one" unanswered.
  await page.getByRole("button", { name: "添加机器…" }).click();
  await page.getByRole("listbox").getByRole("option").filter({ hasText: ADDABLE }).click();
  await page.getByRole("button", { name: "启用这 1 台" }).click();
  await expect.poll(() => state.uses.length).toBe(2);
  const strip = page.locator('.ui-notice[data-tone="danger"]');
  await expect(strip).toContainText(ADDABLE);
  await expect(strip).toContainText("安装镜像");
});
