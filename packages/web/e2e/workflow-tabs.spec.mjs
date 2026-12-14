/**
 * An Agent's own workflows beside its chat, end to end: the tab strip that lists every
 * workflow page, the page itself in its frame, the bar above it (version, revision, reload,
 * history, remove), the full-page route the bar's "fill the app" opens, and the two-step
 * remove.
 *
 * The server side of workflows has its own tests (`packages/server/test/workflows.test.ts`):
 * loading, transpiling, tabs from contributions, versions, removal. What none of them — and no
 * spec — touched is the surface a person actually meets: `workflow-tabs.tsx` and
 * `workflow-app-page.tsx`. A tab that never appears, a bar that prints the wrong revision, a
 * history fold whose restore button puts back the newest version instead of the one beside it,
 * or a Remove that fires on the first click: none of those would turn anything red.
 *
 * The workflow is written into the data root as files, which is exactly how an Agent makes
 * one; the server's watcher loads it when the chat page asks for the list.
 */
import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const HOME = process.env.ADELIE_HOME;
const P = "password123";

/** The demo workflow's manifest: one page under `ui/`, contributed as a tab beside the chat. */
const MANIFEST = {
  name: "Workflow",
  requires: { host: { iface: "@adelie/server#WorkflowHost", from: "Host" } },
  provides: { main: "@adelie/server#WorkflowMain" },
  contributes: {
    "WebModule.sessionTabs": [
      {
        id: "demo.board",
        key: "board",
        title: "Board",
        titleZh: "看板",
        renderer: { iframe: { src: "ui/index.html" } },
      },
    ],
  },
  children: [],
};

function packageJson() {
  return JSON.stringify(
    { name: "Demo", version: "1.0.0", type: "module", penguin: { modules: [MANIFEST] } },
    null,
    2,
  );
}

/** A handler-only workflow: this spec measures the tabs and the frame, not the handler. */
function indexSource() {
  return `import type { WorkflowPackage } from "@adelie/server/plugin";

export default {
  modules: {
    Workflow: {
      create() {
        return {
          api: {
            main: {
              async handle() {
                return { body: { ok: true } };
              },
            },
          },
        };
      },
    },
  },
} satisfies WorkflowPackage;
`;
}

function pageHtml(heading) {
  return `<!doctype html><meta charset="utf-8"><title>Board</title><h1>${heading}</h1>\n`;
}

/** The frame's URL, whose `?rev=` is the `ui/` tree's content hash (the iframe's cache key). */
async function frameSource(page) {
  return page.locator('iframe[title="Board"]').getAttribute("src");
}

/**
 * Revision out of the frame's `?rev=` (the `ui/` tree's content hash).
 */
function uiRevOf(src) {
  return new URL(src, BASE).searchParams.get("rev");
}

/**
 * The page's console errors. Two are this app's normal first visit and are recognised by
 * status and path: `/api/me` answers 401 before login, and a non-admin's `/machines` read is
 * 403 (rounds 79 / 82 / 83 / 84). Everything else is unexpected.
 */
function watchConsole(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    errors.push({ text: msg.text(), url: msg.location()?.url ?? "" });
  });
  return {
    unexpected: () =>
      errors.filter(({ text, url }) => {
        const status = /status of (\d{3})/.exec(text)?.[1];
        if (status === "401" && url.includes("/api/me")) return false;
        if (status === "403" && url.includes("/machines")) return false;
        return true;
      }),
  };
}

/**
 * The revision the bar prints: the whole folder's content hash. Deliberately a different
 * number from the frame URL's `ui/` hash — the bar reports the code that booted, the frame
 * keys on the pages it draws.
 */
async function barRevision(page) {
  // The bar is the div above the frame; the history fold below it prints revisions too.
  const span = page
    .locator('div:has(> iframe[title="Board"]) > div > span.font-mono')
    .filter({ hasText: /^[0-9a-f]{12}$/ });
  await expect(span).toHaveCount(1);
  return (await span.textContent()).trim();
}

/**
 * A fresh user with a model (the onboarding overlay covers the page without one), one
 * Session to sit in, and the demo workflow written into that Project's default Agent.
 */
