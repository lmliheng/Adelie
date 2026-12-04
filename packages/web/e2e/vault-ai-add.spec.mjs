/**
 * The "Create with AI" entry on an Agent's Vault tab, end to end: the pair in the tab
 * ("用 AI 创建" beside "手动创建"), the dialog that pair's AI half opens — with this surface's own
 * warning, placeholder and key-name examples — the example cards that fill the box, the fold that
 * previews the composed prompt (the draft plus the penguin-config tail naming the agent whose vault
 * this is AND the Project) and copies it, and the single exit that lands exactly that text in a new
 * conversation's composer, unsent.
 *
 * What was untested is this trip on this surface. The kit behind it is shared with the Agents and
 * Models pages, whose trips `ai-create-to-draft.spec.mjs` and `models-ai-add.spec.mjs` pin, and a
 * shared kit is exactly where a surface gets the wrong words or the wrong ids: the Vault tab hands
 * the dialog its own title, an attention-toned warning (a secret typed into the prompt reaches the
 * provider, the Trace and the agent's own command line), its placeholder, three key-name examples
 * and a tail built from **two** ids — the agent whose vault this is, and the Project. If the page
 * had built that tail from the executing agent (`default_agent`, the one that carries the canned
 * prompts' skills) instead of the vault's owner, the agent would fill the wrong vault and nothing
 * would go red — hence the second Agent seeded here, whose id differs from the default one.
 *
 * The second test pins the pair's gate: adding to a vault is owner-only, so a member's view of the
 * same tab has no pair at all (and no delete buttons), while still reading the table.
 *
 * The Project's model is seeded through the API: without it the onboarding overlay covers the app.
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin, provisionUser, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
const P = "password123";

/** The Agent whose vault the first test configures — deliberately not `default_agent`. */
const VAULT_AGENT = "vaultkeeper";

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

/** One example, matched by the label it is drawn with (the description is a second line). */
const AUDIT = {
  label: /^盘点这个智能体需要的 key/,
  prompt:
    "检查这个智能体已安装的技能需要哪些 API key，先把键名建好，并逐个告诉我用途和申请地址——值我自己在保险柜里填。",
};

const ENDPOINT = {
  label: /^接入一个内部服务/,
  prompt:
    "这个智能体要访问我们内部的 Gitea（https://git.example.com）。把 GITEA_BASE_URL 设为该地址，GITEA_TOKEN 先用占位值创建，并告诉我去哪里签发 token。",
};

/** The warning the examples obey, word for word. */
const WARNING =
  "写进提示词的密钥值会发给模型服务商、写入对话记录（Trace），还会出现在智能体执行的命令里。更稳妥的做法是让 AI 只创建键名并告诉你用途，值在保险柜里手动填写。";

