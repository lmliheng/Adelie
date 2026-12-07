/**
 * The Storage ledger, end to end: the report, the reviewed cleanup and the trash that can undo it.
 *
 * This page is the one place where the app moves something on disk, and the one place where it
 * deletes anything at all ("彻底删除" in the trash). Its rules are covered by node-only unit tests
 * (storage-review / storage-labels / storage-failure and the two refusal modules), and its three
 * failure paths have browser specs of their own (storage-page-failure, storage-settings-refusal,
 * storage-trash-refusal). What none of them watch is the page being *used* with a real disk: this
 * package's vitest has no DOM, so a report that opened on the compiled defaults instead of the
 * server's walk, a candidate table that dropped a row whose mtime it could not read, a mode switch
 * that offered the scan while off, a bill whose box moved a row the version may not touch, or an
 * approval that moved the wrong path (or re-read its fingerprint from somewhere else) would all
 * have stayed green.
 *
 * The fixtures are real: a temporary Workspace under an Agent's `workspaces/` and an orphaned
 * draft directory under its `scratchpad/`, both created on the data root the server is walking.
 * The cleanup therefore runs its whole chain against the real filesystem — the rename into
 * `.trash`, the manifest, the restore that puts the tree back — and the assertions look at the
 * disk as well as the page. Nothing about the walk, the bill or the trash is stubbed; only the
 * session and the Project model are set up through the API, as every spec here does.
 *
 * The mode is server-global and one run shares one data root, so every test leaves it where an
 * untouched install has it (off, no pins) even when it fails halfway — and takes its own fixture
 * out of the trash too, so a rerun on the same root starts from the state an untouched install
 * has.
 */
import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/** A fresh suffix per fixture, so a rerun on the same data root never inherits a half-written one. */
let seq = 0;
function unique(prefix) {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

/** Sign in as the seeded administrator and give its Project a model — the onboarding overlay
 *  covers the shell without one. */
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
}

/** The cleanup mode is a server-global switch; every test sets it rather than inheriting it, and
 *  clears the pins because a pinned path never appears on a later bill. */
async function setMode(page, enabled) {
  const res = await page.request.put(`${BASE}/api/admin/storage/settings`, {
    data: { enabled, pins: [] },
  });
  expect(res.ok(), "put storage settings").toBeTruthy();
}

/** The real root the server walks — read from the server rather than assumed, so the fixture
 *  lands exactly where the scan looks. */
async function storageRoot(page) {
  const report = (await (await page.request.get(`${BASE}/api/admin/storage`)).json()).report;
  return report.root;
}

/** The one Agent directory the server has made under the Project, taken from the disk because
 *  that is what the walk sees (the API id and the directory name need not be the same thing). */
async function agentDir(root, projectId) {
  const agents = await fs.readdir(path.join(root, projectId, "agents"));
  expect(agents.length, "an Agent directory").toBeGreaterThan(0);
  return agents[0];
}

/** A temporary Workspace as a tool would leave one: untitled (`tmp-…`), under an Agent, with
 *  whatever files `files` names. The default policy lists it as `empty` / `unreferenced`. */
async function makeTempWorkspace(page, files) {
  const root = await storageRoot(page);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const agent = await agentDir(root, projectId);
  const rel = `${projectId}/agents/${agent}/workspaces/${unique("tmp-e2e-ledger")}`;
  const abs = path.join(root, ...rel.split("/"));
  await fs.mkdir(abs, { recursive: true });
  for (const [name, body] of Object.entries(files)) {
    await fs.writeFile(path.join(abs, name), body);
  }
  return { root, rel, abs };
}

/** A draft directory no Session owns — the `orphan` rule, the one candidate class this version
 *  reports but may not move. */
async function makeOrphanDraft(page) {
  const root = await storageRoot(page);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const agent = await agentDir(root, projectId);
  const rel = `${projectId}/agents/${agent}/scratchpad/${unique("orphan-e2e")}`;
  const abs = path.join(root, ...rel.split("/"));
  await fs.mkdir(abs, { recursive: true });
  await fs.writeFile(path.join(abs, "note.txt"), "x");
  return { root, rel, abs };
}

/** Remove a fixture tree: files first, then directories, from the leaves up. Only ever called on
 *  a tree this spec made. */
