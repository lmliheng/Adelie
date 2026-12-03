/**
 * The Evaluation Center's manual-create form, end to end: the two client-side refusals land
 * under their own fields and send nothing, a filled-in field drops its own refusal, a created
 * Benchmark opens its own page (cases, directory, "no evaluations yet"), the way back lists it
 * as unevaluated, and an id the server already holds is refused in the id field rather than as
 * a toast.
 *
 * The clearing half is a regression this file was written against: a submit of the empty form
 * left `此项必填` (and `aria-invalid`) under every field it named, and filling the field did not
 * take the sentence away — a form that was complete still read "required" under six answers
 * until it was submitted again. The form now drops each field's refusal when that field is
 * edited (the id's `SemanticIdField` already did).
 *
 * Everything below is measured on the real form, the real server and the real list: the form's
 * validation functions have unit tests, and the delete spec seeds its Benchmarks by hand — what
 * was untested is the trip from filling the form to standing on the new Benchmark's page.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** A name no earlier run of this file holds: the data root is shared between runs. */
const fresh = (prefix) => `${prefix}-${Date.now().toString(36)}`;

/**
 * Provision the user, give the Project a model (the onboarding overlay covers the page without
 * one), and hand back the Project id the Benchmarks live under.
 */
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
  return { projectId, base: `${BASE}/api/projects/${projectId}/benchmarks` };
}

/** The header's create pair: "手动创建" is the owner's entry into the form this file measures. */
async function openForm(page) {
  await page.goto("/benchmark");
  await page.getByRole("button", { name: "手动创建" }).click();
  const dialog = page.getByRole("dialog", { name: "手动创建 Benchmark" });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** One case: its slug, title, statement and rubric, all four required. */
async function fillCase(dialog, { slug, title, statement, rubric }) {
  await dialog.getByLabel(/^目录名后缀/).fill(slug);
  await dialog.getByLabel(/^题目标题/).fill(title);
  await dialog.getByLabel(/^题干/).fill(statement);
  await dialog.getByLabel(/^评分细则/).fill(rubric);
}

/** No request may reach the server while the form refuses what it refused. */
function watchCreates(page, base) {
  const posts = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url() === base) posts.push(request.url());
  });
  return posts;
}

test("a created Benchmark opens its own page and comes back listed as unevaluated", async ({
  page,
}) => {
  const { base } = await projectWithModel(page, `r395create${Date.now().toString(36)}`);
  const id = fresh("probe");
  const title = `探针 ${id}`;
  const posts = watchCreates(page, base);

  const dialog = await openForm(page);

  // Submitting an empty form answers in the form, under each field that needs an answer, and
  // asks the server nothing — a Benchmark with empty cases must not exist even briefly.
  await dialog.getByRole("button", { name: "创建 Benchmark" }).click();
  await expect(dialog.getByText("此项必填").first()).toBeVisible();
  expect(posts).toHaveLength(0);
  // The id is the id, not the title: the server would refuse a name it cannot use as a directory.
  await expect(dialog.getByText("此项必填")).toHaveCount(6);

  await dialog.getByLabel(/^标题/).fill(title);
  await expect(dialog.getByText("此项必填")).toHaveCount(5);
  await dialog.getByLabel(/^Benchmark id/).fill(id);
  await fillCase(dialog, {
    slug: "first",
    title: "第一题",
    statement: "写一段说明。",
    rubric: "- 100 分：说明了重点。",
  });

  // Editing a field clears its own refusal: a filled form shows no "此项必填" anywhere.
  await expect(dialog.getByText("此项必填")).toHaveCount(0);

  await dialog.getByRole("button", { name: "创建 Benchmark" }).click();

  // The form's job ends by opening what it made, not by leaving a card the reader has to find.
  await expect(page).toHaveURL(new RegExp(`/benchmark/${id}$`));
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText(`benchmarks/${id}`, { exact: true })).toBeVisible();
  await expect(page.getByText("1 题 · 每题 1 次运行")).toBeVisible();
  // The case is listed by its directory id, which is what the evaluation will report it as.
  await expect(page.getByText("第一题")).toBeVisible();
  await expect(page.getByText("CASE-001-first")).toBeVisible();
  await expect(page.getByText("暂无评估记录")).toBeVisible();

  // The way back is the list, and the new Benchmark is on it — unevaluated, not scored zero.
  await page.getByRole("button", { name: "返回列表" }).click();
  await expect(page).toHaveURL(/\/benchmark$/);
  const card = page
    .locator("div")
    .filter({ has: page.getByText(title, { exact: true }) })
    .filter({ has: page.getByRole("button", { name: "使用" }) })
    .last();
  await expect(card).toBeVisible();
  await expect(card.getByText("1 题")).toBeVisible();
  await expect(card.getByText("每题 1 次运行")).toBeVisible();
  await expect(card.getByText("尚未评测")).toBeVisible();
});

test("an id the Project already holds is refused in the id field, and another id then lands", async ({
  page,
}) => {
  const { base } = await projectWithModel(page, `r395dup${Date.now().toString(36)}`);
  const taken = fresh("taken");
  const seeded = await page.request.post(base, {
    data: {
      id: taken,
      title: `已存在 ${taken}`,
      runs: 1,
      cases: [
        {
          id: "CASE-001-first",
          title: "第一题",
          statement: "写一段说明。",
          rubric: "- 100 分：说明了重点。",
        },
      ],
    },
  });
  expect(seeded.status(), "seed the taken id").toBe(201);

  const dialog = await openForm(page);
  const replacement = fresh("free");
  await dialog.getByLabel(/^标题/).fill(`另一个 ${replacement}`);
  await dialog.getByLabel(/^Benchmark id/).fill(taken);
  await fillCase(dialog, {
    slug: "first",
    title: "第一题",
    statement: "写一段说明。",
    rubric: "- 100 分：说明了重点。",
  });
  await dialog.getByRole("button", { name: "创建 Benchmark" }).click();

  // The server's 409 is the id's, and it belongs to the id field — the form stays open with
  // everything typed still in it, so changing the one wrong field is the whole retry.
  await expect(dialog.getByText("已有同名 Benchmark，请换一个 id")).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/^题目标题/)).toHaveValue("第一题");

  await dialog.getByLabel(/^Benchmark id/).fill(replacement);
  await dialog.getByRole("button", { name: "创建 Benchmark" }).click();
  await expect(page).toHaveURL(new RegExp(`/benchmark/${replacement}$`));
  await expect(page.getByRole("heading", { name: `另一个 ${replacement}` })).toBeVisible();
});
