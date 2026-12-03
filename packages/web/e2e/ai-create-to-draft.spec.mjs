/**
 * The "Create with AI" dialog on the Agents page, end to end: the pair of buttons that opens it
 * ("用 AI 创建" beside "手动创建"), the dialog's own name and its lead line naming the Agent that
 * will do the work, the example cards that fill the prompt box, the fold that previews the
 * composed prompt (the draft plus the fixed agent-initialization tail) and copies it, and the
 * single exit that lands exactly that text in a new conversation's composer — unsent, in the
 * Project's default Agent — plus the two lifecycle rules around that seeded text: a typed draft
 * is parked rather than overwritten, and a prefill nobody edited dies with its draft.
 *
 * What was untested is this whole trip. The panel, composeAiPrompt, the bridge and the default
 * Agent rule each have unit tests, and the Benchmark page's "Use" dialog already pins the same
 * exit shape for its own surface — but nothing pressed "用 AI 创建" on the Agents page, which is
 * the only way that page's AI path reaches a conversation. If an example stopped filling the
 * box, the fold previewed something other than what is sent, the exit stopped appending the
 * tail, the prefill outlived an abandoned draft, or it clobbered a half-typed one, no test would
 * go red.
 *
 * The Project's model is seeded through the API: without it the onboarding overlay covers the app.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** Provision the user and give the Project a model, so the app is not covered by onboarding. */
async function projectWithModel(page, user) {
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
  return { projectId };
}

/**
 * The page's create pair: "用 AI 创建" beside "手动创建". Two of the first render while the
 * Project has no Agent of the user's own (the header's and the empty state's), so the header's
 * is the one taken.
 */
async function openAiDialog(page) {
  await page.getByRole("button", { name: "用 AI 创建", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "用 AI 创建 Agent" });
  await expect(dialog).toBeVisible();
  return dialog;
}

/**
 * Follow a sidebar nav row in-app (SPA navigation). A `page.goto` would be a full page load,
 * which fires no unmount cleanup — the draft cache it should drop would simply be read back.
 * Page rows are links; "New chat" is a button (it has no address of its own to visit).
 */
async function navTo(page, label) {
  const link = page.getByRole("link", { name: label, exact: true }).first();
  if ((await link.count()) > 0) {
    await link.click();
    return;
  }
  await page.getByRole("button", { name: label, exact: true }).first().click();
}

test("Create with AI › Agents: examples fill the box, the fold previews the composed prompt, and the exit seeds an unsent draft that dies with it", async ({
  page,
}) => {
  await projectWithModel(page, "aicreate");
  await page.goto("/agents");
  const dialog = await openAiDialog(page);

  // What the dialog is, and who does the work: the intro, and the lead line naming the
  // Project's built-in Agent by its display name.
  await expect(
    dialog.getByText(
      "描述这个智能体要做什么、面向谁、产出什么；执行的智能体会用 agent-initialization 技能在当前项目里创建它。",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    dialog.getByText("将由「General Agent」在新对话中完成", { exact: true }),
  ).toBeVisible();

  const box = dialog.getByRole("textbox", { name: "提示词" });
  const exit = dialog.getByRole("button", { name: "在新对话中编辑" });
  await expect(box).toHaveValue("");
  await expect(exit).toBeDisabled();

  // Whitespace is not a prompt.
  await box.fill("   ");
  await expect(exit).toBeDisabled();

  // An example fills the box and marks itself as the source; the first edit takes the mark off.
  await expect(dialog.getByText("试试这些示例", { exact: true })).toBeVisible();
  const example = dialog.getByRole("button", { name: /^文档 RAG 智能体/ });
  await example.click();
  await expect(box).toHaveValue(/^创建一个文档问答智能体/);
  await expect(example).toHaveAttribute("aria-pressed", "true");
  await expect(exit).toBeEnabled();
  await box.fill("创建一个把会议录音整理成待办清单的智能体");
  await expect(example).toHaveAttribute("aria-pressed", "false");
  await expect(exit).toBeEnabled();

  // The fold previews exactly what the exit hands over — the draft, one blank line, the fixed
  // agent-initialization tail — and the copy control puts that same text on the clipboard.
  await dialog.getByRole("button", { name: "完整提示词" }).click();
  const preview = dialog.locator("pre").first();
  await expect(preview).toBeVisible();
  const composed = await preview.textContent();
  expect(composed).toMatch(/^创建一个把会议录音整理成待办清单的智能体\n\n/);
  expect(composed).toContain(
    "请使用 agent-initialization 技能，在当前项目中按上面的描述新建一个智能体：",
  );
  expect(composed).toContain("最后告诉我：新智能体的 id、安装了哪些技能");
  await dialog.getByRole("button", { name: "复制提示词", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(composed);

  // The one exit never sends: it opens the new conversation with that exact text in the
  // composer, and the work starts only when someone presses Send there.
  const posts = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await exit.click();
  await expect(page).toHaveURL(/\/chat\/new$/);
  await expect(page.locator("textarea").first()).toHaveValue(composed);
  expect(posts.filter((url) => url.includes("/tasks"))).toHaveLength(0);

  // A composed prefill dies with the draft it seeded. Leaving is an in-app move (a full page
  // load restores the same prefilled draft on purpose, so the unmount rule is what this walks):
  // leaving it untouched and opening a new conversation again starts empty; the dialog starts
  // empty again too, and Cancel writes nothing.
  await navTo(page, "智能体");
  await navTo(page, "新建对话");
  await expect(page).toHaveURL(/\/chat\/new$/);
  await expect(page.locator("textarea").first()).toHaveValue("");
  await navTo(page, "智能体");
  const again = await openAiDialog(page);
  await expect(again.getByRole("textbox", { name: "提示词" })).toHaveValue("");
  await again.getByRole("button", { name: /^随记智能体/ }).click();
  await again.getByRole("button", { name: "取消", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await navTo(page, "新建对话");
  await expect(page.locator("textarea").first()).toHaveValue("");
});

test("Create with AI › Agents: a typed draft is parked, not overwritten, and the composed prompt takes the active slot", async ({
  page,
}) => {
  await projectWithModel(page, "aicreatepark");

  // A half-written message in the active new-chat draft.
  await page.goto("/chat/new");
  await page.locator("textarea").first().fill("我自己的草稿：先别丢");

  // Leaving the draft page the way the sidebar does (in-app, so its unmount flush runs),
  // then taking the AI path.
  await navTo(page, "智能体");
  const dialog = await openAiDialog(page);
  await dialog.getByRole("button", { name: /^随记智能体/ }).click();
  await dialog.getByRole("button", { name: "在新对话中编辑" }).click();
  await expect(page).toHaveURL(/\/chat\/new$/);

  // The active composer carries the composed prompt…
  await expect(page.locator("textarea").first()).toHaveValue(/^创建一个随记智能体/);
  // …and the text that was there is a parked draft row in the sidebar, ready to resume whole.
  const parked = page.getByRole("button", { name: "我自己的草稿：先别丢" });
  await expect(parked).toBeVisible();
  await parked.click();
  await expect(page).toHaveURL(/\/chat\/draft-/);
  await expect(page.locator("textarea").first()).toHaveValue("我自己的草稿：先别丢");
});
