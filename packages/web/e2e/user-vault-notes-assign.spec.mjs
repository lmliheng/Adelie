/**
 * The account's own vault dialog (account menu › 用户密钥), after the 0.9.10 rework: a key can
 * carry a note that lives beside it (never in an Agent's context), and the ticked keys can be
 * copied into a Project + Agent from that same dialog.
 *
 * Neither half had a browser test — the server pins the note rules and the copy semantics in
 * `packages/server/test/user-vault.test.ts`, and `models-assign-user-key.spec.mjs` covers the
 * *model group* copy, which is a different route. What only the browser can show: the dialog
 * resends the whole table with the other rows kept by name alone (so values and notes survive an
 * unrelated edit), a refused copy keeps the assign card with its reason, and the copy lands in
 * the Agent's own vault — values, never notes.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const AGENT_FALLBACK = "default_agent";

/** Same mask rule as the server's `maskApiKey` (project-config-service.ts). */
const mask = (value) => `${value.slice(0, 4)}…${value.slice(-4)}`;

/** The refused copy: a 500 with its own words proves the reason came back into the card. */
const REFUSAL = { code: "vault_read_only", message: "vault is read-only" };

/** Provision the user and give the Project a model — without one the onboarding overlay covers every page. */
async function projectFor(page, user) {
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

/** The account's table as the server holds it (masked values, notes when present). */
const userEntries = async (page) =>
  (await (await page.request.get(`${BASE}/api/me/vault`)).json()).entries;

/** The Agent's own table, likewise. */
const agentEntries = async (page, projectId, agentId) =>
  (
    await (
      await page.request.get(`${BASE}/api/projects/${projectId}/agents/${agentId}/vault`)
    ).json()
  ).entries;

/** Open the account menu and the user-vault dialog it carries (the shell mounts the dialog itself). */
async function openUserVault(page, user) {
  // The username button shares its name with the Project switcher (the initial Project's display
  // name defaults to the username), so the last match is the bottom user menu. The draft page is
  // settled first — a re-render mid-way would close the menu.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  const accountButton = page.getByRole("button", { name: user }).last();
  await expect(accountButton).toBeVisible();
  await accountButton.click();
  await page.getByRole("menuitem", { name: "用户密钥" }).click();
  const table = page.getByRole("dialog", { name: "用户密钥" });
  await expect(table).toBeVisible();
  return table;
}

/** The notification region: a refusal must not be announced there (that is the old toast). */
const notifications = (page) => page.getByRole("region", { name: "通知" });

test("a note added with a key and edited later survives a whole-table save, and clearing it removes only the note", async ({
  page,
}) => {
  await projectFor(page, "r520notes");
  const KEEP_KEY = "PROBE_KEEP_KEY";
  const KEEP_VALUE = "keep-secret-123456";
  const KEEP_NOTE = "保留的备注";
  const NEW_KEY = "PROBE_NOTED_KEY";
  const NEW_VALUE = "new-secret-123456";
  const NEW_NOTE = "for translation";
  const EDITED_NOTE = "handoff notes";

  // One existing row with a value and a note: the add / note saves resend it by key name alone,
  // and both the masked value and the note have to come back unchanged.
  const seed = await page.request.put(`${BASE}/api/me/vault`, {
    data: { entries: [{ key: KEEP_KEY, value: KEEP_VALUE, note: KEEP_NOTE }] },
  });
  expect(seed.ok(), "seed the account vault").toBeTruthy();

  const table = await openUserVault(page, "r520notes");
  const keepRow = table.getByRole("row", { name: new RegExp(KEEP_KEY) });
  await expect(keepRow).toBeVisible();
  await expect(keepRow.getByText(KEEP_NOTE)).toBeVisible();

  // Add a key with a note: the text field trims it on the server, and the row shows it once the
  // whole-table save lands.
  await table.getByRole("button", { name: "添加", exact: true }).click();
  const addDialog = page.getByRole("dialog", { name: "添加全局密钥" });
  await expect(addDialog).toBeVisible();
  await addDialog.getByLabel("键名").fill(NEW_KEY);
  await addDialog.getByLabel("值").fill(NEW_VALUE);
  await addDialog.getByLabel("备注").fill(`  ${NEW_NOTE}  `);
  await addDialog.getByRole("button", { name: "添加", exact: true }).click();
  await expect(addDialog).toHaveCount(0);

  const row = table.getByRole("row", { name: new RegExp(NEW_KEY) });
  await expect(row).toBeVisible();
  await expect(row.getByText(mask(NEW_VALUE))).toBeVisible();
  await expect(row.getByText(NEW_NOTE)).toBeVisible();
  // The value never leaves the server in plaintext: only the mask is drawn.
  await expect(page.getByText(NEW_VALUE)).toHaveCount(0);

  let entries = await userEntries(page);
  expect(entries.find((e) => e.key === NEW_KEY)).toEqual({
    key: NEW_KEY,
    valueMasked: mask(NEW_VALUE),
    note: NEW_NOTE,
  });
  // The untouched row kept its own value and note through the replace.
  expect(entries.find((e) => e.key === KEEP_KEY)).toEqual({
    key: KEEP_KEY,
    valueMasked: mask(KEEP_VALUE),
    note: KEEP_NOTE,
  });

  // Edit the note: only the note changes; the value's mask is the one the row already had.
  await row.getByRole("button", { name: "备注", exact: true }).click();
  const noteDialog = page.getByRole("dialog", { name: `编辑备注 · ${NEW_KEY}` });
  await expect(noteDialog).toBeVisible();
  await noteDialog.getByLabel("备注").fill(EDITED_NOTE);
  await noteDialog.getByRole("button", { name: "保存", exact: true }).click();
  await expect(noteDialog).toHaveCount(0);
  await expect(row.getByText(EDITED_NOTE)).toBeVisible();
  entries = await userEntries(page);
  expect(entries.find((e) => e.key === NEW_KEY)).toEqual({
    key: NEW_KEY,
    valueMasked: mask(NEW_VALUE),
    note: EDITED_NOTE,
  });

  // Clearing the note keeps the key and its value, and drops the note field from the response.
  await row.getByRole("button", { name: "备注", exact: true }).click();
  const clearDialog = page.getByRole("dialog", { name: `编辑备注 · ${NEW_KEY}` });
  await expect(clearDialog).toBeVisible();
  await clearDialog.getByLabel("备注").fill("");
  await clearDialog.getByRole("button", { name: "保存", exact: true }).click();
  await expect(clearDialog).toHaveCount(0);
  entries = await userEntries(page);
  expect(entries.find((e) => e.key === NEW_KEY)).toEqual({
    key: NEW_KEY,
    valueMasked: mask(NEW_VALUE),
  });
  await expect(row.getByText(EDITED_NOTE)).toHaveCount(0);
});

test("a ticked account key is copied into the chosen Agent's vault, and a refused copy stays in the assign card", async ({
  page,
}) => {
  const projectId = await projectFor(page, "r520assign");
  const KEY_A = "PROBE_ASSIGN_A";
  const VALUE_A = "assign-alpha-11112222";
  const KEY_B = "PROBE_ASSIGN_B";
  const VALUE_B = "assign-bravo-33334444";
  const KEEP_KEY = "PROBE_AGENT_KEEP";
  const KEEP_VALUE = "agent-keep-55556666";

  const agents = (await (await page.request.get(`${BASE}/api/projects/${projectId}/agents`)).json())
    .agents;
  const agentId = agents.some((a) => a.agentId === AGENT_FALLBACK)
    ? AGENT_FALLBACK
    : agents[0].agentId;
  const agent = agents.find((a) => a.agentId === agentId);
  const agentLabel = agent?.name ? `${agent.name} (${agent.agentId})` : agentId;

  // Whole-table reset of both sides so a rerun over the same data root starts from this state.
  const vaultSeed = await page.request.put(`${BASE}/api/me/vault`, {
    data: {
      entries: [
        { key: KEY_A, value: VALUE_A, note: "alpha note" },
        { key: KEY_B, value: VALUE_B },
      ],
    },
  });
  expect(vaultSeed.ok(), "seed the account vault").toBeTruthy();
  const agentSeed = await page.request.put(
    `${BASE}/api/projects/${projectId}/agents/${agentId}/vault`,
    { data: { entries: [{ key: KEEP_KEY, value: KEEP_VALUE }] } },
  );
  expect(agentSeed.ok(), "seed the agent vault").toBeTruthy();

  // Take over the assign POST: recorded in `seen`; refused with the server's words while asked.
  const state = { seen: [], refuse: true };
  await page.route("**/api/projects/*/agents/*/vault/assign-user-vault", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    state.seen.push(route.request().postDataJSON());
    if (!state.refuse) return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: REFUSAL }),
    });
  });

  const table = await openUserVault(page, "r520assign");
  const rowA = table.getByRole("row", { name: new RegExp(KEY_A) });
  await expect(rowA).toBeVisible();
  await expect(rowA.getByText("alpha note")).toBeVisible();
  await expect(table.getByText("已选 0 条", { exact: true })).toBeVisible();
  // One tick: only that key is named in the copy.
  await rowA.getByRole("checkbox").check();
  await expect(table.getByText("已选 1 条", { exact: true })).toBeVisible();

  await table.getByRole("button", { name: "分配到智能体", exact: true }).click();
  const assignDialog = page.getByRole("dialog", { name: "分配用户密钥" });
  await expect(assignDialog).toBeVisible();
  await expect(assignDialog.getByText(KEY_A)).toBeVisible();
  await expect(assignDialog.getByText(KEY_B)).toHaveCount(0);

  // Both pickers: with one owned Project / one Agent the dialog pre-picks them; pick explicitly
  // only when a shared data root added more (the second trigger appears once the Agents load).
  const triggers = assignDialog.locator('button[aria-haspopup="listbox"]');
  const projectRow = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects.find(
    (p) => p.projectId === projectId,
  );
  // Same label rule as the dialog: the display name, else the id.
  const projectLabel = projectRow.name || projectRow.projectId;
  await expect(triggers.first()).toBeVisible();
  if (!(await triggers.nth(0).innerText()).includes(projectLabel)) {
    await triggers.nth(0).click();
    await page
      .getByRole("listbox")
      .getByRole("option", { name: projectLabel, exact: true })
      .click();
  }
  await expect(triggers).toHaveCount(2);
  if (!(await triggers.nth(1).innerText()).includes(agentId)) {
    await triggers.nth(1).click();
    await page.getByRole("listbox").getByRole("option", { name: agentLabel, exact: true }).click();
  }
  const confirm = assignDialog.getByRole("button", { name: "分配", exact: true });
  await expect(confirm).toBeEnabled();

  // First press is refused: the card stays with the server's words, nothing reaches the Agent,
  // and the notification region holds no toast.
  await confirm.click();
  await expect(assignDialog.getByText(REFUSAL.message)).toBeVisible();
  await expect(assignDialog).toBeVisible();
  await expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(state.seen).toEqual([{ keys: [KEY_A] }]);
  expect((await agentEntries(page, projectId, agentId)).map((e) => e.key)).toEqual([KEEP_KEY]);

  // The retry is the same button; this time the copy lands on the Agent as a value, never a note,
  // and leaves the Agent's own other entry — and the account's own table — untouched.
  state.refuse = false;
  await confirm.click();
  await expect(assignDialog).toHaveCount(0);
  await expect(
    notifications(page).getByText("已分配 1 条到智能体", { exact: false }),
  ).toBeVisible();
  expect(state.seen).toEqual([{ keys: [KEY_A] }, { keys: [KEY_A] }]);

  const agentTable = await agentEntries(page, projectId, agentId);
  expect(agentTable.map((e) => e.key).sort()).toEqual([KEEP_KEY, KEY_A].sort());
  const copied = agentTable.find((e) => e.key === KEY_A);
  expect(copied).toEqual({ key: KEY_A, valueMasked: mask(VALUE_A) });
  expect(copied).not.toHaveProperty("note");
  expect(agentTable.find((e) => e.key === KEEP_KEY)).toEqual({
    key: KEEP_KEY,
    valueMasked: mask(KEEP_VALUE),
  });

  const userTable = await userEntries(page);
  expect(userTable.map((e) => e.key).sort()).toEqual([KEY_A, KEY_B].sort());
  expect(userTable.find((e) => e.key === KEY_A)).toEqual({
    key: KEY_A,
    valueMasked: mask(VALUE_A),
    note: "alpha note",
  });
});
