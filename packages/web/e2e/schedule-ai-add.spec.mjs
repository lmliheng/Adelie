/**
 * The "Create with AI" entry on an Agent's Schedule tab, end to end: the pair at the head of the
 * table ("用 AI 创建" beside "手动创建"), the suggestion rows an empty table offers, the dialog that
 * pair's AI half opens — with this surface's own title, description, examples and tail — the
 * examples that fill the box, the fold that previews the composed prompt (the draft plus the
 * `penguin schedule add` tail naming THIS agent) and copies it, and the single exit that lands
 * exactly that text in a new conversation's composer, unsent.
 *
 * What was untested is this trip on this surface. The kit behind it is shared with the Agents,
 * Models and Vault pages, whose trips `ai-create-to-draft.spec.mjs`, `models-ai-add.spec.mjs` and
 * `vault-ai-add.spec.mjs` pin, and a shared kit is exactly where a surface gets the wrong words or
 * the wrong ids: the tab hands the dialog its own title and description, the agent-phrased
 * suggestions (the dock panel's dialog uses the in-conversation phrasings), and a tail whose
 * `--agent-id` must be the agent whose settings page this is — while the work is done by the
 * Project's default agent in a new conversation. Without `--agent-id` the task would land on the
 * executing agent instead, and nothing would go red. Hence the second Agent seeded here, whose id
 * differs from the default one.
 *
 * The second test pins the pair's gate: a member may read this tab and may ask (the AI half is a
 * message), but cannot write files here, so "手动创建" and the per-row actions are absent.
 *
 * The Project's model is seeded through the API: without it the onboarding overlay covers the app.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin, provisionUser, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The Agent whose settings page the first test opens — deliberately not `default_agent`. */
const TASK_AGENT = "schedkeeper";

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

/** Seed an Agent of the user's own (idempotent: a rerun finds it created). */
async function seedAgent(page, projectId, agentId) {
  const created = await page.request.post(`${BASE}/api/projects/${projectId}/agents`, {
    data: { agentId },
  });
  expect([201, 409], `seed agent ${agentId}`).toContain(created.status());
}

/** The tab's create pair, by their own labels. */
function createPair(page) {
  return {
    ai: page.getByRole("button", { name: "用 AI 创建", exact: true }),
    manual: page.getByRole("button", { name: "手动创建", exact: true }),
  };
}

/**
 * The daily brief as this surface words it: the agent phrasing ("生成一份简报"), not the
 * in-conversation one ("昨天这段对话里的进展") the dock panel's dialog fills in.
 */
const DAILY_AGENT_PROMPT = "每个工作日早上 8 点生成一份简报：昨天的进展与今天的待办";

