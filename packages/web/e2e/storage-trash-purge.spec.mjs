/**
 * The storage ledger's trash, the one deletion in the app, end to end.
 *
 * "彻底删除" is the only action in this product that removes something for good, and it has two
 * faces: one entry a person names, and a batch that takes everything past the retention. Both are
 * covered by node-only unit tests against the service, and refused writes have a browser spec of
 * their own (storage-trash-refusal), but nothing has watched either deletion actually happen: a
 * button that deleted nothing, a named purge that took the whole trash, a batch that also took the
 * entries still inside the retention, a page that kept drawing an entry whose tree is gone, or a
 * report left quoting the size of what was just removed would all have stayed green.
 *
 * Everything here is real — the fixtures are trees on the data root the server walks, the moves
 * into `.trash` go through the page's own bill, and the purges run the server's own route — and
 * the assertions look at the disk and at the server's listing, not only at the page. The one
 * exception is age: the trash's minimum retention is one day, so an entry cannot grow old inside a
 * test. The server reads an entry's age from its manifest (`createdAtMs`), so the test writes an
 * older stamp into its own entry's manifest — the same clock a real fortnight would move.
 *
 * The mode is server-global and one run shares one data root, so every test leaves it off and
 * takes its own fixtures off the disk, even when it fails halfway.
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
 *  whatever files `files` names. The default policy lists it as `empty` / `unreferenced`, which
 *  is the one class this version may move. */