async function seed(page, tag) {
  const user = `r398${tag}${Date.now().toString(36)}`;
  await provisionAndLogin(page.request, user, P);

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

  const agentId = (
    await (await page.request.get(`${BASE}/api/projects/${projectId}/agents`)).json()
  ).agents[0].agentId;
  const dir = path.join(HOME, projectId, "agents", agentId, "workflows", "demo");
  await fs.mkdir(path.join(dir, "ui"), { recursive: true });
  await fs.writeFile(path.join(dir, "package.json"), packageJson(), "utf8");
  await fs.writeFile(path.join(dir, "index.ts"), indexSource(), "utf8");
  await fs.writeFile(path.join(dir, "ui", "index.html"), pageHtml("看板 v1"), "utf8");

  const created = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/${agentId}/sessions`,
    { data: { provider: "custom", modelId: "claude-4-8" } },
  );
  expect(created.status(), "create session").toBe(201);
  const sessionId = (await created.json()).session.sessionId;
  return { projectId, agentId, sessionId, dir };
}

/** Chat, with the workflow's tab selected: the frame is up. */
async function openBoard(page, w) {
  await page.goto(`/chat/${w.sessionId}`);
  const strip = page.getByRole("tablist", { name: "聊天与工作流" });
  const board = strip.getByRole("tab", { name: "看板" });
  await expect(board).toBeVisible();
  await board.click();
  await expect(board).toHaveAttribute("aria-selected", "true");
  const frame = page.frameLocator('iframe[title="Board"]');
  await expect(frame.locator("h1")).toHaveText("看板 v1");
  return { strip, board, frame, revision: await barRevision(page) };
}

test("the Agent's page gets a tab beside the chat, and the bar can make it the whole app", async ({
  page,
}) => {
  const console_ = watchConsole(page);
  const w = await seed(page, "open");
  await page.goto(`/chat/${w.sessionId}`);

  // The strip: Chat, then one tab per contributed page, named by the workflow's own title.
  const strip = page.getByRole("tablist", { name: "聊天与工作流" });
  await expect(strip).toBeVisible();
  const chat = strip.getByRole("tab", { name: "聊天", exact: true });
  const board = strip.getByRole("tab", { name: "看板" });
  await expect(chat).toHaveAttribute("aria-selected", "true");
  await expect(board).toHaveAttribute("aria-selected", "false");

  // The tab covers the chat with the workflow's page, and the bar names the package, its
  // version and the revision the page was loaded from.
  await board.click();
  await expect(board).toHaveAttribute("aria-selected", "true");
  const frame = page.frameLocator('iframe[title="Board"]');
  await expect(frame.locator("h1")).toHaveText("看板 v1");
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
  await expect(page.getByText("v1.0.0", { exact: true })).toBeVisible();
  expect(await barRevision(page)).toMatch(/^[0-9a-f]{12}$/);
  expect(uiRevOf(await frameSource(page))).toMatch(/^[0-9a-f]{12}$/);
  for (const name of ["占满应用", "重新加载", "历史", "移除"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }

  // Chat is still there and one click away; the frame goes away with the selection.
  await chat.click();
  await expect(chat).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('iframe[title="Board"]')).toHaveCount(0);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();

  // "Fill the app" is the full-page route: the page alone, no strip, no chat — the address
  // names the Project, the Agent, the workflow and the tab.
  await board.click();
  await page.getByRole("button", { name: "占满应用", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/app/${w.projectId}/${w.agentId}/demo/board$`));
  await expect(page.getByRole("tablist", { name: "聊天与工作流" })).toHaveCount(0);
  await expect(page.getByPlaceholder(/输入消息/)).toHaveCount(0);
  await expect(page.frameLocator('iframe[title="Board"]').locator("h1")).toHaveText("看板 v1");

  // Keys typed with the page focused reach the app: the palette is the one way out, and it
  // lands on the chat of the same Agent.
  const fillFrame = page.frameLocator('iframe[title="Board"]');
  await fillFrame.locator("h1").click();
  await page.keyboard.press("Control+Alt+KeyP");
  const palette = page.getByRole("dialog", { name: "命令面板" });
  await expect(palette).toBeVisible();
  await palette.getByRole("button", { name: "退出全页模式（回到聊天）" }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByRole("tablist", { name: "聊天与工作流" })).toBeVisible();
  expect(console_.unexpected()).toEqual([]);
});