test("Create with AI › Vault: the agent's AI half opens this surface's dialog, and the exit seeds a prompt naming that agent and the Project, unsent", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "vaultaiadd");
  await seedAgent(page, projectId, VAULT_AGENT);
  await page.goto(`/agents/${VAULT_AGENT}?tab=vault`);

  const { ai, manual } = createPair(page);
  await expect(ai).toHaveCount(1);
  await expect(ai).toBeEnabled();
  await expect(manual).toBeEnabled();
  await ai.click();
  const dialog = page.getByRole("dialog", { name: "让 AI 添加密钥" });
  await expect(dialog).toBeVisible();

  // This surface's words, not the kit's defaults: its title (above), its warning — which must be
  // drawn as the warning tone, since that is what makes it read as a caution rather than a hint —
  // and its prompt box's placeholder.
  const warning = dialog.locator('[data-tone="warning"]');
  await expect(warning).toHaveCount(1);
  await expect(warning).toHaveText(WARNING);
  // The work is done by the Project's default Agent, not by the Agent whose vault this is.
  await expect(
    dialog.getByText("将由「General Agent」在新对话中完成", { exact: true }),
  ).toBeVisible();
  const box = dialog.getByRole("textbox", { name: "提示词" });
  await expect(box).toHaveAttribute(
    "placeholder",
    "让它检查这个智能体需要哪些 API key，或说明要建哪些键名…",
  );
  await expect(box).toHaveValue("");
  const exit = dialog.getByRole("button", { name: "在新对话中编辑" });
  await expect(exit).toBeDisabled();

  // Whitespace is not a prompt.
  await box.fill("   ");
  await expect(exit).toBeDisabled();

  // The examples are this surface's three, and none of the other surfaces' are here; one fills the
  // box and marks itself as the source, and the first edit takes the mark off.
  await expect(dialog.getByText("试试这些示例", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^重置一个过期 token/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: ENDPOINT.label })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^随记智能体/ })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /^本机 Ollama/ })).toHaveCount(0);
  const example = dialog.getByRole("button", { name: AUDIT.label });
  await example.click();
  await expect(box).toHaveValue(AUDIT.prompt);
  await expect(example).toHaveAttribute("aria-pressed", "true");
  await expect(exit).toBeEnabled();
  await box.fill("看看这个智能体还缺哪个 key。");
  await expect(example).toHaveAttribute("aria-pressed", "false");

  // Closing the dialog and opening it again starts from an empty box — a draft is not kept, so
  // the prompt that goes out is always one the reader just wrote or picked.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  // The two halves of the pair do not cross: the manual one opens the form, not this dialog.
  await manual.click();
  const form = page.getByRole("dialog", { name: "添加环境变量" });
  await expect(form).toBeVisible();
  await expect(form.getByRole("textbox")).toHaveCount(2);
  await form.getByRole("button", { name: "取消", exact: true }).click();
  await expect(form).toHaveCount(0);

  await ai.click();
  const reopened = page.getByRole("dialog", { name: "让 AI 添加密钥" });
  await expect(reopened).toBeVisible();
  const reopenedBox = reopened.getByRole("textbox", { name: "提示词" });
  await expect(reopenedBox).toHaveValue("");
  await reopened.getByRole("button", { name: ENDPOINT.label }).click();

  // The fold previews exactly what the exit hands over — the draft, one blank line, then the
  // penguin-config tail: THIS agent's id as the target, this Project's id, the final `vault list`.
  await reopened.getByRole("button", { name: "完整提示词" }).click();
  const preview = reopened.locator("pre").first();
  await expect(preview).toBeVisible();
  const composed = await preview.textContent();
  expect(composed).toMatch(/^这个智能体要访问我们内部的 Gitea[^\n]*\n\n/);
  expect(composed).toContain(
    `请使用 penguin-config 技能，把上面的密钥写进智能体 ${VAULT_AGENT} 的保险柜（项目 ${projectId}）：`,
  );
  expect(composed).toContain("penguin config vault set --key <键名> --value <值>");
  expect(composed).toContain(`--agent-id ${VAULT_AGENT} --project-id ${projectId}`);
  expect(composed).toContain(`penguin config vault list --agent-id ${VAULT_AGENT}`);
  expect(composed).toContain("--root <数据根目录>");
  // The executing agent is named as the doer, never as the vault's owner — the page must not have
  // fed the tail the default agent's id.
  expect(composed).not.toContain("default_agent");
  // The other surfaces' tails belong to them, not here.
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

test("Create with AI › Vault: adding is the owner's, so a member's view of the same tab has no pair", async ({
  page,
}) => {
  const { projectId } = await projectWithModel(page, "vaultmapowner");
  const seeded = await page.request.put(
    `${BASE}/api/projects/${projectId}/agents/default_agent/vault`,
    { data: { entries: [{ key: "PROBE_MEMBER_KEY", value: "secret" }] } },
  );
  expect(seeded.ok(), "seed the agent vault").toBeTruthy();

  const member = "vaultmapmember";
  await provisionUser(member, P);
  const added = await page.request.post(`${BASE}/api/projects/${projectId}/members`, {
    data: { userId: member },
  });
  expect([201, 409], "add member").toContain(added.status());

  // The member's own session, once the membership is in place.
  await login(page.request, member, P);
  await page.goto("/agents/default_agent?tab=vault");

  // The table reads (a member may look), and nothing on it offers to write: no add pair, no
  // delete buttons. The prompt the AI half hands a conversation would configure this vault
  // through the CLI, which is exactly the capability a member does not have.
  await expect(page.getByRole("row", { name: /PROBE_MEMBER_KEY/ })).toBeVisible();
  const { ai, manual } = createPair(page);
  await expect(ai).toHaveCount(0);
  await expect(manual).toHaveCount(0);
  await expect(page.getByRole("button", { name: "删除", exact: true })).toHaveCount(0);
});
