/**
 * The Benchmark page's "Use" dialog, end to end: both tabs gather their parameters and the
 * assembled prompt beside them follows every one of them; the missing-skill hint follows the
 * Agent picked to carry the work out; a number out of range refuses under its own field and
 * takes the single exit away with it; and that exit lands on a new draft with the prompt in the
 * composer, the Skills preselected, and nothing sent.
 *
 * What was untested is this whole trip. The dialog's pieces have unit tests (the prompt tails,
 * the target-score rule, the parameter bounds), and the create form has its own spec — but no
 * test pressed "Use" on a Benchmark, and that button is the only way a Benchmark reaches an
 * Agent. The create spec stops at "no evaluations yet"; everything after that starts here.
 *
 * Both tests seed the Benchmark and the two Agents through the API: what is measured is the
 * dialog, not the forms that make its inputs.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";
const EVALUATOR = "use_evaluator";
const PLAIN = "use_plain";

/** A Benchmark id no earlier run of this file holds: the data root is shared between runs. */
const fresh = (prefix) => `${prefix}-${Date.now().toString(36)}`;

/**
 * Provision the user, give the Project a model (the onboarding overlay covers the page without
 * one), seed one Benchmark, and create the two Agents the evaluator pick is measured with:
 * `EVALUATOR` carries the `agent-tuning` library plugin (and with it `agent-evaluation`), `PLAIN`
 * carries nothing. Both are reused on a rerun (409 is the already-exists answer).
 */
async function projectWithBenchmark(page, user) {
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

  for (const [agentId, plugins] of [
    [EVALUATOR, ["agent-tuning"]],
    [PLAIN, []],
  ]) {
    const created = await page.request.post(`${BASE}/api/projects/${projectId}/agents`, {
      data: { agentId, plugins },
    });
    expect([201, 409], `seed agent ${agentId}`).toContain(created.status());
  }

  const id = fresh("probe");
  const title = `探针基准 ${id}`;
  const base = `${BASE}/api/projects/${projectId}/benchmarks`;
  await page.request.delete(`${base}/${id}`);
  const created = await page.request.post(base, {
    data: {
      id,
      title,
      runs: 1,
      cases: [
        {
          id: "CASE-1",
          title: "第一题",
          statement: "写一段说明。",
          rubric: "- 100 分：说明了重点。",
        },
      ],
    },
  });
  expect(created.status(), "seed the Benchmark").toBe(201);
  return { projectId, id, title };
}

