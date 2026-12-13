/**
 * One Benchmark's own page, end to end: the cases read off disk each open their two materials in
 * the shared read-only file browser, and the scoreboard's evaluations are listed and open in a
 * dialog of their own.
 *
 * The Evaluation Center's other chains already have specs — the manual create form, its delete
 * refusal, and the Use dialog that hands a Benchmark to an agent. What none of them touched is
 * the page that answers "what is in this question bank, and how did it go": the case list and the
 * files behind each case, the evaluation table, and the per-case scores with every Run's Session.
 * Every number on that page is one the scoreboard stores, printed as stored; a wrong column or a
 * dropped Run would have nothing to turn red.
 *
 * The evaluation record is written into the data root's scoreboard by hand rather than produced
 * by a real run: what this file measures is the reading side, and an evaluation is a file the
 * Skills append to, not something the App creates.
 */
import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** A name no earlier run of this file holds: the data root is shared between runs. */
const fresh = (prefix) => `${prefix}-${Date.now().toString(36)}`;

/** The page prints a stored instant the way `formatDateTime` does: local `YYYY-MM-DD HH:mm`. */
function localStamp(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Provision the user, give the Project a model (the onboarding overlay covers the page without
 * one), and create a two-case Benchmark the way the create form does.
 */
async function seedBenchmark(page, user) {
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

  const id = fresh("detail");
  const title = `探针详情 ${id}`;
  const created = await page.request.post(`${BASE}/api/projects/${projectId}/benchmarks`, {
    data: {
      id,
      title,
      description: "这一页要看的是题目、材料与评估记录。",
      runs: 2,
      cases: [
        {
          id: "CASE-001-first",
          title: "第一题",
          statement: "写一段说明。",
          rubric: "- 100 分：说明了重点。",
        },
        {
          id: "CASE-002-second",
          title: "第二题",
          statement: "再写一段。",
          rubric: "- 50 分：写了两句。",
        },
      ],
    },
  });
  expect(created.status(), "seed the Benchmark").toBe(201);

  const dir = path.join(process.env.ADELIE_HOME, projectId, "benchmarks", id);
  // A file below the rubric's own README, so the tree has one row that is not the top of a
  // material: the second level of a material lists only when it is opened.
  await fs.writeFile(
    path.join(dir, "CASE-001-first", "rubric", "weights.md"),
    "权重：重点 100。\n",
    "utf8",
  );
  return { projectId, id, title, dir };
}

/** One evaluation, in the format the Skills append to `scoreboard.yaml`. */
const EVALUATION_TIME = "2026-12-02T09:30:00.000Z";

async function seedEvaluation(dir) {
  await fs.writeFile(
    path.join(dir, "scoreboard.yaml"),
    JSON.stringify(
      {
        evaluations: [
          {
            time: EVALUATION_TIME,
            agent_id: "default_agent",
            summary_title: "基线",
            summary: "第一次跑，说明分数来源。",
            model_id: "claude-4-8",
            provider: "custom",
            thinking_level: "medium",
            score: 62.5,
            version: 3,
            cost: 0.0123,
            duration_ms: 125000,
            cases: [
              {
                case: "CASE-001-first",
                score: 75,
                cost: 0.007,
                duration_ms: 70000,
                runs: [
                  { score: 80, cost: 0.004, duration_ms: 40000, session_id: "session-a" },
                  { score: 70, cost: 0.003, duration_ms: 30000, session_id: "session-b" },
                ],
              },
              {
                case: "CASE-002-second",
                score: 50,
                cost: 0.0053,
                duration_ms: 55000,
                runs: [{ score: 50, cost: 0.0053, duration_ms: 55000, session_id: "session-c" }],
              },
            ],
          },
        ],
      },
      null,
      2,
    ),
    "utf8",
  );
}

test("a Benchmark's cases each open their two materials, and the rubric says the agent never sees it", async ({
  page,
}) => {
  const { id, title } = await seedBenchmark(page, `r397cases${Date.now().toString(36)}`);
  await page.goto(`/benchmark/${id}`);

  // The page's own header: the name, the directory the files live in, and what the config says.
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText(`benchmarks/${id}`, { exact: true })).toBeVisible();
  await expect(page.getByText("2 题 · 每题 2 次运行")).toBeVisible();
  // The manifest the create route wrote: the copy's date version and the origin it came from.
  await expect(page.getByText(/版本 \d{4}\.\d{2}\.\d{2}\.\d+ · 手动创建/)).toBeVisible();
  await expect(page.getByText("这一页要看的是题目、材料与评估记录。")).toBeVisible();

  // Each case is one row, named by the title its statement's heading carries and by the
  // directory id an evaluation reports it as.
  const firstRow = page.getByRole("button").filter({ hasText: "CASE-001-first" });
  await expect(firstRow).toHaveCount(1);
  await expect(firstRow).toContainText("第一题");
  await expect(firstRow).toContainText("查看详情");
  await expect(page.getByRole("button").filter({ hasText: "CASE-002-second" })).toContainText(
    "第二题",
  );

  await firstRow.click();
  const dialog = page.getByRole("dialog", { name: "第一题" });
  await expect(dialog).toBeVisible();

  // Both materials are open from the start, and the rubric is marked as the one the tested agent
  // is never given — the tree says it where the folder is.
  const rows = dialog.getByRole("treeitem");
  await expect(rows.filter({ hasText: "任务材料" })).toHaveAttribute("aria-expanded", "true");
  await expect(rows.filter({ hasText: "评分标准" })).toHaveAttribute("aria-expanded", "true");
  await expect(dialog.getByText("被测 Agent 不可见")).toBeVisible();
  await expect(rows.filter({ hasText: "weights.md" })).toBeVisible();

  // The statement's README opens by itself: the dialog lands on what the case is about, heading
  // and all, without a click.
  await expect(dialog.getByText("任务材料 / README.md")).toBeVisible();
  await expect(dialog.getByText("写一段说明。")).toBeVisible();

  // The other material reads the same way, and the row below it too.
  await rows.filter({ hasText: "README.md" }).nth(1).click();
  await expect(dialog.getByText("评分标准 / README.md")).toBeVisible();
  await expect(dialog.getByText("100 分：说明了重点。")).toBeVisible();

  await rows.filter({ hasText: "weights.md" }).click();
  await expect(dialog.getByText("评分标准 / weights.md")).toBeVisible();
  await expect(dialog.getByText("权重：重点 100。")).toBeVisible();

  // Escape closes the dialog, and the page is where it was.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("the scoreboard's evaluation is on the page and opens in a dialog of its own", async ({
  page,
}) => {
  const { id, title, dir } = await seedBenchmark(page, `r397scores${Date.now().toString(36)}`);
  await seedEvaluation(dir);
  await page.goto(`/benchmark/${id}`);

  const stamp = localStamp(EVALUATION_TIME);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  // The trend is drawn by the same score scale the table prints: one point, on 0..100.
  await expect(page.getByText("分数随时间变化")).toBeVisible();

  // The table's columns are the runtime and the three stored numbers, in that order.
  const row = page.getByRole("row").filter({ hasText: "default_agent" });
  await expect(row).toContainText(stamp);
  await expect(row).toContainText("v3");
  await expect(row).toContainText("claude-4-8");
  await expect(row).toContainText("medium");
  await expect(row).toContainText("62.5");
  await expect(row).toContainText("¥0.0861");
  await expect(row).toContainText("2m5s");

  // The row opens the record: what the row summarized, plus the summary and every case's score.
  await page.getByRole("button", { name: stamp }).click();
  const dialog = page.getByRole("dialog", { name: `评估 · ${stamp}` });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("default_agent · claude-4-8 · medium");
  await expect(dialog).toContainText("v3");
  for (const text of ["62.5", "¥0.0861", "2m5s"]) await expect(dialog).toContainText(text);
  await expect(dialog.getByText("基线")).toBeVisible();
  await expect(dialog.getByText("第一次跑，说明分数来源。")).toBeVisible();

  // Per-case rows carry the stored averages, named by the same titles the page's case list uses.
  const first = dialog.getByRole("row").filter({ hasText: "CASE-001-first" });
  await expect(first).toContainText("第一题");
  await expect(first).toContainText("75");
  await expect(first).toContainText("¥0.0490");
  await expect(first).toContainText("1m10s");
  const second = dialog.getByRole("row").filter({ hasText: "CASE-002-second" });
  await expect(second).toContainText("第二题");
  await expect(second).toContainText("50");
  await expect(second).toContainText("¥0.0371");
  await expect(second).toContainText("55s");

  // Expanding a case shows every Run with the Session it ran in — the id is what ties a score to
  // the Trace a reader opens next.
  await expect(dialog.getByText("运行 #1")).toHaveCount(0);
  await first.click();
  await expect(dialog.getByText("运行 #1")).toBeVisible();
  await expect(dialog.getByText("运行 #2")).toBeVisible();
  await expect(dialog.getByText("session-a")).toBeVisible();
  await expect(dialog.getByText("session-b")).toBeVisible();
  await expect(dialog.getByText("¥0.0280")).toBeVisible();
  await expect(dialog.getByText("¥0.0210")).toBeVisible();

  // A case's title opens its materials on top of the record, and Escape peels the layers apart:
  // the case first, the evaluation second.
  await dialog.getByRole("button", { name: "第一题" }).click();
  const caseDialog = page.getByRole("dialog", { name: "第一题" });
  await expect(caseDialog).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(caseDialog).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});
