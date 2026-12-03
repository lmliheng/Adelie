/**
 * The "Create with AI" entry on the Models page, end to end: the pair in the page header
 * ("用 AI 创建" beside "手动创建"), the dialog that pair's AI half opens — with this surface's
 * own words rather than the Agents page's — the example cards that fill the box, the fold that
 * previews the composed prompt (the draft plus the penguin-config tail naming this Project) and
 * copies it, and the single exit that lands exactly that text in a new conversation's composer,
 * unsent.
 *
 * What was untested is this trip on this page. The kit behind it is shared with the Agents page,
 * whose trip `ai-create-to-draft.spec.mjs` pins, and a shared kit is exactly where a surface
 * gets the wrong words: the Models header hands the dialog its own title, lead, placeholder,
 * four model examples and a tail that reads the Project's id and ends in
 * `penguin config model list`. If the page had fallen back to the kit's agent-shaped defaults,
 * or built the tail from another Project's id, the agent would configure the wrong thing and
 * nothing would go red.
 *
 * The second test pins the reason this surface keeps the AI half of the pair live while
 * "手动创建" greys out: that button opens a form which reads the table, so with the table's read
 * refused there is nothing to open on — while the conversation the prompt seeds is often what
 * repairs the configuration the failed load was reading. It also keeps the two halves of the
 * pair on their own dialogs once the table reads again.
 *
 * The Project's model is seeded through the API: without it the onboarding overlay covers the app.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The models table's read, refused at the network edge for the second test. */
const TABLE_READ = "**/api/projects/*/models";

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

/** The pair in the page header, by their own labels — the kit's defaults on this surface. */
function createPair(page) {
  return {
    ai: page.getByRole("button", { name: "用 AI 创建", exact: true }),
    manual: page.getByRole("button", { name: "手动创建", exact: true }),
  };
}

/** One example, matched by the label it is drawn with (the description is a second line). */
const OLLAMA = {
  label: /^本机 Ollama/,
  prompt: "把本机 Ollama（http://localhost:11434）上已有的模型加为一个 ollama 分组。",
};

test("Create with AI › Models: the header's AI half opens this page's dialog, and the exit seeds the model-config prompt unsent", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "modelaiadd");
  await page.goto("/models");

  const { ai, manual } = createPair(page);
  await expect(ai).toBeEnabled();
  await expect(manual).toBeEnabled();
  await ai.click();
  const dialog = page.getByRole("dialog", { name: "让 AI 添加模型分组" });
  await expect(dialog).toBeVisible();

  // This surface's words, not the kit's agent-shaped ones: its title (above), its lead, its
  // prompt box's placeholder, and its four model examples.
  await expect(
    dialog.getByText(
      "把模型列表页的链接或服务信息交给智能体，它会用 penguin config 命令把这些模型加为一个分组。能直接列出模型的 OpenAI 兼容端点，用「新增分组 → 导入模型」更快。",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    dialog.getByText("将由「General Agent」在新对话中完成", { exact: true }),
  ).toBeVisible();
  const box = dialog.getByRole("textbox", { name: "提示词" });
  await expect(box).toHaveAttribute(
    "placeholder",
    "粘贴模型列表页的 URL，或描述要接入的服务（网关地址、鉴权方式、模型 id）…",
  );
  await expect(box).toHaveValue("");
  const exit = dialog.getByRole("button", { name: "在新对话中编辑" });
  await expect(exit).toBeDisabled();

  // Whitespace is not a prompt.
  await box.fill("   ");
  await expect(exit).toBeDisabled();

  // The examples are the model ones, and none of the Agents page's; one fills the box and marks
  // itself as the source, and the first edit takes the mark off.
  await expect(dialog.getByText("试试这些示例", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^OpenRouter 热门模型/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^自建 vLLM 服务/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^DeepSeek 官方模型/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^随记智能体/ })).toHaveCount(0);
  const example = dialog.getByRole("button", { name: OLLAMA.label });
  await example.click();
  await expect(box).toHaveValue(OLLAMA.prompt);
  await expect(example).toHaveAttribute("aria-pressed", "true");
  await expect(exit).toBeEnabled();
  await box.fill("接入我自建的 vLLM 服务 http://10.0.0.5:8000/v1，模型 id 为 qwen3-32b。");
  await expect(example).toHaveAttribute("aria-pressed", "false");

  // The fold previews exactly what the exit hands over — the draft, one blank line, then the
  // penguin-config tail: this Project's id, one `model add` per model, the final `model list`.
  await dialog.getByRole("button", { name: "完整提示词" }).click();
  const preview = dialog.locator("pre").first();
  await expect(preview).toBeVisible();
  const composed = await preview.textContent();
  expect(composed).toMatch(/^接入我自建的 vLLM 服务 http:\/\/10\.0\.0\.5:8000\/v1[^\n]*\n\n/);
  expect(composed).toContain("请使用 penguin-config 技能完成上面的配置：");
  expect(composed).toContain("penguin config model add --provider <分组名>");
  expect(composed).toContain(`--project-id ${projectId} --root <数据根目录>`);
  expect(composed).toContain(`penguin config model list --project-id ${projectId}`);
  // The Agents page's skill tail belongs to that surface, not this one.
  expect(composed).not.toContain("agent-initialization");
  await dialog.getByRole("button", { name: "复制提示词", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(composed);

  // The one exit never sends, and never writes anything: it opens the new conversation with
  // that exact text in the composer, and the work starts only when someone presses Send there.
  const writes = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`);
  });
  await exit.click();
  await expect(page).toHaveURL(/\/chat\/new$/);
  await expect(page.locator("textarea").first()).toHaveValue(composed);
  expect(writes).toEqual([]);
});

test("Create with AI › Models: a failed table read greys the manual half and keeps the AI half live, and each half opens its own dialog", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "modelaiaddread");

  // The table's read is refused: the page has no rows, so the manual path has no form to open.
  await page.route(TABLE_READ, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "models_store_closed", message: "models store is closed" },
      }),
    });
  });
  await page.goto("/models");

  const { ai, manual } = createPair(page);
  await expect(manual).toBeDisabled();
  await expect(ai).toBeEnabled();

  // The live half still composes the whole prompt for this Project, and its exit still lands.
  await ai.click();
  const dialog = page.getByRole("dialog", { name: "让 AI 添加模型分组" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: OLLAMA.label }).click();
  await dialog.getByRole("button", { name: "完整提示词" }).click();
  const composed = await dialog.locator("pre").first().textContent();
  expect(composed).toContain(`--project-id ${projectId}`);
  await dialog.getByRole("button", { name: "在新对话中编辑" }).click();
  await expect(page).toHaveURL(/\/chat\/new$/);
  await expect(page.locator("textarea").first()).toHaveValue(composed);

  // With the table back, both halves are live and each opens its own dialog: the hand one the
  // group form, the wand one this prompt dialog.
  await page.unroute(TABLE_READ);
  await page.goto("/models");
  await expect(manual).toBeEnabled();
  await manual.click();
  await expect(page.getByRole("dialog", { name: "新增分组" })).toBeVisible();
  await page
    .getByRole("dialog", { name: "新增分组" })
    .getByRole("button", { name: "取消", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await ai.click();
  await expect(page.getByRole("dialog", { name: "让 AI 添加模型分组" })).toBeVisible();
});
