/**
 * The "Create with AI" entry in the chat dock's scheduled-tasks panel, end to end: the pair under
 * the panel's title ("用 AI 创建" beside "手动创建"), the dialog its AI half opens — with this
 * surface's own description, the in-conversation lead line, the in-conversation phrasings of the
 * four everyday schedules, and the tail that binds the task to THIS conversation — the fold that
 * previews and copies the composed prompt, and the single exit that lands exactly that text in the
 * composer already on screen, unsent.
 *
 * What was untested is this trip on this surface. The kit behind it is shared with the Agents,
 * Models, Vault pages and the Agent schedule tab, whose trips `ai-create-to-draft.spec.mjs`,
 * `models-ai-add.spec.mjs`, `vault-ai-add.spec.mjs` and `schedule-ai-add.spec.mjs` pin. This is
 * the one surface that sends into the conversation on screen instead of a new one, and every part
 * of it differs from the tab's: the description says "in this conversation", the lead line says
 * 「在本对话中完成」, the exit's label says 「在本对话中编辑」, the examples are the
 * in-conversation phrasings ("昨天这段对话里的进展"), and the tail asks for a task bound to this
 * Session (`session_id` takes this conversation's id) rather than for an agent with --agent-id.
 * Handed the tab's tail instead, the task would be created for an agent in a NEW Session, and
 * nothing would go red — hence the fold assertions below, which name what must and must not be
 * in it.
 *
 * The second test pins the pair's gate on this surface: the AI half is open to every member —
 * asking the agent for a task is a message, not a write — while the manual half opens a form that
 * writes the file, and the per-row actions write too.
 *
 * The Project's model is seeded through the API: without it the onboarding overlay covers the app.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin, provisionUser, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const AGENT = "default_agent";

/**
 * The daily brief as this surface words it: the in-conversation phrasing ("昨天这段对话里的进展"),
 * not the agent phrasing ("生成一份简报") the settings tab's dialog fills in.
 */
const DAILY_SESSION_PROMPT = "每个工作日早上 8 点给我一份简报：昨天这段对话里的进展与今天的待办";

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

/** A Session of the Project's built-in Agent — the panel works off the conversation on screen. */
async function seedSession(page, projectId) {
  const created = await page.request.post(
    `${BASE}/api/projects/${projectId}/agents/${AGENT}/sessions`,
    { data: { provider: "custom", modelId: "claude-4-8", approvalMode: "allow-all" } },
  );
  expect(created.ok(), "create session").toBeTruthy();
  return (await created.json()).session.sessionId;
}

/** The right dock, switched to its scheduled-tasks panel. */
async function openSchedulesPanel(page) {
  await page.getByTestId("dock-toggle-right").click();
  const panel = page.locator('[data-testid="dock"][data-open="true"]');
  await panel.getByTestId("dock-pick-schedules").click();
  await expect(panel.getByRole("heading", { name: "定时任务" })).toBeVisible();
  return panel;
}