async function removeTree(abs) {
  let entries;
  try {
    entries = await fs.readdir(abs, { withFileTypes: true });
  } catch {
    return; // already gone (moved into the trash, or removed by an earlier call)
  }
  for (const entry of entries) {
    const child = path.join(abs, entry.name);
    if (entry.isDirectory()) await removeTree(child);
    else await fs.unlink(child);
  }
  await fs.rmdir(abs);
}

/** Delete the bills an earlier run left under this data root.
 *
 *  A bill nothing has applied yet is "usable", and the page adopts the newest such bill when it
 *  mounts or re-reads — so a leftover would be drawn as the current bill and put a spent bill back
 *  on screen after this test's own approval. That makes "the result survives the bill it was read
 *  on" depend on what an earlier run happened to leave behind; with the directory empty the
 *  approval is the only bill and its spending is visible. The directory is the run's own data
 *  root (run.sh makes it with mktemp), never a person's install. */
async function clearPlans(root) {
  const dir = path.join(root, "storage", "plans");
  let names;
  try {
    names = await fs.readdir(dir);
  } catch {
    return; // no scan has ever run here
  }
  for (const name of names) {
    if (name.endsWith(".json")) await fs.unlink(path.join(dir, name));
  }
}

/** Whether a path exists on disk — the question the page cannot answer about itself. */
async function exists(abs) {
  try {
    await fs.stat(abs);
    return true;
  } catch {
    return false;
  }
}

/** The Settings dialog, opened the way a person opens it: the user menu, then the page. */
async function openStorage(page) {
  await page.goto(`${BASE}/chat`);
  // The account button shares its name with the Project switcher, so take the last match.
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "存储台账", exact: true }).click();
  return settings;
}

/** The report has landed: its first row is the root, which comes from the server. */
async function expectReport(settings, root) {
  await expect(settings.getByText(root, { exact: true })).toBeVisible();
}

/** One table row that names `text` — the candidate table's row for a path, or a bill's row. */
const rowWith = (settings, text) => settings.getByRole("row").filter({ hasText: text });

/** The bill's row for `text`: a bill row carries the selection box, and the candidate table's
 *  row for the same path does not — the same path is on both while a bill is open. */
const billRowWith = (settings, text) =>
  settings
    .getByRole("row")
    .filter({ hasText: text })
    .filter({ has: settings.page().locator('input[type="checkbox"]') });

/** Take one fixture out of the run when a test ends early: if its tree is still in the trash,
 *  put it back and remove it from disk, then purge whatever entry still names it. The cleanup mode
 *  is on for the caller while this runs (both writes are gated by it). */
async function dropFixture(page, abs, rel) {
  const trash = () => page.request.get(`${BASE}/api/admin/storage/trash`);
  const find = async () =>
    (await (await trash()).json()).entries.find((e) => e.items.some((i) => i.path === rel));
  let entry = await find();
  if (entry && !(await exists(abs))) {
    const res = await page.request.post(`${BASE}/api/admin/storage/trash/restore`, {
      data: { id: entry.id },
    });
    expect(res.ok(), "restore fixture for cleanup").toBeTruthy();
  }
  await removeTree(abs);
  entry = await find();
  if (entry) {
    const res = await page.request.post(`${BASE}/api/admin/storage/trash/purge`, {
      data: { id: entry.id },
    });
    expect(res.ok(), "purge fixture for cleanup").toBeTruthy();
  }
}

