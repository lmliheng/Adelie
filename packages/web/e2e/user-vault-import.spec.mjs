/**
 * The account vault dialog's JSON import (account menu › 用户密钥 › 导入 JSON) in a real browser.
 *
 * The server pins the merge and validation rules in `packages/server/test/user-vault.test.ts`;
 * what only the browser can show is how the dialog carries them: an empty submit never leaves
 * the form, a malformed paste or a bad entry keeps the import dialog open with the server's
 * words beside the textarea (not a toast that expires before the user fixes it), a rejected
 * import writes nothing, and a paste that lands merges — overwriting same-named values while
 * keeping notes and the other rows, and closing the dialog only once the write returned.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** Same mask rule as the server's `maskApiKey` (project-config-service.ts). */
const mask = (value) => `${value.slice(0, 4)}…${value.slice(-4)}`;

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

test("an empty or malformed paste keeps the import dialog with its reason, and a bad entry writes nothing", async ({
  page,
}) => {
  await projectFor(page, "r521bad");
  const KEEP_KEY = "PROBE_IMPORT_KEEP";
  const KEEP_VALUE = "keep-import-123456";
  const KEEP_NOTE = "保留的备注";

  const seed = await page.request.put(`${BASE}/api/me/vault`, {
    data: { entries: [{ key: KEEP_KEY, value: KEEP_VALUE, note: KEEP_NOTE }] },
  });
  expect(seed.ok(), "seed the account vault").toBeTruthy();

  // Every import POST, so the empty submit can prove it sent none.
  const state = { seen: [] };
  await page.route("**/api/me/vault/import", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    state.seen.push(route.request().postDataJSON());
    return route.fallback();
  });

  const table = await openUserVault(page, "r521bad");
  await expect(table.getByRole("row", { name: new RegExp(KEEP_KEY) })).toBeVisible();

  await table.getByRole("button", { name: "导入 JSON", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "导入 JSON" });
  await expect(dialog).toBeVisible();
  const field = dialog.getByLabel("JSON 对象");
  const submit = dialog.getByRole("button", { name: "导入", exact: true });

  // An empty paste is refused before any request.
  await submit.click();
  await expect(dialog.getByText("此项必填")).toBeVisible();
  expect(state.seen).toEqual([]);

  // Not JSON: the parser's reason stays in the dialog, beside the text to fix.
  await field.fill("not json at all");
  await submit.click();
  await expect(dialog.getByText(/json is not valid JSON/)).toBeVisible();
  await expect(dialog).toBeVisible();
  expect(state.seen).toHaveLength(1);
  expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect((await userEntries(page)).map((e) => e.key)).toEqual([KEEP_KEY]);

  // One bad entry fails the whole import and names itself; the good entry beside it lands nowhere.
  await field.fill('{"GOOD": "v-1", "1BAD": "v"}');
  await submit.click();
  await expect(dialog.getByText(/Invalid vault key name: "1BAD"/)).toBeVisible();
  await expect(dialog).toBeVisible();
  expect(state.seen).toHaveLength(2);
  expect(notifications(page).getByRole("button")).toHaveCount(0);
  expect(await userEntries(page)).toEqual([
    { key: KEEP_KEY, valueMasked: mask(KEEP_VALUE), note: KEEP_NOTE },
  ]);

  // Closing decides nothing and opening again starts clean: no leftover text or reason.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await table.getByRole("button", { name: "导入 JSON", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "导入 JSON" });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByLabel("JSON 对象")).toHaveValue("");
  await expect(reopened.getByText("此项必填")).toHaveCount(0);
  await expect(reopened.getByText(/Invalid vault key name/)).toHaveCount(0);
});

test("a pasted object merges: same-named values are overwritten, notes and other rows kept, new keys added", async ({
  page,
}) => {
  await projectFor(page, "r521merge");
  const KEEP_A = "PROBE_IMPORT_A";
  const NEW_A = "import-alpha-99998888";
  const KEEP_B = "PROBE_IMPORT_B";
  const VALUE_B = "import-bravo-77776666";
  const NEW_KEY = "PROBE_IMPORT_NEW";
  const NEW_VALUE = "import-charlie-55554444";

  const seed = await page.request.put(`${BASE}/api/me/vault`, {
    data: {
      entries: [
        { key: KEEP_A, value: "import-alpha-old-0000", note: "used by translation" },
        { key: KEEP_B, value: VALUE_B },
      ],
    },
  });
  expect(seed.ok(), "seed the account vault").toBeTruthy();

  const table = await openUserVault(page, "r521merge");
  await table.getByRole("button", { name: "导入 JSON", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "导入 JSON" });
  await expect(dialog).toBeVisible();

  // A pasted multi-line object: one same-named key (value replaced, note kept), one new key.
  await dialog
    .getByLabel("JSON 对象")
    .fill(`{\n  "${KEEP_A}": "${NEW_A}",\n  "${NEW_KEY}": "${NEW_VALUE}"\n}`);
  await dialog.getByRole("button", { name: "导入", exact: true }).click();

  // The dialog closes only once the write landed, and the save is announced once.
  await expect(dialog).toHaveCount(0);
  await expect(notifications(page).getByText("已保存")).toBeVisible();

  const rowA = table.getByRole("row", { name: new RegExp(KEEP_A) });
  const rowB = table.getByRole("row", { name: new RegExp(KEEP_B) });
  const rowNew = table.getByRole("row", { name: new RegExp(NEW_KEY) });
  await expect(rowA.getByText(mask(NEW_A))).toBeVisible();
  await expect(rowA.getByText("used by translation")).toBeVisible();
  await expect(rowB.getByText(mask(VALUE_B))).toBeVisible();
  await expect(rowNew.getByText(mask(NEW_VALUE))).toBeVisible();
  await expect(rowNew.getByText("used by translation")).toHaveCount(0);
  // Only masks reach the browser: none of the pasted plaintext is left on the page.
  await expect(page.getByText(NEW_A)).toHaveCount(0);
  await expect(page.getByText(NEW_VALUE)).toHaveCount(0);

  expect(await userEntries(page)).toEqual([
    { key: KEEP_A, valueMasked: mask(NEW_A), note: "used by translation" },
    { key: KEEP_B, valueMasked: mask(VALUE_B) },
    { key: NEW_KEY, valueMasked: mask(NEW_VALUE) },
  ]);
});