test("an edited page comes back on reload, keeps both versions, and the older one restores", async ({
  page,
}) => {
  const console_ = watchConsole(page);
  const w = await seed(page, "hist");
  const { frame, revision: first } = await openBoard(page, w);
  const firstUi = uiRevOf(await frameSource(page));

  // The Agent edits its page; the bar's reload re-imports the folder, and the frame keys on
  // the new revision, so the page on screen changes without a page reload.
  await fs.writeFile(path.join(w.dir, "ui", "index.html"), pageHtml("看板 v2"), "utf8");
  await page.getByRole("button", { name: "重新加载", exact: true }).click();
  await expect(frame.locator("h1")).toHaveText("看板 v2");
  const second = await barRevision(page);
  const secondUi = uiRevOf(await frameSource(page));
  expect(second).not.toBe(first);
  expect(secondUi).not.toBe(firstUi);

  // History: newest first, the shown revision marked current, the other one restorable. Both
  // carry the version the package declared and the three files the folder holds.
  await page.getByRole("button", { name: "历史", exact: true }).click();
  const history = page.locator("#workflow-history-demo");
  await expect(history).toBeVisible();
  const rows = history.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(second);
  await expect(rows.nth(0)).toContainText("当前");
  await expect(rows.nth(0)).toContainText("v1.0.0");
  await expect(rows.nth(0)).toContainText("3 个文件");
  await expect(rows.nth(1)).toContainText(first);
  await expect(rows.nth(1)).toContainText("v1.0.0");
  await expect(rows.nth(1)).toContainText("3 个文件");
  await expect(rows.nth(1).getByRole("button", { name: "恢复" })).toBeVisible();

  // Restore puts back that version's files, not the newest ones: the page shows v1 again, the
  // bar prints its revision, and the mark moves to that row.
  await rows.nth(1).getByRole("button", { name: "恢复" }).click();
  await expect(frame.locator("h1")).toHaveText("看板 v1");
  expect(await barRevision(page)).toBe(first);
  expect(uiRevOf(await frameSource(page))).toBe(firstUi);
  await expect(history.getByRole("listitem").nth(0)).toContainText("当前");
  await expect(history.getByRole("listitem").nth(1)).toContainText(second);
  await expect(
    history.getByRole("listitem").nth(1).getByRole("button", { name: "恢复" }),
  ).toBeVisible();

  // The restore is the folder, not only the frame: the file on disk says v1 too.
  expect(await fs.readFile(path.join(w.dir, "ui", "index.html"), "utf8")).toContain("看板 v1");
  expect(console_.unexpected()).toEqual([]);
});

test("removing a workflow takes two clicks: cancel keeps the tab and the folder", async ({
  page,
}) => {
  const console_ = watchConsole(page);
  const w = await seed(page, "rm");
  const { strip, board } = await openBoard(page, w);

  const remove = page.getByRole("button", { name: "移除", exact: true });
  await remove.click();
  // Armed, not fired: the question and the two answers replace the button.
  await expect(page.getByText("删除这个工作流及其全部已记录版本？")).toBeVisible();
  await expect(page.getByRole("button", { name: "确认移除", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await expect(page.getByText("删除这个工作流及其全部已记录版本？")).toHaveCount(0);
  await expect(board).toBeVisible();
  await expect(page.locator('iframe[title="Board"]')).toHaveCount(1);
  expect(await fs.access(path.join(w.dir, "package.json")).then(() => true)).toBe(true);

  // The second visit and the confirm: the demo tab goes, the chat is what is left of it, and
  // the folder is gone. The strip itself stays: since the agent-tuning plugin ships its own
  // page, a new Agent has another tab beside the chat, so only the demo's own tab may leave.
  await remove.click();
  await page.getByRole("button", { name: "确认移除", exact: true }).click();
  await expect(board).toHaveCount(0);
  await expect(strip.getByRole("tab", { name: "聊天", exact: true })).toBeVisible();
  await expect(page.locator('iframe[title="Board"]')).toHaveCount(0);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  await expect(fs.access(path.join(w.dir, "package.json"))).rejects.toThrow();
  expect(console_.unexpected()).toEqual([]);
});

test("a refused reload, and a refused full-page load, say why in the app's own words", async ({
  page,
}) => {
  // The server's message is English-only, so a failure is worth a sentence only when it went
  // through the code → text rule; the stub answers a code the app knows, in English, and the
  // page has to print the app's own sentence — never that message. The one console error is
  // the 500 this test itself puts in the way.
  const console_ = watchConsole(page);
  const crashes = [];
  page.on("pageerror", (err) => crashes.push(err.message));

  const refused = (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "internal", message: "Internal server error" } }),
    });

  const w = await seed(page, "refuse");
  const { frame } = await openBoard(page, w);

  // Reload refused: the sentence is under the bar, the page on screen is the one that was
  // there, and the English message did not reach the screen.
  const reload = "**/api/projects/*/agents/*/workflows/demo/reload";
  await page.route(reload, refused);
  const failure = page.locator('div:has(> iframe[title="Board"]) > .ui-notice[data-tone="danger"]');
  await page.getByRole("button", { name: "重新加载", exact: true }).click();
  await expect(failure).toHaveText("服务器内部错误，请稍后重试。");
  await expect(frame.locator("h1")).toHaveText("看板 v1");
  await expect(page.getByText("Internal server error")).toHaveCount(0);
  await page.unroute(reload);

  // The full-page route: its list read refused says the same thing in the middle of the page.
  await page.route(/\/api\/projects\/[^/]+\/agents\/[^/]+\/workflows$/, refused);
  await page.goto(`/app/${w.projectId}/${w.agentId}/demo/board`);
  await expect(page.getByText("服务器内部错误，请稍后重试。")).toBeVisible();
  await expect(page.getByText("Internal server error")).toHaveCount(0);

  // Every console error left is the 500 this test staged; nothing crashed.
  const unexpected = console_.unexpected();
  expect(unexpected.filter((e) => !e.text.includes("500"))).toEqual([]);
  expect(unexpected.some((e) => e.text.includes("500"))).toBe(true);
  expect(crashes).toEqual([]);
});