async function makeTempWorkspace(page, files) {
  const root = await storageRoot(page);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const agent = await agentDir(root, projectId);
  const rel = `${projectId}/agents/${agent}/workspaces/${unique("tmp-e2e-purge")}`;
  const abs = path.join(root, ...rel.split("/"));
  await fs.mkdir(abs, { recursive: true });
  for (const [name, body] of Object.entries(files)) {
    await fs.writeFile(path.join(abs, name), body);
  }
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
 *  mounts — so a leftover would be drawn as the current bill and the scan this test presses would
 *  have to spend it first. The directory is the run's own data root (run.sh makes it with mktemp),
 *  never a person's install. */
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

/** A trash row by its id, matched whole.
 *
 *  Two entries can be created inside the same second, and the server then suffixes the second id
 *  (`20261207-230306-2`) — a substring match would put the retained row inside the expired one's
 *  locator and make "the expired entry is the only one there" unprovable. The id is its own cell,
 *  so exact text plus its row is the unambiguous read. */
const trashRowWith = (settings, id) =>
  settings.getByText(id, { exact: true }).locator("xpath=ancestor::tr");

/** The bill's row for `text`: a bill row carries the selection box, and the candidate table's
 *  row for the same path does not — the same path is on both while a bill is open. */
const billRowWith = (settings, text) =>
  settings
    .getByRole("row")
    .filter({ hasText: text })
    .filter({ has: settings.page().locator('input[type="checkbox"]') });

/** The server's own trash listing — what the page is supposed to be drawing. */
async function trashEntries(page) {
  return (await (await page.request.get(`${BASE}/api/admin/storage/trash`)).json()).entries;
}

/** The entry that holds `rel`, as the server lists it. */
async function entryFor(page, rel) {
  return (await trashEntries(page)).find((e) => e.items.some((i) => i.path === rel));
}

/** Scan, tick exactly this path's row and approve it — the walk a person makes to get one tree
 *  into the trash. Returns the entry the server created for it. */
async function moveToTrash(settings, rel) {
  await settings.getByRole("button", { name: "重新扫描" }).click();
  const billRow = billRowWith(settings, rel);
  await expect(billRow).toHaveCount(1);
  // Tick only this row: a class-wide "全选本类" would also take whatever earlier specs left under
  // this shared data root.
  await billRow.getByRole("checkbox").check();
  await settings.getByRole("button", { name: "执行清理" }).click();
  await expect(settings.getByText(/已移动 1 个条目/)).toBeVisible();
  const entry = await entryFor(settings.page(), rel);
  expect(entry, "the trash entry for the moved tree").toBeTruthy();
  return entry;
}

/**
 * Make one trash entry look older than the retention, without waiting a day for it.
 *
 * The retention's minimum is one day and nothing on the page changes the clock, so a test that
 * pressed "彻底删除已过保留期的" against a fresh entry would only ever see the empty answer. The
 * server computes an entry's age from its manifest (`readTrashEntry` uses `createdAtMs` there),
 * which makes the manifest this run's own clock — writing an older stamp is exactly what a
 * fortnight of waiting would do to it.
 */
async function expireTrashEntry(root, id) {
  const file = path.join(root, ".trash", id, "manifest.json");
  const manifest = JSON.parse(await fs.readFile(file, "utf8"));
  manifest.createdAtMs = Date.now() - 30 * 86_400_000;
  await fs.writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

/** Take one fixture out of the run when a test ends early: if its tree is still in the trash,
 *  put it back and remove it from disk, then purge whatever entry still names it. The cleanup mode
 *  is on for the caller while this runs (these writes are gated by it). */
async function dropFixture(page, abs, rel) {
  const find = async () => entryFor(page, rel);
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

test("a named entry is deleted for good: the page says what it took, and the tree is gone from the disk and from the listing", async ({
  page,
}) => {
  await ready(page);
  await setMode(page, true);
  const tmp = await makeTempWorkspace(page, { "one.txt": "first", "two.txt": "second" });
  await clearPlans(tmp.root);
  try {
    const settings = await openStorage(page);
    await expectReport(settings, tmp.root);

    // Get the tree into the trash through the page's own bill, then take it for good.
    const entry = await moveToTrash(settings, tmp.rel);
    const trashedTree = path.join(tmp.root, ".trash", entry.id, "items", ...tmp.rel.split("/"));
    expect(await exists(trashedTree), "the tree is inside the trash").toBe(true);
    const trashRow = trashRowWith(settings, entry.id);
    await expect(trashRow).toHaveCount(1);
    await expect(trashRow).toContainText("保留中");

    await trashRow.getByRole("button", { name: "彻底删除", exact: true }).click();

    // What it took, said where it was pressed — and only after the server answered.
    await expect(settings.getByText(/已彻底删除 1 项，共 /)).toBeVisible();
    // The entry is off the page, off the disk and out of the server's listing: the deletion is
    // one fact seen from three sides, and any one of them alone could be a stale drawing.
    await expect(trashRowWith(settings, entry.id)).toHaveCount(0);
    expect(await exists(path.join(tmp.root, ".trash", entry.id))).toBe(false);
    expect(await exists(trashedTree)).toBe(false);
    expect(await entryFor(page, tmp.rel), "the server no longer lists it").toBeUndefined();
    // The rest of the page is still usable — a deletion must not leave the trash block broken.
    await expect(settings.getByRole("button", { name: "重新测量" })).toBeEnabled();
  } finally {
    await dropFixture(page, tmp.abs, tmp.rel);
    await setMode(page, false);
  }
});

test("the retention batch takes only the entries past it: the expired one is gone, the still-retained one stays restorable", async ({
  page,
}) => {
  await ready(page);
  await setMode(page, true);
  const old = await makeTempWorkspace(page, { "old.txt": "expired" });
  const keep = await makeTempWorkspace(page, { "keep.txt": "kept" });
  await clearPlans(old.root);
  try {
    const settings = await openStorage(page);
    await expectReport(settings, old.root);

    const oldEntry = await moveToTrash(settings, old.rel);
    // Older than the retention before the second move, so the page's re-read after that move
    // already draws it as expired and offers the batch.
    await expireTrashEntry(old.root, oldEntry.id);
    const keepEntry = await moveToTrash(settings, keep.rel);

    const oldRow = trashRowWith(settings, oldEntry.id);
    const keepRow = trashRowWith(settings, keepEntry.id);
    await expect(oldRow).toHaveCount(1);
    await expect(oldRow).toContainText("已过保留期");
    await expect(keepRow).toHaveCount(1);
    await expect(keepRow).toContainText("保留中");
    const batch = settings.getByRole("button", { name: "彻底删除已过保留期的" });
    await expect(batch).toBeVisible();

    await batch.click();

    // One entry was taken — the expired one — and the page counts what it took, not what the
    // batch could have taken.
    await expect(settings.getByText(/已彻底删除 1 项，共 /)).toBeVisible();
    await expect(trashRowWith(settings, oldEntry.id)).toHaveCount(0);
    expect(await exists(path.join(old.root, ".trash", oldEntry.id))).toBe(false);
    // The retained entry is untouched on both sides: still listed as retained, still on disk, and
    // no longer accompanied by a batch button.
    await expect(trashRowWith(settings, keepEntry.id)).toHaveCount(1);
    await expect(trashRowWith(settings, keepEntry.id)).toContainText("保留中");
    expect(
      await exists(path.join(keep.root, ".trash", keepEntry.id, "items", ...keep.rel.split("/"))),
      "the retained tree is still in the trash",
    ).toBe(true);
    await expect(batch).toHaveCount(0);

    // And it is still a trash entry, not a tombstone: restoring it puts the tree back.
    await trashRowWith(settings, keepEntry.id)
      .getByRole("button", { name: "恢复", exact: true })
      .click();
    await expect(settings.getByText("已恢复 1 个条目，跳过 0 个")).toBeVisible();
    expect(await exists(keep.abs), "the retained tree came back").toBe(true);
  } finally {
    await dropFixture(page, keep.abs, keep.rel);
    await dropFixture(page, old.abs, old.rel);
    await setMode(page, false);
  }
});