test("with the mode off the page is a report: the root, every class, the rules each candidate matched — and no way to act", async ({
  page,
}) => {
  await ready(page);
  await setMode(page, false);
  // An empty tree, so the candidate carries both rules a temporary Workspace can match here.
  const tmp = await makeTempWorkspace(page, {});
  const orphan = await makeOrphanDraft(page);
  try {
    const settings = await openStorage(page);
    await expectReport(settings, tmp.root);

    // The promise first, then where each byte went: the total is the root's own size, and the
    // classes are disjoint, so an unreadable walk cannot quietly round them off.
    await expect(settings.getByText(/默认是一个字节都不动/)).toBeVisible();
    // The class table is the page's first table; a class name also appears in the candidate
    // table's own class column, which is why this starts from the table rather than the dialog.
    const classTable = settings.getByRole("table").first();
    const classRow = classTable.getByRole("row").filter({ hasText: "临时工作区" });
    await expect(classRow).toHaveCount(1);
    const candidateCount = Number((await classRow.getByRole("cell").nth(4).textContent()) ?? "0");
    expect(candidateCount, "temporary Workspaces reported as candidates").toBeGreaterThan(0);
    await expect(classTable.getByRole("row").filter({ hasText: "会话草稿" })).toHaveCount(1);

    // The candidates themselves, with the rules that put them there and the reference the scan
    // saw — never re-trusted at approval time, which is why the column says "扫描时".
    const tmpRow = rowWith(settings, tmp.rel);
    await expect(tmpRow).toHaveCount(1);
    await expect(tmpRow).toContainText("空目录 · 无引用");
    await expect(tmpRow).toContainText("否");
    const orphanRow = rowWith(settings, orphan.rel);
    await expect(orphanRow).toHaveCount(1);
    await expect(orphanRow).toContainText("会话已删除");

    // The mode's own sentence names what the other position cannot do, and every write control
    // says why it is inert: the scan button is disabled rather than offered and refused.
    await expect(settings.getByText(/已关闭：本页只测量并列出磁盘上的内容/)).toBeVisible();
    await expect(settings.getByRole("button", { name: "重新扫描" })).toBeDisabled();
    // A disabled control says why — through the app's tooltip attribute, not a native title.
    await expect(settings.getByRole("button", { name: "重新扫描" })).toHaveAttribute(
      "data-tooltip",
      "需要先开启清理模式",
    );
    await expect(settings.getByRole("button", { name: "重新测量" })).toBeEnabled();
    // No bill exists at all while the mode is off — not an empty one, no block.
    await expect(settings.getByText("账单", { exact: true })).toHaveCount(0);
    await expect(settings.getByText("还没有可审阅的账单。")).toHaveCount(0);
    // The trash is still drawn (its listing is a read), with nothing to act on — the deletion
    // warning above its buttons is the part of that block that exists in both modes.
    await expect(
      settings.getByText("「彻底删除」是本页唯一的删除操作：回收站里的内容会就此消失，无法恢复。"),
    ).toBeVisible();
  } finally {
    await setMode(page, false);
    await removeTree(tmp.abs);
    await removeTree(orphan.abs);
  }
});

test("a scan writes a bill, the ticked row moves into the trash, and the trash puts the tree back", async ({
  page,
}) => {
  await ready(page);
  await setMode(page, true);
  const tmp = await makeTempWorkspace(page, { "one.txt": "first", "two.txt": "second" });
  await clearPlans(tmp.root);
  try {
    const settings = await openStorage(page);
    await expectReport(settings, tmp.root);

    await settings.getByRole("button", { name: "重新扫描" }).click();
    await expect(settings.getByText("账单编号", { exact: true })).toBeVisible();
    const billRow = billRowWith(settings, tmp.rel);
    await expect(billRow).toHaveCount(1);
    await expect(billRow).toContainText("无引用");
    await expect(billRow).toContainText("可以移动");
    // The bill moves nothing by itself: the default is no ticks and the button says it.
    await expect(settings.getByText("尚未勾选任何条目——默认是一个字节都不动。")).toBeVisible();
    await expect(settings.getByRole("button", { name: "执行清理" })).toBeDisabled();

    // Tick exactly the row this test made: a class-wide "全选本类" would also take whatever
    // earlier specs left under this shared data root, and the totals asserted below would drift.
    await billRow.getByRole("checkbox").check();
    await expect(settings.getByText(/已勾选 1 个条目，合计/)).toBeVisible();
    await settings.getByRole("button", { name: "执行清理" }).click();

    // The approval moved the one row and says where it went; the bill it was read on is spent and
    // drops away. (A usable bill left by an earlier run may take its place — the page adopts the
    // newest approvable one — so what must be gone is this row, not the whole block.)
    // The spent bill drops away and the page says there is nothing left to review — and the
    // account of the run is still on screen after that, because it is about the run, not the bill.
    await expect(settings.getByText("还没有可审阅的账单。")).toBeVisible();
    await expect(settings.getByText(/已移动 1 个条目/)).toBeVisible();
    await expect(billRowWith(settings, tmp.rel)).toHaveCount(0);
    expect(await exists(tmp.abs), "the tree left its place").toBe(false);

    // What the server did with it, asked of the server: one entry carrying the path.
    const trash = (await (await page.request.get(`${BASE}/api/admin/storage/trash`)).json())
      .entries;
    const entry = trash.find((e) => e.items.some((i) => i.path === tmp.rel));
    expect(entry, "the trash entry for the moved tree").toBeTruthy();
    expect(
      await exists(path.join(tmp.root, ".trash", entry.id, "items", ...tmp.rel.split("/"))),
      "the tree is inside the trash",
    ).toBe(true);
    const trashRow = rowWith(settings, entry.id);
    await expect(trashRow).toHaveCount(1);
    await expect(trashRow).toContainText("保留中");

    // Restore is the other half of "this is not a deletion": the same call that moved it puts it
    // back, and the page re-reads both halves (the ledger and the trash) after it does.
    await trashRow.getByRole("button", { name: "恢复", exact: true }).click();
    await expect(settings.getByText("已恢复 1 个条目，跳过 0 个")).toBeVisible();
    expect(await exists(tmp.abs), "the tree is back where it was").toBe(true);
    await expect(settings.getByText("回收站是空的。")).toBeVisible();
    await expect(rowWith(settings, tmp.rel)).toHaveCount(1);
  } finally {
    await dropFixture(page, tmp.abs, tmp.rel);
    await setMode(page, false);
  }
});

