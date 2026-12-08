/**
 * The Plugins page, used the way an admin uses it: the sandbox group's own settings — read from
 * the server, revealed behind its switch and its Advanced fold, edited, saved and read again.
 *
 * Every other spec that touches this page covers a refusal (a read that failed, a save the server
 * turned down, a refused backend install), and each of them stubs the configuration at
 * `page.route`. Nothing watched the page's happy path against the real server: that the card
 * opens on the values the server holds rather than the ones compiled into the schema, that a
 * field behind the switch and the Advanced fold is drawn from them, that a save carries only the
 * fields it changed, that the saved answer becomes the card's new baseline, and that reopening
 * the dialog shows what the server now stores.
 *
 * The group under test is the one the platform itself declares (`sandbox`) — a fresh data root
 * has no module plugin installed, and the page draws every group through the same card. The
 * fields exercised are the switch, a boolean and a list behind the Advanced fold, and one table
 * cell (a preset's name) plus its Default marker.
 *
 * The configuration is server-global and the whole suite shares one data root: every case stores
 * the values it needs over the API before it starts, and a `finally` puts the declared defaults
 * back — a server left sandboxed with no backend would refuse every command of every later spec.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/**
 * Sign in as the seeded administrator and give the Project a model (the onboarding overlay covers
 * the page without one). The row is ADDED to the table rather than swapping the table for it: the
 * suite shares one data root, and other specs' rows have to survive this one (7.196).
 */
async function ready(page) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const held = await (await page.request.get(`${BASE}/api/projects/${projectId}/models`)).json();
  const rows = new Map(
    held.models.map((m) => [
      `${m.provider}/${m.modelId}`,
      { provider: m.provider, modelId: m.modelId },
    ]),
  );
  rows.set("custom/claude-4-8", {
    provider: "custom",
    modelId: "claude-4-8",
    apiKey: "sk-mock",
    baseUrl: MOCK,
    contextWindow: 200000,
  });
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: "claude-4-8" },
      models: [...rows.values()],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
}

/**
 * The sandbox group's settings as the server holds them, written the way another page would —
 * never through the page under test. `null` clears a field, so it falls back to its declared
 * default (the server's `applyUpdate`).
 */
async function putConfig(page, values) {
  const res = await page.request.put(`${BASE}/api/admin/plugin-config`, {
    data: { name: "sandbox", values },
  });
  expect(res.ok(), `store sandbox config ${JSON.stringify(values)}`).toBeTruthy();
}

/** The sandbox entry as the server answers it now. */
async function configOf(page) {
  const body = await (await page.request.get(`${BASE}/api/admin/plugin-config`)).json();
  return body.plugins.find((p) => p.name === "sandbox");
}

/** The declared defaults, put back after every case — whatever the case did to them. */
const DEFAULTS = {
  enabled: false,
  writableTemp: null,
  maskPaths: null,
  defaultPreset: "workspace-write",
  presets: null,
};

/** The settings dialog, opened the way a person opens it: the user menu, then a page. */
async function openSettings(page, section) {
  // The user menu shares its name with the Project switcher, so take the last match (as chat.spec).
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: section, exact: true }).click();
  return settings;
}

/** The sandbox card: the one group a fresh data root really declares. */
function sandboxCard(settings) {
  return settings.locator('[data-plugin-config="sandbox"]');
}

/** The card at its top: the switch, and the preset table's rows. */
async function opened(page) {
  await page.goto("/");
  const settings = await openSettings(page, "插件");
  const card = sandboxCard(settings);
  await expect(card).toBeVisible();
  return { settings, card };
}

/** The boolean and the list that sit behind the Advanced fold, which starts collapsed. */
async function openAdvanced(card) {
  await card.getByRole("button", { name: "高级选项" }).click();
}

/**
 * A preset table row, found through its name cell — the cell is a one-line textarea labelled
 * "<row> · 名称", so the row is the nearest ancestor of it (`filter({ has })` does not re-root a
 * locator that is itself anchored to the card).
 */
function presetRow(card, name) {
  return card
    .getByRole("textbox", { name: `${name} · 名称`, exact: true })
    .locator("xpath=ancestor::tr[1]");
}

/**
 * Every `PUT /api/admin/plugin-config` the PAGE sends, body included. Listening on the page
 * rather than stubbing the route keeps the real server writing; it also tells a write that
 * carries more fields than the one that changed from the single-field PUT this page is.
 */
function recordWrites(page) {
  const writes = [];
  page.on("request", (req) => {
    if (req.method() !== "PUT") return;
    if (new URL(req.url()).pathname !== "/api/admin/plugin-config") return;
    writes.push(req.postDataJSON());
  });
  return writes;
}

/** The toast stack by its own hook: the dialog marks the rest of the page aria-hidden. */
function toasts(page) {
  return page.locator('section[aria-label="通知"]');
}