test("Create with AI › Agent schedules: the tab's AI half opens this surface's dialog with agent-phrased suggestions, and the exit seeds a prompt naming THIS agent, unsent", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "scheduleaiadd");
  await seedAgent(page, projectId, TASK_AGENT);
  await page.goto(`/agents/${TASK_AGENT}?tab=schedules`);

  // The empty table says so and offers the everyday schedules; each of those rows opens the same
  // dialog with its prompt already in the box.
  await expect(page.getByText("尚未配置定时任务", { exact: true })).toBeVisible();
  await expect(page.getByText("建议", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^每日简报/ })).toHaveCount(1);

  const { ai, manual } = createPair(page);
  await expect(ai).toHaveCount(1);
  await expect(ai).toBeEnabled();
  await expect(manual).toBeEnabled();
  await ai.click();
  const dialog = page.getByRole("dialog", { name: "用 AI 创建定时任务" });
  await expect(dialog).toBeVisible();

  // This surface's words, not the kit's bare defaults: its description says the task is created
  // for this Agent in a new conversation, and the lead line names the Project's default Agent as
  // the one doing the work. No agent picker: the doer is the default one, the target is this tab.
  await expect(
    dialog.getByText("描述要安排的事，智能体会在新对话里为该 Agent 创建它，并确认设定的时间。", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    dialog.getByText("将由「General Agent」在新对话中完成", { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByLabel("执行的智能体")).toHaveCount(0);
  const box = dialog.getByRole("textbox", { name: "提示词" });
  await expect(box).toHaveAttribute("placeholder", "描述你想要什么，越具体越好");
  await expect(box).toHaveValue("");
  const exit = dialog.getByRole("button", { name: "在新对话中编辑" });
  await expect(exit).toBeDisabled();

  // Whitespace is not a prompt.
  await box.fill("   ");
  await expect(exit).toBeDisabled();

  // The four suggestions are this surface's, with the agent phrasing; none of the other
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
  await expect(box).toHaveValue(DAILY_AGENT_PROMPT);
  await expect(example).toHaveAttribute("aria-pressed", "true");
  await expect(exit).toBeEnabled();
  await box.fill("每个工作日早上 9 点给我一份简报。");
  await expect(example).toHaveAttribute("aria-pressed", "false");

  // Closing the dialog and opening it again starts from an empty box — a draft is not kept, so
  // the prompt that goes out is always one the reader just wrote or picked.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  // The two halves of the pair do not cross: the manual one opens the form, not this dialog.
  await manual.click();
  const form = page.getByRole("dialog", { name: "新建定时任务" });
  await expect(form).toBeVisible();
  await form.getByRole("button", { name: "取消", exact: true }).click();
  await expect(form).toHaveCount(0);

  // A suggestion row on the empty table opens the dialog with that prompt already in the box —
  // the seeded draft is the agent phrasing, and its example is marked as the source.
  await page.getByRole("button", { name: /^每日简报/ }).click();
  const reopened = page.getByRole("dialog", { name: "用 AI 创建定时任务" });
  await expect(reopened).toBeVisible();
  const reopenedBox = reopened.getByRole("textbox", { name: "提示词" });
  await expect(reopenedBox).toHaveValue(DAILY_AGENT_PROMPT);
  await expect(reopened.getByRole("button", { name: /^每日简报/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The fold previews exactly what the exit hands over — the draft, one blank line, then the
  // schedule tail: THIS agent's id as `--agent-id`, the CLI form, and the file form as the other
  // route. The executing agent must not be named as the target.
  await reopened.getByRole("button", { name: "完整提示词" }).click();
  const preview = reopened.locator("pre").first();
  await expect(preview).toBeVisible();
  const composed = await preview.textContent();
  expect(composed).toMatch(/^每个工作日早上 8 点生成一份简报[^\n]*\n\n/);
  expect(composed).toContain(`请为 Agent「${TASK_AGENT}」创建这个定时任务。`);
  expect(composed).toContain(`penguin schedule add <名称> --agent-id ${TASK_AGENT}`);
  expect(composed).toContain("--period <30m | 12h | 7d>");
  expect(composed).toContain("--end-at <ISO 8601>");
  expect(composed).toContain("agent_state/schedule/");
  // The page must not have fed the tail the executing agent's id, nor another surface's tail.
  expect(composed).not.toContain("default_agent");
  expect(composed).not.toContain("绑定到本对话");
  expect(composed).not.toContain("penguin config vault set");
  expect(composed).not.toContain("penguin config model add");
  expect(composed).not.toContain("agent-initialization");
  await reopened.getByRole("button", { name: "复制提示词", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(composed);

  // The one exit never sends, and never writes anything: it opens the new conversation with that
  // exact text in the composer, and the work starts only when someone presses Send there.
  const writes = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`);
  });
  await exit.click();
  await expect(page).toHaveURL(/\/chat\/new$/);
  await expect(page.locator("textarea").first()).toHaveValue(composed);
  expect(writes).toEqual([]);
});

test("Create with AI › Agent schedules: a member may read and ask, so the AI half is there but the manual half and the row actions are not", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "schedmapowner");
  await seedAgent(page, projectId, TASK_AGENT);
  // One armed future task, so the member's table has a row whose actions the gate must hide.
  // The leftover of an earlier run of this file alone is dropped first: the data root is shared.
  const base = `${BASE}/api/projects/${projectId}/agents/${TASK_AGENT}/schedules`;
  await page.request.delete(`${base}/member_probe`);
  const seeded = await page.request.post(base, {
    data: {
      name: "member_probe",
      prompt: "member read probe",
      enabled: true,
      startAt: new Date(Date.now() + 86_400_000).toISOString(),
    },
  });
  expect(seeded.status(), "seed task").toBe(201);

  const member = "schedmapmember";
  await provisionUser(member, P);
  const added = await page.request.post(`${BASE}/api/projects/${projectId}/members`, {
    data: { userId: member },
  });
  expect([201, 409], "add member").toContain(added.status());

  // The member's own session, once the membership is in place.
  await login(page.request, member, P);
  await page.goto(`/agents/${TASK_AGENT}?tab=schedules`);

  // The task reads, and nothing on the row offers to flip, edit or delete it.
  await expect(page.getByRole("row", { name: /member_probe/ })).toBeVisible();
  for (const label of ["启用", "停用", "编辑", "删除"]) {
    await expect(page.getByRole("button", { name: label, exact: true })).toHaveCount(0);
  }

  // Asking the agent is a message rather than a write, so the AI half stays; the manual half
  // opens a form that writes the file, so it is gone.
  const { ai, manual } = createPair(page);
  await expect(ai).toHaveCount(1);
  await expect(ai).toBeEnabled();
  await expect(manual).toHaveCount(0);

  // The prompt a member hands over still names this Agent as the task's target — the tail is the
  // tab's, not a role's.
  await ai.click();
  const dialog = page.getByRole("dialog", { name: "用 AI 创建定时任务" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /^每周回顾/ }).click();
  await dialog.getByRole("button", { name: "完整提示词" }).click();
  const preview = dialog.locator("pre").first();
  await expect(preview).toBeVisible();
  const composed = await preview.textContent();
  expect(composed).toContain(`请为 Agent「${TASK_AGENT}」创建这个定时任务。`);
  expect(composed).toContain(`--agent-id ${TASK_AGENT}`);
  expect(composed).not.toContain("default_agent");
});