test("a pin keeps its path off the next bill, and unpinning lets a later scan offer it again", async ({
  page,
}) => {
  await ready(page);
  await setMode(page, true);
  const tmp = await makeTempWorkspace(page, { "keep.txt": "keep" });
  try {
    const settings = await openStorage(page);
    await expectReport(settings, tmp.root);
    await settings.getByRole("button", { name: "重新扫描" }).click();
    const billRow = () => billRowWith(settings, tmp.rel);
    await expect(billRow()).toHaveCount(1);
    const box = billRow().getByRole("checkbox");
    await expect(box).toBeEnabled();

    // Pinning is the page's only "keep this": the row stays on the bill it was read on, but the
    // box is inert — an approval would refuse the whole batch for one pinned path.
    await billRow().getByRole("button", { name: "固定", exact: true }).click();
    await expect(billRow().getByRole("button", { name: "取消固定", exact: true })).toBeVisible();
    await expect(box).toBeDisabled();
    await expect(billRow().getByRole("button", { name: "固定", exact: true })).toHaveCount(0);

    // Unpinning on the same bill puts the row back under the reviewer's control.
    await billRow().getByRole("button", { name: "取消固定", exact: true }).click();
    await expect(billRow().getByRole("button", { name: "固定", exact: true })).toBeVisible();
    await expect(box).toBeEnabled();

    // Pinned again, then a fresh scan: the path is not on the bill at all, and the bill says which
    // kept paths it left out rather than dropping them silently. The path is also drawn in the
    // "已固定" list, so take the first of the two.
    await billRow().getByRole("button", { name: "固定", exact: true }).click();
    await expect(billRow().getByRole("button", { name: "取消固定", exact: true })).toBeVisible();
    await settings.getByRole("button", { name: "重新扫描" }).click();
    await expect(settings.getByText(/这份账单排除了 1 条已固定路径/)).toBeVisible();
    await expect(billRow()).toHaveCount(0);
    await expect(settings.getByText(tmp.rel, { exact: true }).first()).toBeVisible();

    // Unpinned (through the API, because a bill no longer carries the row whose button would do
    // it), the next scan offers it again — a pin is a decision, not a deletion.
    const cleared = await page.request.put(`${BASE}/api/admin/storage/settings`, {
      data: { pins: [] },
    });
    expect(cleared.ok(), "clear pins").toBeTruthy();
    const reopened = await openStorage(page); // reload: the page reads pins and bills when it mounts
    await reopened.getByRole("button", { name: "重新扫描" }).click();
    await expect(billRowWith(reopened, tmp.rel)).toHaveCount(1);
    await expect(billRowWith(reopened, tmp.rel).getByRole("checkbox")).toBeEnabled();
  } finally {
    await dropFixture(page, tmp.abs, tmp.rel);
    await setMode(page, false);
  }
});