test("the card opens on the values the server holds, not on the declared defaults", async ({
  page,
}) => {
  await ready(page);
  const writes = recordWrites(page);
  await putConfig(page, {
    enabled: true,
    writableTemp: false,
    maskPaths: ["/etc/secrets", "/home/*/.ssh"],
    defaultPreset: "read-only",
  });
  try {
    const { settings, card } = await opened(page);
    // The switch is drawn on the stored value, and only once that value arrived.
    const knob = card.getByRole("switch", { name: "启用", exact: true });
    await expect(knob).toBeEnabled();
    await expect(knob).toBeChecked();

    await openAdvanced(card);
    // Both differ from the schema's own defaults (true, empty) — so they can only have come
    // from the server's answer.
    await expect(card.getByRole("switch", { name: "临时目录可写", exact: true })).not.toBeChecked();
    await expect(card.getByLabel("屏蔽路径", { exact: true })).toHaveValue(
      "/etc/secrets\n/home/*/.ssh",
    );

    // The stored default preset marks its row, not the declared default's row.
    await expect(presetRow(card, "只读").getByText("（默认）")).toBeVisible();
    await expect(presetRow(card, "仅工作区可写").getByText("（默认）")).toHaveCount(0);
    // Reading is not saving: nothing left the page.
    expect(writes).toEqual([]);
    expect(settings).toBeTruthy();
  } finally {
    await putConfig(page, DEFAULTS);
  }
});

test("a save carries only what changed, and reopening shows the stored answer", async ({
  page,
}) => {
  await ready(page);
  const writes = recordWrites(page);
  await putConfig(page, { enabled: true, writableTemp: null, maskPaths: null });
  try {
    const { settings, card } = await opened(page);
    await openAdvanced(card);
    const paths = card.getByLabel("屏蔽路径", { exact: true });
    await expect(paths).toHaveValue("");
    await paths.fill("/tmp/r289-a\n/tmp/r289-b");
    await card.getByRole("button", { name: "保存", exact: true }).click();

    // One request, one field: the switch and the boolean are untouched and are not resent.
    await expect.poll(() => writes.length).toBe(1);
    expect(writes).toEqual([
      { name: "sandbox", values: { maskPaths: ["/tmp/r289-a", "/tmp/r289-b"] } },
    ]);
    await expect(toasts(page)).toContainText("已保存");
    // The server holds exactly those lines.
    await expect
      .poll(async () => (await configOf(page)).values.maskPaths)
      .toEqual(["/tmp/r289-a", "/tmp/r289-b"]);

    // The save's answer is the card's new baseline: a second Save on the same card has nothing
    // to send.
    await card.getByRole("button", { name: "保存", exact: true }).click();
    await expect(toasts(page)).toContainText("当前没有需要保存的修改");
    expect(writes).toHaveLength(1);

    // Reopening is a fresh read: the saved answer is what the card opens on.
    await settings.getByRole("button", { name: "关闭" }).click();
    await expect(settings).toBeHidden();
    const again = await openSettings(page, "插件");
    const cardAgain = sandboxCard(again);
    await openAdvanced(cardAgain);
    await expect(cardAgain.getByLabel("屏蔽路径", { exact: true })).toHaveValue(
      "/tmp/r289-a\n/tmp/r289-b",
    );
    expect(writes).toHaveLength(1);
  } finally {
    await putConfig(page, DEFAULTS);
  }
});

test("a renamed preset saves the table it belongs to, and the Default marker stays put", async ({
  page,
}) => {
  await ready(page);
  const writes = recordWrites(page);
  await putConfig(page, { enabled: true, presets: null, defaultPreset: "workspace-write" });
  try {
    const { settings, card } = await opened(page);
    await expect(presetRow(card, "仅工作区可写").getByText("（默认）")).toBeVisible();

    // A table field is sent whole: the row's name is only one of its cells.
    await card.getByRole("textbox", { name: "只读 · 名称", exact: true }).fill("只读（探针）");
    await card.getByRole("button", { name: "保存", exact: true }).click();
    await expect.poll(() => writes.length).toBe(1);
    expect(writes[0].name).toBe("sandbox");
    expect(Object.keys(writes[0].values)).toEqual(["presets"]);
    // The renamed cell is what the server now holds; the server keeps only cells that differ
    // from the declared row, so the untouched rows are not pinned into the document.
    await expect
      .poll(async () => (await configOf(page)).values.presets?.["read-only"]?.name)
      .toBe("只读（探针）");
    const stored = (await configOf(page)).values.presets;
    expect(stored["workspace-write"]).toBeUndefined();

    // Reopening shows the renamed row, and the chosen row's marker never moved.
    await settings.getByRole("button", { name: "关闭" }).click();
    await expect(settings).toBeHidden();
    const again = await openSettings(page, "插件");
    const cardAgain = sandboxCard(again);
    await expect(
      cardAgain.getByRole("textbox", { name: "只读（探针） · 名称", exact: true }),
    ).toHaveValue("只读（探针）");
    await expect(presetRow(cardAgain, "仅工作区可写").getByText("（默认）")).toBeVisible();
    expect(writes).toHaveLength(1);
  } finally {
    await putConfig(page, DEFAULTS);
  }
});