test("Create with AI › chat dock's schedules panel: this surface's dialog binds the prompt to THIS conversation, and the exit fills the composer on screen, unsent", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "schedpanelai");
  const sessionId = await seedSession(page, projectId);
  await page.goto(`/chat/${sessionId}`);
  const panel = await openSchedulesPanel(page);

  // The panel's own words: its title and subtitle, the create pair on its own row, the empty
  // state for a conversation without tasks, and the suggestion rows under it.
  await expect(
    panel.getByText("让智能体按计划替你执行任务、发送提醒或监控更新", { exact: true }),
  ).toBeVisible();
  const ai = panel.getByRole("button", { name: "用 AI 创建", exact: true });
  const manual = panel.getByRole("button", { name: "手动创建", exact: true });
  await expect(ai).toHaveCount(1);
  await expect(ai).toBeEnabled();
  await expect(manual).toHaveCount(1);
  await expect(panel.getByText("这段对话还没有定时任务", { exact: true })).toBeVisible();
  await expect(panel.getByText("建议", { exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: /^每日简报/ })).toHaveCount(1);

  // Half-written text already in this conversation's composer. A composed prompt REPLACES the
  // text body (the composer's own rule for every fillPrompt), so the exit must leave exactly the
  // composed prompt — not that prompt appended after the draft.
  await page.locator("textarea").fill("我自己的草稿：先别丢");

  await ai.click();
  const dialog = page.getByRole("dialog", { name: "用 AI 创建定时任务" });
  await expect(dialog).toBeVisible();

  // This surface's description says the task is created IN this conversation, and the lead line
  // names the conversation's own Agent; no picker, because there is only one conversation to
  // bind to.
  await expect(
    dialog.getByText("描述要安排的事，智能体会在这段对话里创建它，并确认设定的时间。", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    dialog.getByText("将由「General Agent」在本对话中完成", { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByLabel("执行的智能体")).toHaveCount(0);
  const box = dialog.getByRole("textbox", { name: "提示词" });
  await expect(box).toHaveAttribute("placeholder", "描述你想要什么，越具体越好");
  await expect(box).toHaveValue("");
  // The one exit names where the prompt goes: the composer of the conversation on screen, not a
  // new one's.
  const exit = dialog.getByRole("button", { name: "在本对话中编辑" });
  await expect(exit).toBeDisabled();

  // Whitespace is not a prompt.
  await box.fill("   ");
  await expect(exit).toBeDisabled();

  // The four suggestions are this surface's, with the in-conversation phrasing; none of the other
  // surfaces' examples are here. One fills the box and marks itself as the source, and the first
  // edit takes the mark off.
  await expect(dialog.getByText("试试这些示例", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^每日简报/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^每周回顾/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^跟进提醒/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^监控更新/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^随记智能体/ })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /^本机 Ollama/ })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /^盘点这个智能体需要的 key/ })).toHaveCount(0);
  const example = dialog.getByRole("button", { name: /^每日简报/ });
  await example.click();
  await expect(box).toHaveValue(DAILY_SESSION_PROMPT);
  await expect(example).toHaveAttribute("aria-pressed", "true");
  await expect(exit).toBeEnabled();
  await box.fill("每个工作日早上 9 点提醒我把待办过一遍。");
  await expect(example).toHaveAttribute("aria-pressed", "false");

  // Closing the dialog and opening it again starts from an empty box: the prompt that goes out is
  // always one the reader just wrote or picked.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  // The two halves of the pair do not cross: the manual one opens the form pinned to this
  // Session, not this dialog.
  await manual.click();
  const form = page.getByRole("dialog", { name: "新建定时任务" });
  await expect(form).toBeVisible();
  await form.getByRole("button", { name: "取消", exact: true }).click();
  await expect(form).toHaveCount(0);

  // A suggestion row under the empty state opens the dialog with that conversation-phrased prompt
  // already in the box, its example marked as the source.
  await panel.getByRole("button", { name: /^每日简报/ }).click();
  const reopened = page.getByRole("dialog", { name: "用 AI 创建定时任务" });
  await expect(reopened).toBeVisible();
  const reopenedBox = reopened.getByRole("textbox", { name: "提示词" });
  await expect(reopenedBox).toHaveValue(DAILY_SESSION_PROMPT);
  await expect(reopened.getByRole("button", { name: /^每日简报/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The fold previews exactly what the exit hands over — the draft, one blank line, then the
  // in-conversation tail: the file form under agent_state/schedule/, `session_id` taking THIS
  // conversation's id, start_at / period / end_at. The settings tab's tail (an agent and
  // --agent-id) and the kit's other tails must not be here: either would put the task on an agent
  // in a new Session.
  await reopened.getByRole("button", { name: "完整提示词" }).click();
  const preview = reopened.locator("pre").first();
  await expect(preview).toBeVisible();
  const composed = await preview.textContent();
  expect(composed).toMatch(
    /^每个工作日早上 8 点给我一份简报：昨天这段对话里的进展与今天的待办\n\n/,
  );
  expect(composed).toContain("请把上面的请求创建为绑定到本对话的定时任务：");
  expect(composed).toContain("`session_id` 取本对话的 Session ID");
  expect(composed).toContain("agent_state/schedule/");
  expect(composed).toContain("`start_at`");
  expect(composed).toContain("`period`");
  expect(composed).toContain("`end_at`");
  expect(composed).not.toContain("--agent-id");
  expect(composed).not.toContain("请为 Agent");
  expect(composed).not.toContain("penguin schedule add");
  expect(composed).not.toContain("penguin config vault set");
  expect(composed).not.toContain("agent-initialization");
  await reopened.getByRole("button", { name: "复制提示词", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(composed);

  // The one exit never sends, never navigates and never writes: it fills this conversation's
  // composer with that exact text and stops there; the work starts only when Send is pressed.
  const writes = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`);
  });
  await exit.click();
  await expect(reopened).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/chat/${sessionId}$`));
  await expect(page.locator("textarea")).toHaveValue(composed);
  expect(writes).toEqual([]);
});

test("Create with AI › chat dock's schedules panel: a member may read and ask, so the AI half is there while the manual half and the row actions are not", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "schedpanelowner");
  const sessionId = await seedSession(page, projectId);

  // One armed future task bound to that conversation, so the member's panel has a row whose
  // actions the gate must hide. The leftover of an earlier run of this file alone is dropped
  // first: the data root is shared.
  const base = `${BASE}/api/projects/${projectId}/agents/${AGENT}/schedules`;
  await page.request.delete(`${base}/member_probe`);
  const seeded = await page.request.post(base, {
    data: {
      name: "member_probe",
      prompt: "member read probe",
      enabled: true,
      startAt: new Date(Date.now() + 86_400_000).toISOString(),
      sessionId,
    },
  });
  expect(seeded.status(), "seed task").toBe(201);

  const member = "schedpanelmember";
  await provisionUser(member, P);
  const added = await page.request.post(`${BASE}/api/projects/${projectId}/members`, {
    data: { userId: member },
  });
  expect([201, 409], "add member").toContain(added.status());

  // The member opens the same conversation — Project members read the Project's Sessions.
  await login(page.request, member, P);
  await page.goto(`/chat/${sessionId}`);
  const panel = await openSchedulesPanel(page);

  // The task reads, and nothing on the panel offers to flip, edit or delete it.
  const row = panel.locator("li").filter({ hasText: "member_probe" });
  await expect(row).toBeVisible();
  for (const label of ["启用", "停用", "编辑", "删除"]) {
    await expect(panel.getByRole("button", { name: label, exact: true })).toHaveCount(0);
  }

  // Asking the agent is a message rather than a write, so the AI half stays; the manual half
  // opens a form that writes the file, so it is gone.
  const ai = panel.getByRole("button", { name: "用 AI 创建", exact: true });
  await expect(ai).toHaveCount(1);
  await expect(ai).toBeEnabled();
  await expect(panel.getByRole("button", { name: "手动创建", exact: true })).toHaveCount(0);

  // The prompt a member hands over is still the in-conversation one — the tail is the surface's,
  // not a role's — and the exit fills the composer on screen like it does for the owner.
  await ai.click();
  const dialog = page.getByRole("dialog", { name: "用 AI 创建定时任务" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText("描述要安排的事，智能体会在这段对话里创建它，并确认设定的时间。", {
      exact: true,
    }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: /^每周回顾/ }).click();
  await dialog.getByRole("button", { name: "完整提示词" }).click();
  const composed = await dialog.locator("pre").first().textContent();
  expect(composed).toContain("请把上面的请求创建为绑定到本对话的定时任务：");
  expect(composed).not.toContain("--agent-id");
  expect(composed).not.toContain("请为 Agent");

  const writes = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`);
  });
  await dialog.getByRole("button", { name: "在本对话中编辑" }).click();
  await expect(page).toHaveURL(new RegExp(`/chat/${sessionId}$`));
  await expect(page.locator("textarea")).toHaveValue(composed);
  expect(writes).toEqual([]);
});