/** The Benchmark's own page is where the dialog opens from; its header carries the one button. */
async function openUse(page, { id, title }) {
  await page.goto(`/benchmark/${id}`);
  await page.getByRole("button", { name: "使用", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(`使用：${title}`)).toBeVisible();
  return dialog;
}

/** The dialog's custom-drawn Selects: 0 is the tested Agent, 1 the one carrying the work out. */
const picker = (dialog, index) => dialog.locator('button[aria-haspopup="listbox"]').nth(index);

/** Pick an Agent in one of those Selects by its id (the display name of a seeded Agent is its id). */
async function pickAgent(page, dialog, index, agentId) {
  await picker(dialog, index).click();
  await page.getByRole("listbox").getByRole("option", { name: agentId, exact: true }).click();
}

/** What the dialog says will be sent. */
const prompt = (dialog) => dialog.locator("pre").first();

/** Every POST the page sends while a step runs — the exit must contribute none of its own. */
function watchPosts(page) {
  const posts = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  return posts;
}

test("Use › Evaluate: the prompt follows the parameters, the missing-skill hint follows the Agent, and the exit opens an unsent draft", async ({
  page,
}) => {
  const seeded = await projectWithBenchmark(page, "useevaluator");
  const dialog = await openUse(page, seeded);

  // The Evaluate tab is the one it opens on, describing what pressing the exit will set in motion.
  await expect(
    dialog.getByText("AI 会把被测智能体放到这套 Benchmark 上跑完整的 Case × runs 矩阵", {
      exact: false,
    }),
  ).toBeVisible();
  // The tested Agent defaults to the Project's own; the prompt names it and the Benchmark.
  await expect(prompt(dialog)).toContainText(`benchmark_id：\`${seeded.id}\``);
  await expect(prompt(dialog)).toContainText("test_agent_id：`default_agent`");
  await expect(prompt(dialog)).toContainText("runs：`1`");

  // No Skill warning about the Project's own default Agent: it is the Agent the dialog offers
  // and the hint only speaks for what it can prove.
  // An Agent with nothing installed is warned about, by name and with the way out.
  await pickAgent(page, dialog, 1, PLAIN);
  await expect(
    dialog.getByText("该智能体没有安装 agent-evaluation 技能", { exact: false }),
  ).toBeVisible();
  // The Agent that carries the plugin carries the Skill: the same pick, the hint gone.
  await pickAgent(page, dialog, 1, EVALUATOR);
  await expect(
    dialog.getByText("该智能体没有安装 agent-evaluation 技能", { exact: false }),
  ).toHaveCount(0);

  // A run count the contract cannot express refuses under its field and takes the exit away.
  const runs = dialog.getByLabel(/^每题运行次数/);
  const exit = dialog.getByRole("button", { name: "在新对话中编辑" });
  await runs.fill("0");
  await expect(dialog.getByText("必须是 1–1000 的整数", { exact: true })).toBeVisible();
  await expect(exit).toBeDisabled();
  // A number back in range clears the refusal, and the prompt is rebuilt on it.
  await runs.fill("2");
  await expect(dialog.getByText("必须是 1–1000 的整数", { exact: true })).toHaveCount(0);
  await expect(exit).toBeEnabled();
  await expect(prompt(dialog)).toContainText("runs：`2`");

  // The note is the reader's own words in front of the fixed tail, not a replacement for it.
  await dialog.getByLabel(/^说明/).fill("探针说明：确认预填。");
  await expect(prompt(dialog)).toContainText("探针说明：确认预填。");
  await expect(prompt(dialog)).toContainText("请使用 `agent-evaluation` Skill");

  // The one exit never sends: it opens the new conversation with the prompt in the composer and
  // the evaluator's Skill preselected, and the work starts only when someone presses Send.
  const posts = watchPosts(page);
  await exit.click();
  await expect(page).toHaveURL(/\/chat\/new$/);
  const composer = page.locator("textarea").first();
  await expect(composer).toHaveValue(/^探针说明：确认预填。/);
  await expect(composer).toHaveValue(new RegExp(`benchmark_id：\`${seeded.id}\``));
  // The evaluator's Skill rides the composer as a chip, so the sent body opens with its
  // `[use_skills]` block rather than making the model find the Skill for itself.
  await expect(
    page.getByRole("button", { name: "移除技能 agent-evaluation", exact: true }),
  ).toBeVisible();
  expect(posts.filter((url) => url.includes("/tasks"))).toHaveLength(0);
});

test("Use › Optimize: no baseline is said plainly, each bound refuses under itself, and the tail names the target and the round limit", async ({
  page,
}) => {
  const seeded = await projectWithBenchmark(page, "useoptimizer");
  const dialog = await openUse(page, seeded);

  // The Optimize tab compares against a baseline; with no evaluation at all there is none, and
  // the dialog says so instead of opening on a number that has nothing to compare to.
  await dialog.getByRole("button", { name: "优化", exact: true }).click();
  await expect(
    dialog.getByText("所选被测智能体在这套 Benchmark 上还没有基线分", { exact: false }),
  ).toBeVisible();
  await expect(prompt(dialog)).toContainText("请使用 `agent-optimization` Skill");
  // The Benchmark's own runs, the fixed three rounds, and the 80-point target of no baseline.
  await expect(dialog.getByLabel(/^每题运行次数/)).toHaveValue("1");
  await expect(dialog.getByLabel(/^最多轮数/)).toHaveValue("3");
  await expect(dialog.getByLabel(/^目标分数/)).toHaveValue("80");

  const exit = dialog.getByRole("button", { name: "在新对话中编辑" });
  // Each field answers for itself: the round limit is not a run count and a score is not
  // unbounded, and the two sentences sit under the fields they answer.
  await dialog.getByLabel(/^最多轮数/).fill("0");
  await expect(dialog.getByText("必须是 1–1000 的整数", { exact: true })).toBeVisible();
  await expect(exit).toBeDisabled();
  await dialog.getByLabel(/^目标分数/).fill("101");
  await expect(dialog.getByText("必须是 1–100 的整数", { exact: true })).toBeVisible();
  await expect(exit).toBeDisabled();

  // Back in range both sentences go and the prompt carries the chosen target and limit.
  await dialog.getByLabel(/^最多轮数/).fill("3");
  await dialog.getByLabel(/^目标分数/).fill("85");
  await expect(dialog.getByText("必须是 1–1000 的整数", { exact: true })).toHaveCount(0);
  await expect(dialog.getByText("必须是 1–100 的整数", { exact: true })).toHaveCount(0);
  await expect(exit).toBeEnabled();
  await expect(prompt(dialog)).toContainText(`benchmark_id：\`${seeded.id}\``);
  await expect(prompt(dialog)).toContainText("desired_score：`>=85`");
  await expect(prompt(dialog)).toContainText("candidate_round_limit：`3`");
  await expect(prompt(dialog)).toContainText("runs：`1`");

  // The exit preselects both Skills the Optimize tab rests on, and sends nothing.
  await exit.click();
  await expect(page).toHaveURL(/\/chat\/new$/);
  await expect(
    page.getByRole("button", { name: "移除技能 agent-evaluation", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "移除技能 agent-optimization", exact: true }),
  ).toBeVisible();
  await expect(page.locator("textarea").first()).toHaveValue(/agent-optimization/);
});
