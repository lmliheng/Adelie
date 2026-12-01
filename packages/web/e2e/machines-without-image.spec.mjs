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
/** A second host nobody installed on: a batch of two refusals is two lines, not one paragraph. */
const ADDABLE_2 = "probe-edge";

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

/** The same, for the second picker row. */
const HOST_2 = { ...HOST, id: `ssh:${ADDABLE_2}`, alias: ADDABLE_2 };

const fleet = () => ({
  machines: [MACHINE, HOST, HOST_2],
  imageVersion: null,
  job: null,
  jobs: [],
});

const answer = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/**
 * The list, and the probe the page sends on its own while a machine is in use.
 *
 * `whyOf` decides what the server refuses each id in a "use" batch with; the default is the
 * server's own rule for this fleet — a host nobody installed on needs an image, one that carries
 * the program is answered by the job. A test that needs two refusals at once passes its own.
 */
async function stubFleet(page, state, whyOf = (id) => (id === HOST.id ? "no-image" : null)) {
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
    const refused = (body.machines ?? [])
      .map((machineId) => ({ machineId, why: whyOf(machineId) }))
      .filter((entry) => entry.why !== null);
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

test("a batch refused for two machines gives each machine its own line", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = { uses: [] };
  // Both hosts would need an install, so the server answers both by id and the page has two
  // sentences to show. Run together (7.247's first leftover) they read as one long paragraph
  // about the batch; one per line, the reader can see which sentence is about which host.
  await stubFleet(page, state, () => "no-image");

  await page.goto("/machines");
  await page.getByRole("button", { name: "添加机器…" }).click();
  const listbox = page.getByRole("listbox");
  await listbox.getByRole("option").filter({ hasText: ADDABLE }).click();
  await listbox.getByRole("option").filter({ hasText: ADDABLE_2 }).click();
  await page.getByRole("button", { name: "启用这 2 台" }).click();
  await expect.poll(() => state.uses.length).toBe(1);
  expect([...state.uses[0].machines].sort()).toEqual([HOST.id, HOST_2.id].sort());

  const strip = page.locator('.ui-notice[data-tone="danger"]');
  const lines = strip.getByRole("listitem");
  await expect(lines).toHaveCount(2);
  // Each line carries its own host's name, and each says what is missing.
  const first = lines.filter({ hasText: ADDABLE });
  const second = lines.filter({ hasText: ADDABLE_2 });
  await expect(first).toHaveCount(1);
  await expect(second).toHaveCount(1);
  for (const line of [first, second]) await expect(line).toContainText("安装镜像");
  // …and the question those reasons raise is answered in the same block: an image comes from a
  // packaged/tarball install, or from a source checkout's first hot push (7.248's first leftover —
  // the reasons replaced that sentence instead of standing beside it). The words are
  // `S.machines.imageSource`; the page is read here as a person reads it.
  await expect(strip).toContainText("镜像来自打包安装或 tarball 安装");
  await expect(strip).toContainText("源码检出在第一次热推之后才有");
});

test("a batch refused for other causes does not answer where images come from", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = { uses: [] };
  // This server's own machine is refused for being itself — an answer about images would be one
  // to a question this reader never asked, so the block carries the reason and nothing more.
  await stubFleet(page, state, () => "self");

  await page.goto("/machines");
  await page.getByRole("button", { name: "添加机器…" }).click();
  await page.getByRole("listbox").getByRole("option").filter({ hasText: ADDABLE }).click();
  await page.getByRole("button", { name: "启用这 1 台" }).click();
  await expect.poll(() => state.uses.length).toBe(1);

  const strip = page.locator('.ui-notice[data-tone="danger"]');
  // `S.machines.refusedSelf(alias)`: the reason names the host, and says why it is not an answer.
  await expect(strip).toContainText(ADDABLE);
  await expect(strip).toContainText("就是本服务端所在的机器");
  await expect(strip).not.toContainText("镜像来自打包安装");
});
