/**
 * The conversation the Agents page's "Create with AI" dialog opens is a means to an end: its
 * first message is the agent-initialization tail, the run builds the agent, and afterwards the
 * conversation has no other use — yet without the strip it sits in the sidebar like any other
 * chat, one deleted-by-hand row at a time. This walks the strip end to end on a finished
 * conversation: it appears once the run has settled, "保留" keeps it away across a reload, the
 * delete button removes the Session the same way the sidebar's delete does, and a conversation
 * that merely mentions the skill (or the other AI-create tails) never sees it.
 *
 * The turn is seeded through the API rather than typed, because what matters here is the
 * transcript a finished creation run leaves behind, not the send flow (ai-create-to-draft.spec
 * covers the dialog that produces this text).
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

async function newSession(page, projectId) {
  const sess = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/default_agent/sessions`,
    { data: { provider: "custom", modelId: "claude-4-8", approvalMode: "allow-all" } },
  );
  expect(sess.ok(), "create session").toBeTruthy();
  return (await sess.json()).session.sessionId;
}

/** One completed turn (the mock's tool call plus its final text), resolved at the terminal request_end. */
async function finishedTurn(page, sessionId, text) {
  const res = await page.request.post(`${BASE}/api/sessions/${sessionId}/tasks`, {
    data: { input: [{ type: "text", text }] },
  });
  expect(res.status(), "start task").toBe(202);
  await expect
    .poll(
      async () => {
        const { messages } = await (
          await page.request.get(`${BASE}/api/sessions/${sessionId}/messages`)
        ).json();
        return messages.some((m) => m.payload.type === "request_end" && !m.payload.error_code);
      },
      { timeout: 30_000 },
    )
    .toBe(true);
}

/** The same first message the dialog composes: the draft, then the agent-initialization tail. */
const CREATION_PROMPT = [
  "创建一个写作助手",
  "",
  "请使用 agent-initialization 技能，在当前项目中按上面的描述新建一个智能体：",
  "- 把角色与行为规则写进它的 agent_state/AGENTS.md。",
  "最后告诉我：新智能体的 id、安装了哪些技能。",
].join("\n");

const TITLE = "这个对话只用于创建智能体";

function noticeOf(page) {
  return page.locator(".ui-notice").filter({ hasText: TITLE });
}

test("Create with AI › a finished creation chat offers to delete itself, and 保留 is remembered", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "aicreatenotice");
  const sessionId = await newSession(page, projectId);
  await finishedTurn(page, sessionId, CREATION_PROMPT);

  await page.goto(`/chat/${sessionId}`);
  const strip = noticeOf(page);
  await expect(strip.getByText(TITLE, { exact: true })).toBeVisible();
  await expect(strip.getByRole("button", { name: "删除对话", exact: true })).toBeVisible();

  // Keep means keep: the answer is stored per Session and a reload does not bring the strip back.
  await strip.getByRole("button", { name: "保留", exact: true }).click();
  await expect(noticeOf(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  await expect(noticeOf(page)).toHaveCount(0);
});

test("Create with AI › 删除对话 removes the Session and leaves the chat page", async ({ page }) => {
  const { projectId } = await projectWithModel(page, "aicreatenoticedel");
  const sessionId = await newSession(page, projectId);
  await finishedTurn(page, sessionId, CREATION_PROMPT);

  await page.goto(`/chat/${sessionId}`);
  const strip = noticeOf(page);
  await expect(strip).toBeVisible();
  await strip.getByRole("button", { name: "删除对话", exact: true }).click();

  // The page leaves the deleted conversation…
  await expect(page).not.toHaveURL(new RegExp(sessionId));
  // …and the Session is gone from the server, not merely hidden here.
  await expect
    .poll(
      async () => {
        const { sessions } = await (
          await page.request.get(`${BASE}/api/projects/${projectId}/agents/default_agent/sessions`)
        ).json();
        return sessions.some((s) => s.sessionId === sessionId);
      },
      { timeout: 15_000 },
    )
    .toBe(false);
});

test("Create with AI › an ordinary chat, or another AI-create tail, never shows the strip", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "aicreatenoticeplain");

  // A conversation about something else entirely.
  const ordinary = await newSession(page, projectId);
  await finishedTurn(page, ordinary, "帮我看看这个接口为什么超时");
  await page.goto(`/chat/${ordinary}`);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  await expect(noticeOf(page)).toHaveCount(0);

  // The scheduled-task dialog's tail names the skill's subject, but not this one: no strip.
  const schedule = await newSession(page, projectId);
  await finishedTurn(
    page,
    schedule,
    "请为 Agent「writer」创建这个定时任务。可以执行 `penguin schedule add <名称> --agent-id writer`。",
  );
  await page.goto(`/chat/${schedule}`);
  await expect(page.getByPlaceholder(/输入消息/)).toBeVisible();
  await expect(noticeOf(page)).toHaveCount(0);
});
