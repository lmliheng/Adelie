/**
 * The demo world the mocked API answers from, built for one language at a time: a signed-in
 * admin, one Project with two Agents, their conversations, the model table, the plugin
 * library and what is installed, thirty days of usage, two Benchmarks, schedules, the
 * machines, the memory and vault of the docs Agent, a small Workspace and the server's
 * settings. Every row is typed by the server's own DTOs, so the compiler is what keeps this
 * data in step with the app that reads it.
 */
import type {
  AgentApiSettings,
  AgentConfigResponse,
  AgentSummary,
  AdminNotificationInfo,
  AsrConfig,
  BenchmarkCaseSummary,
  BenchmarkSummary,
  CaseMaterial,
  ChatDefaultsDto,
  CommandPolicyDto,
  DirListResponse,
  HookItem,
  InstalledPluginsResponse,
  InstalledWorkflowItem,
  DevicesResponse,
  MachinesResponse,
  MeResponse,
  MemberInfo,
  MemoryFileResponse,
  MemoryOverviewResponse,
  ModelInfo,
  ModelsResponse,
  PluginConfigEntry,
  PluginIndexResponse,
  PluginLibraryResponse,
  ProjectScheduleItem,
  ProjectSummary,
  ProxyProbeTargetsResponse,
  RealtimeConfig,
  ServerSettings,
  StoragePlanView,
  StorageReport,
  StorageSettings,
  StorageTrashEntry,
  TranslationConfig,
  SessionContextResponse,
  SessionInfo,
  SkillMetadataItem,
  UiPrefs,
  UpdateCheckResponse,
  UsageErrorItem,
  UserInfo,
  VaultResponse,
  VersionResponse,
  WorkspaceFileEntry,
} from "@adelie/server/api";
// The built-in catalog, as the app reads it (the same built module the app imports): the model
// table is every preset it seeds a Project with, so the app's "sync presets" badge stays quiet.
import {
  catalogEntryFor,
  PENGUIN_GO_PROVIDER_ID,
  presetModelEntries,
  presetPromotions,
} from "../../../../core/dist/state/model-catalog.js";
// The AMSP wire types, by path: the gallery reads them as types only and takes no dependency.
import type { AmspEvent } from "../../../../amsp/src/types";
import { IDS } from "./ids";
import type { Lang } from "./types";
import type { ModelRef } from "./transcripts";

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
/** `yyyy-mm-dd` in UTC, which is also what the usage series buckets on. */
export const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The local stamp core's storage ids are made of, in the two shapes they take. Local, not UTC, and
 * by hand rather than through `toISOString`: these names are read by a person looking at the data
 * root (or at a bill's header) rather than parsed, and they are what makes a bill sort by time as
 * a string.
 */
function localStamp(ms: number): { dashed: string; compact: string } {
  const at = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, "0");
  const date = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
  const time = `${pad(at.getHours())}-${pad(at.getMinutes())}-${pad(at.getSeconds())}`;
  return {
    dashed: `${date}-${time}`,
    compact: `${date.replace(/-/g, "")}-${time.replace(/-/g, "")}`,
  };
}

/** A bill's id as core writes it (`2026-10-08-11-30-45-4f2a1c`): the stamp plus a short suffix. */
export const planId = (ms: number, suffix: string): string => `${localStamp(ms).dashed}-${suffix}`;

/** A trash entry's id as core writes it (`20261008-113045`): the moment of the run, compact. */
export const trashId = (ms: number): string => localStamp(ms).compact;

/** A small deterministic generator, so the numbers are stable between reloads and tests. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

/** The model every demo Session runs on: the catalog's default. */
export const DEFAULT_MODEL: ModelRef = {
  provider: "deepseek",
  modelId: "deepseek-flash",
  contextWindow: 1_000_000,
};

// ---------------------------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------------------------

export interface DemoFixtures {
  lang: Lang;
  now: number;
  user: UserInfo;
  users: UserInfo[];
  /**
   * The admin's notices, as the sender's list shows them (read count and recipients included).
   * The reader's inbox is derived from these: the global ones plus the signed-in account's own.
   */
  notices: AdminNotificationInfo[];
  me: Omit<MeResponse, "user">;
  prefs: UiPrefs;
  serverSettings: ServerSettings;
  /**
   * The speech model the composer's microphone transcribes with, as the settings page reads it:
   * masked, so a key is reported as stored rather than written down. A save mutates the row.
   */
  asrConfig: AsrConfig;
  /**
   * The real-time voice model the desktop pet's call relays through, read the same masked way.
   * Its `hasKey` is what puts the call button on the pet at all.
   */
  realtimeConfig: RealtimeConfig;
  /**
   * The translation model the plugin-document translation asks with: read masked like the
   * speech keys, and what the 语音和翻译 page's connectivity check answers from.
   */
  translationConfig: TranslationConfig;
  /** The storage ledger the Settings page renders; read-only, and what the page measures again. */
  storageReport: StorageReport;
  /**
   * The cleanup mode's settings. **Off**, which is what an untouched install has: the gallery
   * therefore opens on the read-only ledger, and the switch is what brings the rest into view.
   */
  storageSettings: StorageSettings;
  /** The bills the demo world has written, newest first — a scan prepends one. */
  storagePlans: StoragePlanView[];
  /** What a move put aside, and what restore and purge act on. */
  storageTrash: StorageTrashEntry[];
  project: ProjectSummary;
  members: MemberInfo[];
  agents: AgentSummary[];
  agentConfigs: Record<string, AgentConfigResponse>;
  models: ModelsResponse;
  sessions: SessionInfo[];
  schedules: ProjectScheduleItem[];
  library: PluginLibraryResponse;
  pluginFiles: Record<string, Record<string, string>>;
  installed: Record<
    string,
    { skills: SkillMetadataItem[]; hooks: HookItem[]; workflows: InstalledWorkflowItem[] }
  >;
  installedPlugins: InstalledPluginsResponse;
  pluginIndex: PluginIndexResponse;
  readmes: Record<string, string>;
  benchmarks: BenchmarkSummary[];
  benchmarkCases: Record<string, BenchmarkCaseSummary[]>;
  caseFiles: Record<string, Record<CaseMaterial, Record<string, string>>>;
  machines: MachinesResponse;
  devices: DevicesResponse;
  version: VersionResponse;
  update: UpdateCheckResponse;
  memory: Record<string, { overview: MemoryOverviewResponse; files: MemoryFileResponse[] }>;
  vault: Record<string, VaultResponse>;
  /** The signed-in account's own vault — the user-level table `/api/me/vault` serves. */
  userVault: VaultResponse;
  /** Each Agent's public API settings, keyed by Agent id; an Agent missing here never had them set. */
  agentApi: Record<string, AgentApiSettings>;
  workspace: { entries: Record<string, WorkspaceFileEntry[]>; content: Record<string, string> };
  chatDefaults: ChatDefaultsDto;
  commandPolicy: CommandPolicyDto;
  pluginConfig: PluginConfigEntry[];
  probeTargets: ProxyProbeTargetsResponse;
  dirs: Record<string, DirListResponse>;
  context: SessionContextResponse;
  usage: UsageDay[];
  usageErrors: UsageErrorItem[];
}

/** One day of one Agent on one model, the grain the usage routes aggregate from. */
export interface UsageDay {
  date: string;
  agentId: string;
  sessionId: string;
  provider: string;
  modelId: string;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  requests: number;
  completed: number;
  aborted: number;
}

export function buildFixtures(lang: Lang, now: number): DemoFixtures {
  const L = <T>(zh: T, en: T): T => (lang === "zh" ? zh : en);
  const ago = (days: number, minutes = 0) => now - days * DAY - minutes * 60_000;

  const user: UserInfo = {
    userId: IDS.users.admin,
    isAdmin: true,
    passwordIsInitial: false,
    displayName: L("演示管理员", "Demo Admin"),
    createdAt: iso(ago(120)),
    // The user table's two read-only columns: this account signed in a little while ago and its
    // Projects have cost something (some of it on a model with no price, hence the lower bound).
    lastLoginAt: iso(ago(0.02)),
    totalCostUsd: 12.4062,
    costUnpriced: true,
  };
  const member: UserInfo = {
    userId: IDS.users.member,
    isAdmin: false,
    passwordIsInitial: true,
    createdAt: iso(ago(30)),
    lastLoginAt: iso(ago(2)),
    totalCostUsd: 0.3187,
  };

  const project: ProjectSummary = {
    projectId: IDS.project,
    name: L("Adelie 演示", "Adelie demo"),
    role: "owner",
    ownerUserId: user.userId,
    createdAt: iso(ago(120)),
  };

  const activity = (seed: number, peak: number): number[] => {
    const rnd = seeded(seed);
    return Array.from({ length: 30 }, (_, i) => Math.round(rnd() * peak * (0.4 + i / 30)));
  };

  const agents: AgentSummary[] = [
    {
      agentId: IDS.agents.docs,
      name: L("文档专家", "Docs Expert"),
      description: L(
        "回答关于 Claude Code 文档的问题，每条结论都引用语料库里的真实文件。",
        "Answers questions about the Claude Code docs, citing a real corpus file for every claim.",
      ),
      createdAt: iso(ago(90)),
      updatedAt: iso(ago(1, 30)),
      activeSessionCount: 4,
      sessionCount: 12,
      sessionActivity: activity(7, 6),
      toolCount: 6,
      version: 14,
      kernelOutdated: false,
      vaultKeyCount: 2,
      scheduleCount: 2,
      skillCount: 3,
      hookCount: 1,
      pluginUpdates: [{ name: IDS.plugins.registry, version: "2026.09.20.1" }],
      memoryCount: 4,
      // Its API is on: see `agentApi` below.
      apiEnabled: true,
    },
    {
      agentId: IDS.agents.notes,
      name: L("发布说明助手", "Release Notes"),
      description: L(
        "从变更日志起草发布说明，中英各一份。",
        "Drafts release notes from the changelog, in both languages.",
      ),
      createdAt: iso(ago(40)),
      updatedAt: iso(ago(6)),
      activeSessionCount: 0,
      sessionCount: 2,
      sessionActivity: activity(11, 2),
      toolCount: 4,
      version: 3,
      kernelOutdated: true,
      vaultKeyCount: 0,
      scheduleCount: 1,
      skillCount: 1,
      hookCount: 0,
      pluginUpdates: [],
      memoryCount: 0,
      apiEnabled: false,
    },
  ];

  const systemPrompt = L(
    "你是文档专家。回答问题时引用语料库中真实存在的文件。\n\n{{MEMORY}}\n\n{{SKILLS}}\n\n{{VAULT}}\n\n{{SCHEDULES}}",
    "You are Docs Expert. Cite a real corpus file for every claim.\n\n{{MEMORY}}\n\n{{SKILLS}}\n\n{{VAULT}}\n\n{{SCHEDULES}}",
  );
  const agentConfig = (agent: AgentSummary, full: boolean): AgentConfigResponse => ({
    agentsMd: L(
      `# ${agent.name}\n\n回答前先检索语料库；引用格式为 \`[n] path\`。`,
      `# ${agent.name}\n\nSearch the corpus before answering; cite as \`[n] path\`.`,
    ),
    systemConfigYaml: `version: ${agent.version}\nkernel_version: "2026-09-11"\nname: ${agent.name}\nmodel:\n  thinking_level: medium\n  max_tokens: 32000\ncompaction:\n  max_context_length: 800000\n  mode: summarize\n`,
    config: {
      name: agent.name,
      description: agent.description,
      version: agent.version,
      kernelVersion: agent.kernelOutdated ? "2026-08-20" : "2026-09-11",
      kernelLatest: "2026-09-11",
      kernelOutdated: agent.kernelOutdated,
      systemPrompt,
      maxTurns: 40,
      model: { maxTokens: 32_000, thinkingLevel: "medium", timeoutMs: 120_000 },
      compaction: { maxContextLength: 800_000, maxSessionTurns: 60, mode: "summarize" },
      memory: {
        enabled: true,
        prompt: "# Memory\n\n{{USER_MEMORY_INDEX}}",
        workspacePrompt:
          "## Workspace memory ({{WORKSPACE_MEMORY_DIR}})\n\n{{WORKSPACE_MEMORY_INDEX}}",
      },
      vault: {
        enabled: true,
        prompt: "# Vault\n\nThese environment variables are set: {{VAULT_KEYS}}",
        templateHasPlaceholder: true,
        legacySectionPresent: false,
      },
      skills: {
        enabled: true,
        prompt: "# Skills\n\n{{SKILL_METADATA}}",
        templateHasPlaceholder: true,
        legacySectionPresent: false,
      },
      schedules: {
        enabled: full,
        prompt: "# Scheduled tasks\n\n{{SCHEDULE_LIST}}",
        templateHasPlaceholder: full,
      },
      hooks: { enabled: true },
      toolsBuiltin: [
        {
          name: "read_file",
          description: "Read a file from the Workspace.",
          parameters: { type: "object", properties: { path: { type: "string" } } },
          permission: "r",
        },
        {
          name: "write_file",
          description: "Write a whole file.",
          parameters: {
            type: "object",
            properties: { path: { type: "string" }, content: { type: "string" } },
          },
          permission: "rw",
        },
        {
          name: "edit_file",
          description: "Replace one exact string in a file.",
          parameters: {
            type: "object",
            properties: {
              path: { type: "string" },
              old_string: { type: "string" },
              new_string: { type: "string" },
            },
          },
          permission: "rw",
        },
        {
          name: "exec_command",
          description: "Run a shell command in the Workspace.",
          parameters: {
            type: "object",
            properties: { description: { type: "string" }, cmd: { type: "string" } },
          },
          permission: "rw",
          timeoutMs: 600_000,
          maxOutputLength: 20_000,
        },
        ...(full
          ? [
              {
                name: "run_subagent",
                description: "Delegate a task to a child Agent.",
                parameters: {
                  type: "object",
                  properties: { description: { type: "string" }, task: { type: "string" } },
                },
                permission: "rw",
              } as AgentConfigResponse["config"]["toolsBuiltin"][number],
            ]
          : []),
      ],
      mcpServers: full
        ? [
            {
              name: "filesystem",
              config: {
                transport: "stdio",
                command: "npx",
                args: ["-y", "@modelcontextprotocol/server-filesystem", IDS.workspace],
              },
            },
          ]
        : [],
    },
    stateDir: `/home/demo/.adelie/data/projects/${IDS.project}/agents/${agent.agentId}/agent_state`,
    activeSessionCount: agent.activeSessionCount,
  });

  // Every preset the catalog seeds a Project with, in catalog order, each row exactly as the
  // server serves a freshly synced table — name, context window, protocol, vision, list price,
  // base URL and the running promotion — so the app's catalog check finds nothing to add or
  // update. Three groups carry a credential; the rest wait for a key, as in a fresh install.
  const promotions = new Map(
    presetPromotions().map((p) => [`${p.provider}\0${p.modelId}`, p.discount]),
  );
  const credentials: Record<string, Partial<ModelInfo>> = {
    deepseek: {
      envKey: "DEEPSEEK_API_KEY",
      credential: { apiKeyMasked: "sk-3f…9a2c", createdAt: iso(ago(60)) },
    },
    anthropic: { envKey: "ANTHROPIC_API_KEY", envKeyMasked: "sk-ant…Qm4x" },
    openai: {
      envKey: "OPENAI_API_KEY",
      credential: { apiKeyMasked: "sk-pr…7Hd1", createdAt: iso(ago(12)) },
    },
  };
  const models: ModelInfo[] = presetModelEntries().map((entry) => {
    const catalog = catalogEntryFor(entry.provider, entry.model_id);
    const discount = promotions.get(`${entry.provider}\0${entry.model_id}`);
    const row: ModelInfo = {
      provider: entry.provider,
      modelId: entry.model_id,
      ...(catalog?.displayName ? { displayName: catalog.displayName } : {}),
      ...(entry.context_window !== undefined ? { contextWindow: entry.context_window } : {}),
      ...(entry.client_type !== undefined ? { clientType: entry.client_type } : {}),
      ...(entry.vision === false ? { vision: false } : {}),
      ...(entry.pricing
        ? {
            pricing: {
              cacheRead: entry.pricing.cache_read,
              cacheWrite: entry.pricing.cache_write,
              output: entry.pricing.output,
            },
          }
        : {}),
      ...(discount !== undefined && entry.provider !== PENGUIN_GO_PROVIDER_ID ? { discount } : {}),
      ...(credentials[entry.provider] ?? {}),
      isDefault:
        entry.provider === DEFAULT_MODEL.provider && entry.model_id === DEFAULT_MODEL.modelId,
    };
    if (entry.base_url !== undefined) {
      row.credential = { ...(row.credential ?? {}), baseUrl: entry.base_url };
    }
    return row;
  });
  models.push({
    provider: "custom",
    modelId: "qwen3.8-27b-local",
    displayName: L("本机 Qwen 3.8", "Local Qwen 3.8"),
    contextWindow: 131_072,
    clientType: "openai-chat",
    vision: false,
    maxTokens: 8_192,
    credential: { baseUrl: "http://127.0.0.1:8000/v1", createdAt: iso(ago(3)) },
    isDefault: false,
  });
  const modelsResponse: ModelsResponse = {
    defaultModel: { provider: DEFAULT_MODEL.provider, modelId: DEFAULT_MODEL.modelId },
    visionModel: { provider: "anthropic", modelId: "claude-sonnet-5" },
    updatedAt: iso(ago(3)),
    models,
  };

  const sandbox: SessionInfo["sandbox"] = {
    mode: "workspace-write",
    network: "open",
    localNetworkSupported: false,
  };
  const session = (
    sessionId: string,
    agentId: string,
    title: string,
    createdAt: number,
    extra: Partial<SessionInfo> = {},
  ): SessionInfo => ({
    sessionId,
    projectId: IDS.project,
    agentId,
    provider: DEFAULT_MODEL.provider,
    modelId: DEFAULT_MODEL.modelId,
    workspace: IDS.workspace,
    approvalMode: "allow-all",
    sandbox,
    title,
    createdAt: iso(createdAt),
    lastActiveAt: iso(createdAt + 40_000),
    status: "idle",
    pendingApprovalCount: 0,
    pendingFollowUpCount: 0,
    hasTrace: true,
    archived: false,
    client: "web",
    ...extra,
  });
  const tempWorkspace = `/home/demo/.adelie/data/projects/${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-7c1e9b2a`;
  const sessions: SessionInfo[] = [
    session(
      IDS.sessions.approval,
      IDS.agents.docs,
      L("发布文档包", "Publish the docs package"),
      ago(0, 1),
      {
        status: "running",
        pendingApprovalCount: 1,
        approvalMode: "always-ask",
        lastActiveAt: iso(ago(0, 0)),
      },
    ),
    session(
      IDS.sessions.thinking,
      IDS.agents.docs,
      L("规划 0.3 发布说明", "Plan the 0.3 release notes"),
      ago(0, 2),
      {
        status: "running",
        lastActiveAt: iso(ago(0, 0)),
      },
    ),
    session(
      IDS.sessions.streaming,
      IDS.agents.docs,
      L("讲解引用校验", "Explain the citation guard"),
      ago(0, 2.5),
      {
        status: "running",
        lastActiveAt: iso(ago(0, 0)),
      },
    ),
    session(
      IDS.sessions.runningTool,
      IDS.agents.docs,
      L("检查文档里的全部链接", "Check every link in the docs"),
      ago(0, 3),
      {
        status: "running",
        lastActiveAt: iso(ago(0, 1)),
        backgroundTasks: { processes: 1, subagents: 0 },
      },
    ),
    session(
      IDS.sessions.done,
      IDS.agents.docs,
      L("为 hooks 文档建立索引", "Index the hooks docs"),
      ago(0, 45),
    ),
    session(IDS.sessions.older[0], IDS.agents.docs, L("同步语料库", "Sync the corpus"), ago(1, 20)),
    session(IDS.sessions.older[1], IDS.agents.docs, L("上手说明", "Onboarding note"), ago(2, 60), {
      workspace: tempWorkspace,
    }),
    session(
      IDS.sessions.older[2],
      IDS.agents.docs,
      L("常失败的评估用例", "Cases that fail most"),
      ago(4, 10),
    ),
    session(
      IDS.sessions.older[3],
      IDS.agents.docs,
      L("接入 MCP 服务器", "Connect the MCP server"),
      ago(6, 5),
      {
        approvalMode: "read-only",
      },
    ),
    session(
      IDS.sessions.archived,
      IDS.agents.docs,
      L("迁移旧索引", "Migrate the old index"),
      ago(20),
      {
        archived: true,
      },
    ),
    session(IDS.sessions.schedule, IDS.agents.docs, L("每晚同步", "Nightly sync"), ago(0, 420), {
      source: "schedule",
    }),
    session(
      IDS.sessions.subagent,
      IDS.agents.docs,
      L("检查 hooks.md 的链接", "Check links in hooks.md"),
      ago(0, 44),
      {
        source: "subagent",
      },
    ),
    session(
      IDS.sessions.benchmark,
      IDS.agents.docs,
      L("评估 CASE-001", "Evaluate CASE-001"),
      ago(3),
      {
        // A Test Session the evaluation launched through `penguin run`.
        source: "cli",
        workspace: `/home/demo/.adelie/data/projects/${IDS.project}/agents/${IDS.agents.docs}/workspaces/case-001`,
      },
    ),
    session(
      IDS.sessions.notes[0],
      IDS.agents.notes,
      L("0.2.13 发布说明", "0.2.13 release notes"),
      ago(5, 30),
    ),
    session(
      IDS.sessions.notes[1],
      IDS.agents.notes,
      L("破坏性变更清单", "Breaking changes list"),
      ago(9),
    ),
  ];

  const schedules: ProjectScheduleItem[] = [
    {
      agentId: IDS.agents.docs,
      name: "nightly-docs-sync",
      prompt: L(
        "从文档仓库同步语料库，汇报变化。",
        "Sync the corpus from the docs repository and report what changed.",
      ),
      enabled: true,
      startAt: iso(ago(30)),
      period: "24h",
      status: "active",
      nextFireAt: iso(now + 6 * 3_600_000),
      lastFiredAt: iso(ago(0, 420)),
      queued: false,
      creatorUserId: user.userId,
    },
    {
      agentId: IDS.agents.docs,
      name: "weekly-link-check",
      prompt: L("检查语料库里的所有链接。", "Check every link in the corpus."),
      enabled: true,
      startAt: iso(ago(14)),
      period: "7d",
      sessionId: IDS.sessions.runningTool,
      status: "active",
      nextFireAt: iso(now + 5 * DAY),
      lastFiredAt: iso(ago(2)),
      queued: false,
      creatorUserId: user.userId,
    },
    {
      agentId: IDS.agents.notes,
      name: "release-digest",
      prompt: L("汇总本周合并的 PR。", "Summarize the PRs merged this week."),
      enabled: false,
      startAt: iso(ago(20)),
      period: "7d",
      endAt: iso(now + 60 * DAY),
      provider: "anthropic",
      modelId: "claude-sonnet-5",
      status: "disabled",
      queued: false,
      creatorUserId: user.userId,
    },
  ];

  const skill = (
    name: string,
    zh: string,
    en: string,
    version = "2026.09.11.1",
  ): SkillMetadataItem => ({
    name,
    description: en,
    shortDescription: en,
    shortDescriptionZh: zh,
    version,
  });
  const library: PluginLibraryResponse = {
    groups: [
      {
        id: "developer",
        title: "Developer",
        titleZh: "开发",
        plugins: [
          {
            source: "builtin",
            name: IDS.plugins.registry,
            description:
              "Answer questions about Claude Code from its documentation, with citations.",
            descriptionZh: "基于 Claude Code 文档回答问题，并给出引用。",
            shortDescription: "Claude Code docs, with citations",
            shortDescriptionZh: "带引用的 Claude Code 文档问答",
            version: "2026.09.20.1",
            skills: [
              skill(
                "claude-code-expert",
                "检索并引用 Claude Code 文档",
                "Search and cite the Claude Code docs",
                "2026.09.20.1",
              ),
              skill("docs-sync", "从上游同步文档语料库", "Sync the docs corpus from upstream"),
            ],
            hooks: [],
          },
          {
            source: "builtin",
            name: "penguin-sdk",
            description:
              "Build with the Adelie SDK: the Session, Agent State and OmniMessage APIs.",
            descriptionZh: "使用 Adelie SDK 开发：Session、Agent State 与 OmniMessage 接口。",
            version: "2026.09.11.1",
            skills: [skill("penguin-sdk", "Adelie SDK 用法", "How to use the Adelie SDK")],
            hooks: [],
          },
          {
            source: "builtin",
            name: "web-design",
            description: "Design and build web pages that do not read as templated defaults.",
            descriptionZh: "设计并实现不像模板默认值的网页。",
            version: "2026.09.11.1",
            skills: [skill("web-design", "网页视觉设计", "Web visual design")],
            hooks: [],
          },
        ],
      },
      {
        id: "office",
        title: "Office Productivity",
        titleZh: "办公效率",
        plugins: [
          {
            source: "builtin",
            name: "goal",
            description:
              "Run a Session round after round until an objective is met, within a token budget.",
            descriptionZh: "在 Token 预算内一轮轮推进，直到达成目标。",
            version: "2026.09.02.1",
            skills: [],
            hooks: ["stop"],
          },
          {
            source: "builtin",
            name: "continual-learning",
            description: "Write what a Session learned into the Agent's memory when it ends.",
            descriptionZh: "会话结束时把学到的东西写进智能体记忆。",
            version: "2026.09.02.1",
            skills: [
              skill(
                "continual-learning",
                "会话结束时沉淀记忆",
                "Consolidate memory when a Session ends",
              ),
            ],
            hooks: ["stop"],
          },
          {
            source: "builtin",
            name: "report-writer",
            description:
              "Turn findings into a structured report with a summary, sections and an appendix.",
            descriptionZh: "把调查结果整理成带摘要、分节和附录的报告。",
            version: "2026.09.02.1",
            skills: [skill("report-writer", "撰写结构化报告", "Write structured reports")],
            hooks: [],
          },
        ],
      },
      // The plugin directory's own plugin: from the operator's import rather than from the
      // build, so its card carries the User badge, its export is offered and it is the one
      // delete can remove (see routes.ts). A plugin without a category lands in "Other".
      {
        id: "other",
        title: "Other",
        titleZh: "其他",
        plugins: [
          {
            source: "user",
            name: "release-notes",
            description: "Draft the release notes for one version from its merged changes.",
            descriptionZh: "根据一个版本已合并的改动起草发布说明。",
            shortDescription: "Release notes from merged changes",
            shortDescriptionZh: "由已合并的改动生成发布说明",
            version: "2026.09.28.1",
            skills: [skill("release-notes", "起草发布说明", "Draft release notes")],
            hooks: [],
          },
        ],
      },
    ],
  };
  const pluginFiles: Record<string, Record<string, string>> = {
    [IDS.plugins.registry]: {
      "skills/claude-code-expert/SKILL.md":
        "---\nname: claude-code-expert\nversion: 2026.09.20.1\ndescription: Search and cite the Claude Code docs\n---\n\n# Claude Code expert\n\nSearch the corpus first, then answer with `[n] path` citations.\n",
      "skills/claude-code-expert/scripts/search.mjs":
        "#!/usr/bin/env node\n// BM25 over corpus/*.md\n",
      "skills/docs-sync/SKILL.md":
        "---\nname: docs-sync\nversion: 2026.09.11.1\ndescription: Sync the docs corpus from upstream\n---\n\n# Docs sync\n",
    },
    goal: {
      "hooks/hooks.json":
        '{ "name": "goal", "version": "2026.09.02.1", "events": ["stop"], "scripts": { "stop": "stop.mjs" } }\n',
      "hooks/stop.mjs":
        "export default async function stop(ctx) { return ctx.goal.done ? 'stop' : 'continue'; }\n",
    },
  };
  const docsSkills = library.groups[0]!.plugins[0]!.skills.map((s) => ({
    ...s,
    version: s.name === "claude-code-expert" ? "2026.09.11.1" : s.version,
  }));
  const installed: DemoFixtures["installed"] = {
    [IDS.agents.docs]: {
      skills: [
        ...docsSkills,
        skill("report-writer", "撰写结构化报告", "Write structured reports", "2026.09.02.1"),
      ],
      hooks: [
        {
          name: "goal",
          description: "Run a Session round after round until an objective is met.",
          descriptionZh: "一轮轮推进，直到达成目标。",
          version: "2026.09.02.1",
          events: ["stop"],
        },
      ],
      // The demo holds no workflow folders, so no installed app either (the workflows route
      // answers an empty list too) — the App Center reads from here and shows no tiles.
      workflows: [],
    },
    [IDS.agents.notes]: {
      skills: [
        skill("report-writer", "撰写结构化报告", "Write structured reports", "2026.09.02.1"),
      ],
      hooks: [],
      workflows: [],
    },
  };

  const installedPlugins: InstalledPluginsResponse = {
    plugins: [
      {
        specifier: "@adelie/sandbox-bwrap",
        active: true,
        builtin: true,
        modules: ["sandbox.bwrap"],
        replaces: ["sandbox"],
        everywhere: true,
        machines: [],
        here: true,
      },
      {
        specifier: "@adelie/messaging-feishu",
        active: false,
        builtin: false,
        modules: ["messaging.feishu"],
        replaces: [],
        everywhere: false,
        machines: ["gpu-box-a8f3c2"],
        here: false,
      },
    ],
    shipped: ["@adelie/sandbox-bwrap", "@adelie/sandbox-seatbelt", "@adelie/messaging-feishu"],
    file: ".project_config.toml",
    machineId: "demo-machine-0001",
    restartPending: false,
  };
  const pluginIndex: PluginIndexResponse = {
    plugins: [
      {
        name: "@adelie/sandbox-bwrap",
        version: "0.2.13",
        description: "Confines agent commands with bubblewrap on Linux.",
        authors: ["Adelie"],
        license: "MIT",
        repository: "https://github.com/prismshadow/penguin-harness",
        keywords: ["linux", "sandbox"],
        categories: ["sandbox"],
        updatedAt: Math.floor(ago(19) / 1000),
      },
      {
        name: "@adelie/sandbox-seatbelt",
        version: "0.2.13",
        description: "Confines agent commands with Seatbelt on macOS.",
        authors: ["Adelie"],
        license: "MIT",
        repository: "https://github.com/prismshadow/penguin-harness",
        keywords: ["macos", "sandbox"],
        categories: ["sandbox"],
        updatedAt: Math.floor(ago(19) / 1000),
      },
      {
        name: "@adelie/messaging-feishu",
        version: "0.2.12",
        description: "Relays a Session to a Feishu bot.",
        authors: ["Adelie"],
        license: "MIT",
        keywords: ["messaging", "feishu"],
        categories: ["messaging"],
        updatedAt: Math.floor(ago(40) / 1000),
      },
      // The shelf carries an entry per plugin package the build hands out, the library's own
      // skills packages among them: their market pages hold what a card cannot (license,
      // authors, keywords) and the package's README. `penguin-sdk` and `web-design` are library
      // cards above, carrying exactly these versions.
      {
        name: "@adelie/sdk",
        version: "2026.09.11.1",
        description: "Build with the Adelie SDK: the Session, Agent State and OmniMessage APIs.",
        authors: ["Prism Shadow"],
        license: "Apache-2.0",
        keywords: ["sdk", "agent", "session"],
        categories: ["ai-app-development"],
      },
      {
        name: "@adelie/web-design",
        version: "2026.09.11.1",
        description: "Design and build web pages that do not read as templated defaults.",
        authors: ["Prism Shadow"],
        license: "Apache-2.0",
        keywords: ["css", "layout", "typography"],
        categories: ["software-development"],
      },
    ],
  };
  const readmes: Record<string, string> = {
    "@adelie/sandbox-bwrap":
      '# sandbox-bwrap\n\nRuns every agent command inside a bubblewrap namespace: the Workspace is writable, the rest of the filesystem read-only, and the network follows the Session\'s sandbox level.\n\n```toml\n[plugins]\nsandbox-bwrap = "@adelie/sandbox-bwrap"\n```\n',
    "@adelie/sandbox-seatbelt":
      "# sandbox-seatbelt\n\nThe macOS counterpart of sandbox-bwrap, on Seatbelt profiles.\n",
    "@adelie/messaging-feishu":
      "# messaging-feishu\n\nBinds a Session to a Feishu bot so replies reach a chat.\n",
    "@adelie/sdk":
      '# penguin-sdk\n\nBuild an agent application on the SDK: create a Session, run a Prompt, read the stream back as thinking, text and tool events.\n\n```ts\nconst session = await client.createSession({ workspace });\nawait session.run("summarize the changelog");\n```\n',
  };

  const evaluation = (
    days: number,
    score: number,
    version: number,
    agentId: string,
    modelId: string,
    provider = "deepseek",
  ): BenchmarkSummary["evaluations"][number] => {
    const rnd = seeded(Math.round(score * 100));
    const cases = ["CASE-001-hooks", "CASE-002-mcp", "CASE-003-memory", "CASE-004-citations"].map(
      (id, i) => {
        const caseScore = Math.max(0, Math.min(100, Math.round(score + (rnd() - 0.5) * 24)));
        return {
          case: id,
          score: caseScore,
          cost: Math.round((0.012 + rnd() * 0.02) * 10_000) / 10_000,
          durationMs: 40_000 + Math.round(rnd() * 50_000),
          runs: [
            {
              score: caseScore,
              cost: 0.014,
              durationMs: 52_000 + i * 3_000,
              sessionId: IDS.sessions.benchmark,
            },
          ],
        };
      },
    );
    return {
      time: iso(ago(days)),
      agentId,
      summaryTitle: L(
        score > 78 ? "引用命中率明显提升" : "hooks 用例仍是短板",
        score > 78 ? "Citation accuracy up markedly" : "The hooks case is still the weak spot",
      ),
      summary: L(
        "四个用例平均分见上；本轮把语料库扫描改为按文件存在性过滤后，引用类失分消失。",
        "Average over four cases above; filtering the corpus walk on file existence removed the citation losses this round.",
      ),
      modelId,
      provider,
      thinkingLevel: "medium",
      version,
      score,
      cost:
        Math.round((cases.reduce((sum, c) => sum + (c.cost ?? 0), 0) / cases.length) * 10_000) /
        10_000,
      durationMs: Math.round(cases.reduce((sum, c) => sum + c.durationMs, 0) / cases.length),
      cases,
    };
  };
  const benchmarks: BenchmarkSummary[] = [
    {
      id: IDS.benchmarks.docs,
      title: L("文档问答 v1", "Docs QA v1"),
      description: L(
        "四个关于 Claude Code 文档的问题，按引用是否真实、答案是否完整计分。",
        "Four questions about the Claude Code docs, scored on real citations and completeness.",
      ),
      runs: 1,
      status: "published",
      caseCount: 4,
      evaluations: [
        evaluation(12, 62, 11, IDS.agents.docs, "deepseek-flash"),
        evaluation(7, 74, 13, IDS.agents.docs, "deepseek-flash"),
        evaluation(2, 81, 14, IDS.agents.docs, "deepseek-flash"),
        evaluation(1, 77, 14, IDS.agents.docs, "claude-sonnet-5", "anthropic"),
      ],
      agentIds: [IDS.agents.docs],
    },
    {
      id: IDS.benchmarks.draft,
      title: L("发布说明草稿", "Release notes draft"),
      status: "draft",
      caseCount: 2,
      evaluations: [],
      agentIds: [],
    },
  ];
  const benchmarkCases: Record<string, BenchmarkCaseSummary[]> = {
    [IDS.benchmarks.docs]: [
      { id: "CASE-001-hooks", title: L("hooks 是怎么配置的？", "How are hooks configured?") },
      { id: "CASE-002-mcp", title: L("接入一个 MCP 服务器", "Connect an MCP server") },
      { id: "CASE-003-memory", title: L("记忆何时写入", "When memory is written") },
      {
        id: "CASE-004-citations",
        title: L("引用必须指向真实文件", "Citations must open a real file"),
      },
    ],
    [IDS.benchmarks.draft]: [
      { id: "CASE-001-lead", title: L("写一段导语", "Write a lead paragraph") },
      { id: "CASE-002-breaking", title: L("列出破坏性变更", "List the breaking changes") },
    ],
  };
  const caseFiles: DemoFixtures["caseFiles"] = {};
  for (const [benchmarkId, cases] of Object.entries(benchmarkCases)) {
    for (const item of cases) {
      caseFiles[`${benchmarkId}/${item.id}`] = {
        statement: {
          "README.md": `# ${item.title}\n\n${L("回答这个问题，并引用语料库里的文件。", "Answer the question, citing corpus files.")}\n`,
          "input/question.txt": `${item.title}\n`,
        },
        rubric: {
          "README.md": `# Rubric\n\n- ${L("引用真实文件", "Cites a real file")} — 50\n- ${L("答案完整", "Complete answer")} — 30\n- ${L("简洁", "Concise")} — 20\n`,
        },
      };
    }
  }

  const machines: MachinesResponse = {
    machines: [
      {
        id: IDS.machine,
        alias: "local",
        name: null,
        ssh: null,
        addedAt: null,
        firstConnectedAt: null,
        lastConnectedAt: null,
        installed: { version: "0.2.13", at: iso(ago(19)) },
        machineId: "demo-machine-0001",
        local: true,
        connection: null,
        api: null,
        status: { state: "running", checkedAt: iso(ago(0, 1)), port: 7364 },
        root: "/home/demo/.adelie/data",
      },
      {
        id: "ssh:gpu-box",
        alias: "gpu-box",
        name: "GPU 编译机",
        ssh: { host: "10.0.0.21", user: "ubuntu", port: 2222 },
        addedAt: iso(ago(12)),
        firstConnectedAt: iso(ago(11)),
        lastConnectedAt: iso(ago(0, 3)),
        installed: { version: "0.2.13", at: iso(ago(5)) },
        machineId: "gpu-box-a8f3c2",
        local: false,
        connection: { pid: 41_226 },
        api: { answeredAt: iso(ago(0, 3)) },
        status: { state: "running", checkedAt: iso(ago(0, 3)), port: 7364 },
        root: "/home/ubuntu/.adelie/data",
      },
      {
        id: "ssh:office-mac",
        alias: "office-mac",
        name: null,
        ssh: { host: "office-mac.example.internal", user: null, port: null },
        addedAt: null,
        firstConnectedAt: null,
        lastConnectedAt: null,
        installed: null,
        machineId: null,
        local: false,
        connection: null,
        api: null,
        status: null,
        root: "~/.adelie/data",
      },
    ],
    imageVersion: "0.2.13",
    job: null,
    jobs: [],
  };

  const devices: DevicesResponse = {
    devices: [
      {
        id: "android-R58M12ABC",
        bridgeId: "adb-demo",
        kind: "android",
        name: "Pixel 8",
        serial: "R58M12ABC",
        transport: "usb",
        platform: "Android 15",
        state: "online",
        capabilities: [
          "info:read",
          "apps:read",
          "apps:write",
          "files:read",
          "files:write",
          "screen:view",
          "input:control",
          "shell:exec",
          "notifications:read",
        ],
        permissions: {
          "info:read": true,
          "apps:read": true,
          "apps:write": false,
          "files:read": false,
          "files:write": false,
          "screen:view": true,
          "input:control": false,
          "shell:exec": false,
          "notifications:read": false,
          "clipboard:read": false,
          "clipboard:write": false,
        },
        pairedAt: iso(ago(3)),
        lastSeenAt: iso(ago(0, 1)),
        prefs: {},
        bridgeOnline: true,
        snapshot: {
          static: {
            at: iso(ago(0, 2)),
            data: {
              brand: "Google",
              model: "Pixel 8",
              device: "shiba",
              serial: "R58M12ABC",
              androidVersion: "15",
              apiLevel: 35,
              buildId: "AP4A.260105.001",
              abi: "arm64-v8a",
              cpu: "Tensor G3",
              kernel: "6.1.75-android14",
              rooted: false,
              bootloaderLocked: true,
              isEmulator: false,
              firstSeenAt: iso(ago(3)),
            },
          },
          dynamic: {
            at: iso(ago(0, 0)),
            data: {
              power: {
                level: 78,
                charging: true,
                status: "charging",
                temperatureC: 31,
                health: "good",
              },
              memory: {
                totalBytes: 8_053_063_680,
                availableBytes: 3_540_000_000,
                usedBytes: 4_513_063_680,
              },
              storage: {
                totalBytes: 119_122_165_760,
                usedBytes: 53_610_000_000,
                availableBytes: 65_512_165_760,
              },
              screen: {
                widthPx: 1080,
                heightPx: 2400,
                densityDpi: 420,
                refreshHz: 120,
                orientation: "portrait",
                locked: false,
                brightness: 128,
              },
              network: {
                wifi: { ssid: "HomeNet", ip: "192.168.1.23", rssi: -52, linkMbps: 433 },
                addresses: ["192.168.1.23"],
              },
              foreground: "com.android.chrome",
            },
          },
          apps: {
            at: iso(ago(1)),
            data: [{ packageName: "com.android.chrome", thirdParty: true }],
          },
          notifications: {
            at: iso(ago(0, 30)),
            data: [{ packageName: "com.tencent.mm", title: "微信", postedAt: iso(ago(0, 30)) }],
          },
        },
        snapshotAgeMs: 12_000,
        grants: ["default_project"],
      },
      {
        id: "android-192-168-1-40-5555",
        bridgeId: "adb-demo",
        kind: "android",
        name: "Xiaomi 14",
        serial: "192.168.1.40:5555",
        transport: "wifi",
        platform: "Android 15",
        state: "offline",
        capabilities: [
          "info:read",
          "apps:read",
          "apps:write",
          "files:read",
          "files:write",
          "screen:view",
          "input:control",
          "shell:exec",
          "notifications:read",
        ],
        permissions: {
          "info:read": true,
          "apps:read": true,
          "apps:write": false,
          "files:read": false,
          "files:write": false,
          "screen:view": false,
          "input:control": false,
          "shell:exec": false,
          "notifications:read": false,
          "clipboard:read": false,
          "clipboard:write": false,
        },
        pairedAt: iso(ago(9)),
        lastSeenAt: iso(ago(1)),
        prefs: { note: "Lab phone" },
        bridgeOnline: true,
        snapshot: {
          static: {
            at: iso(ago(9)),
            data: {
              brand: "Xiaomi",
              model: "Xiaomi 14",
              androidVersion: "15",
              apiLevel: 35,
              firstSeenAt: iso(ago(9)),
            },
          },
          dynamic: {
            at: iso(ago(1)),
            data: { power: { level: 22, charging: false, status: "discharging" } },
          },
        },
        snapshotAgeMs: 86_400_000,
        grants: [],
      },
    ],
    bridges: [
      {
        id: "adb-demo",
        name: "Adelie desktop · ADB",
        kind: "desktop",
        version: "0.8.7",
        online: true,
        lastSeenAt: iso(ago(0, 1)),
        devices: 2,
        revokedAt: null,
      },
    ],
    adb: {
      found: true,
      path: "C:\\Users\\ada\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe",
      version: "1.0.41",
      source: "android-studio",
    },
  };

  const version: VersionResponse = {
    version: "0.2.13",
    describe: "v0.2.13",
    channel: "release",
    buildDate: "2026-09-10",
    commit: "34f17ad35a2d4c1f9e8b7d6c5a4b3c2d1e0f9a8b",
    branch: null,
    dirty: null,
    runtime: { node: "24.8.0", platform: "linux", arch: "x64" },
    harness: null,
  };
  const update: UpdateCheckResponse = {
    currentVersion: "0.2.13",
    buildDate: "2026-09-10",
    latestVersion: "0.2.13",
    updateAvailable: false,
    releaseUrl: "https://github.com/prismshadow/penguin-harness/releases/tag/v0.2.13",
    publishedAt: iso(ago(19)),
    checkedAt: iso(ago(0, 12)),
  };

  const memoryFile = (
    scopeKey: string,
    name: string,
    title: string,
    description: string,
    content: string,
    days: number,
  ): MemoryFileResponse => ({
    scopeKey,
    file: {
      name,
      title,
      description,
      updatedAt: dayKey(ago(days)),
      size: content.length,
      modifiedAt: iso(ago(days)),
    },
    content,
  });
  const workspaceScope = "docs-expert-4f2a9c";
  const memory: DemoFixtures["memory"] = {
    [IDS.agents.docs]: {
      overview: {
        enabled: true,
        templateHasMemory: true,
        memoryDir: `/home/demo/.adelie/data/projects/${IDS.project}/agents/${IDS.agents.docs}/agent_state/memory`,
        scopes: [
          { scopeKey: "user", kind: "user", fileCount: 3, hasIndex: true, updatedAt: iso(ago(1)) },
          {
            scopeKey: workspaceScope,
            kind: "workspace",
            workspacePath: IDS.workspace,
            fileCount: 1,
            hasIndex: true,
            updatedAt: iso(ago(2)),
          },
        ],
      },
      files: [
        memoryFile(
          "user",
          "prefers-pnpm.md",
          L("偏好 pnpm", "Prefers pnpm"),
          L("包管理器一律用 pnpm。", "Always use pnpm as the package manager."),
          `---\nname: ${L("偏好 pnpm", "Prefers pnpm")}\nupdated_at: ${dayKey(ago(1))}\n---\n\n${L("用户在每个仓库里都用 pnpm；不要建议 npm 或 yarn。", "The user runs pnpm in every repository; never suggest npm or yarn.")}\n`,
          1,
        ),
        memoryFile(
          "user",
          "citation-style.md",
          L("引用格式", "Citation style"),
          L("引用写成 [n] path。", "Cite as [n] path."),
          `---\nname: ${L("引用格式", "Citation style")}\nupdated_at: ${dayKey(ago(4))}\n---\n\n${L("引用编号放在句末，文件路径列在答案末尾。", "Number citations at the end of the sentence and list paths at the end of the answer.")}\n`,
          4,
        ),
        memoryFile(
          "user",
          "timezone.md",
          L("时区", "Timezone"),
          L("用户在 UTC+8。", "The user is in UTC+8."),
          `---\nname: ${L("时区", "Timezone")}\nupdated_at: ${dayKey(ago(9))}\n---\n\n${L("时间一律按 UTC+8 显示。", "Show times in UTC+8.")}\n`,
          9,
        ),
        memoryFile(
          workspaceScope,
          "corpus-layout.md",
          L("语料库结构", "Corpus layout"),
          L("corpus/ 下按上游仓库分目录。", "corpus/ is split by upstream repository."),
          `---\nname: ${L("语料库结构", "Corpus layout")}\nupdated_at: ${dayKey(ago(2))}\n---\n\ncorpus/claude-code-docs/ · corpus/penguin-docs/\n`,
          2,
        ),
      ],
    },
    [IDS.agents.notes]: {
      overview: {
        enabled: true,
        templateHasMemory: false,
        memoryDir: `/home/demo/.adelie/data/projects/${IDS.project}/agents/${IDS.agents.notes}/agent_state/memory`,
        scopes: [{ scopeKey: "user", kind: "user", fileCount: 0, hasIndex: false }],
      },
      files: [],
    },
  };

  const vault: DemoFixtures["vault"] = {
    [IDS.agents.docs]: {
      entries: [
        { key: "GITHUB_TOKEN", valueMasked: "ghp_…9x2Q" },
        { key: "DOCS_UPSTREAM", valueMasked: "http…docs" },
      ],
    },
    [IDS.agents.notes]: { entries: [] },
  };

  // One entry the docs Agent already has (the assign step overwrites it) and one it does not, so
  // the picker in the Agent settings tab has both a "name already there" and a new key to show.
  const userVault: VaultResponse = {
    entries: [
      { key: "GITHUB_TOKEN", valueMasked: "ghp_…9x2Q" },
      { key: "OPENAI_API_KEY", valueMasked: "sk-…4f7a" },
    ],
  };

  // The docs Agent answers programs: one key in daily use, one minted and never used.
  const agentApi: DemoFixtures["agentApi"] = {
    [IDS.agents.docs]: {
      enabled: true,
      open: false,
      approvalMode: "allow-all",
      keys: [
        {
          keyId: "kq3VtX9cRb2LmN0a",
          name: L("文档站检索", "docs-site search"),
          prefix: "penguin_Zr8kQ2vT",
          createdBy: user.userId,
          createdAt: iso(ago(21)),
          lastUsedAt: iso(ago(0, 12)),
        },
        {
          keyId: "Hc7pW2sYd4EfJ6uB",
          name: L("每周报告脚本", "weekly report script"),
          prefix: "penguin_4mGxL7pA",
          createdBy: user.userId,
          createdAt: iso(ago(2)),
          lastUsedAt: null,
        },
      ],
    },
  };

  const file = (name: string, sizeBytes: number, days: number): WorkspaceFileEntry => ({
    name,
    kind: "file",
    sizeBytes,
    mtime: iso(ago(days)),
  });
  const dir = (name: string, days: number): WorkspaceFileEntry => ({
    name,
    kind: "dir",
    sizeBytes: 0,
    mtime: iso(ago(days)),
  });
  const ragSource = `import fs from "node:fs";\nimport { bm25 } from "./bm25";\n\nexport function buildIndex(root: string) {\n  const files = walk(root)\n    .filter((f) => f.endsWith(".md"))\n    .filter((f) => fs.existsSync(f)); // a citation must open a real file\n  return bm25(files.map((f) => ({ source: f, text: fs.readFileSync(f, "utf8") })));\n}\n`;
  const workspace: DemoFixtures["workspace"] = {
    entries: {
      "": [
        dir("corpus", 1),
        dir("docs", 2),
        dir("scripts", 3),
        dir("src", 0),
        dir("test", 0),
        file("CHANGELOG.md", 48_213, 1),
        file("README.md", 2_140, 12),
        file("package.json", 612, 12),
      ],
      corpus: [dir("claude-code-docs", 1), dir("penguin-docs", 1)],
      "corpus/claude-code-docs": [
        file("hooks.md", 9_812, 1),
        file("mcp.md", 7_420, 1),
        file("memory.md", 5_118, 1),
      ],
      "corpus/penguin-docs": [file("server-api.md", 31_004, 1), file("omni-message.md", 22_870, 1)],
      // Two Word documents, because the Files panel shows them two different ways: a .docx is
      // previewed as Markdown the server extracts, a legacy .doc only says to save it as .docx.
      docs: [file("quarterly-report.docx", 24_576, 2), file("contract.doc", 39_936, 6)],
      scripts: [file("check-links.mjs", 1_984, 3)],
      src: [file("bm25.ts", 3_102, 5), file("rag.ts", 1_410, 0)],
      test: [file("rag.test.ts", 2_206, 0)],
    },
    content: {
      "README.md": `# Docs Expert\n\n${L("一个引用来源的文档问答智能体。", "A docs question-answering Agent that cites its sources.")}\n\n- \`pnpm install\`\n- \`pnpm test\`\n`,
      "package.json":
        '{\n  "name": "docs-expert",\n  "private": true,\n  "scripts": { "test": "vitest run" }\n}\n',
      "CHANGELOG.md":
        "# Changelog\n\n## Unreleased\n\n- Filter the corpus walk on file existence.\n",
      "src/rag.ts": ragSource,
      "src/bm25.ts":
        "export function bm25(docs: { source: string; text: string }[]) {\n  // Okapi BM25, k1 = 1.2, b = 0.75\n  return { query: (q: string) => rank(docs, q) };\n}\n",
      "test/rag.test.ts":
        'import { expect, it } from "vitest";\nimport { buildIndex, rank } from "../src/rag";\n\nit("never cites a file that does not exist", () => {\n  const index = buildIndex("corpus");\n  for (const hit of rank("hooks", index)) expect(hit.source).toMatch(/\\.md$/);\n});\n',
      "scripts/check-links.mjs":
        "#!/usr/bin/env node\n// Walks every .md under corpus/, extracts links, HEADs each URL with a 10s timeout.\n",
      "corpus/claude-code-docs/hooks.md": `# Hooks\n\n${L("hooks 在 Agent State 的 hooks.json 里配置，每个钩子点一条。", "Hooks are configured in hooks.json under the Agent State, one entry per hook point.")}\n`,
      "corpus/claude-code-docs/mcp.md":
        "# MCP servers\n\nAn MCP server is declared under `tools.mcpServers` in system_config.yaml.\n",
      "corpus/claude-code-docs/memory.md":
        "# Memory\n\nMemory files are Markdown with a frontmatter name and description.\n",
      "corpus/penguin-docs/server-api.md": "# Server API\n\nEvery route is listed here.\n",
      "corpus/penguin-docs/omni-message.md": "# OmniMessage\n\nThe message protocol.\n",
      // What the server's extractor would hand the panel for this .docx (the mock holds the
      // Workspace as text, so this one "binary" file is kept as its extracted Markdown).
      "docs/quarterly-report.docx": `# ${L("季度报告", "Quarterly report")}\n\n${L(
        "## 摘要\n\n语料库补齐到 4 个上游仓库，检索命中率 0.81。\n\n- 新增 MCP 文档 3 篇\n- 每周链接检查已接入 CI\n",
        "## Summary\n\nThe corpus now covers four upstream repositories; hit rate 0.81.\n\n- Three new MCP documents\n- The weekly link check runs in CI\n",
      )}`,
      // A legacy .doc only ever reaches the "save it as .docx" message, so its bytes never matter.
      "docs/contract.doc": "",
    },
  };

  const chatDefaults: ChatDefaultsDto = {
    agentId: IDS.agents.docs,
    workspace: IDS.workspace,
    approvalMode: "allow-all",
    thinkingLevel: "medium",
    sandbox,
  };
  const rules: CommandPolicyDto["rules"] = [
    {
      name: "no-rm-root",
      pattern: "^rm\\s+-rf\\s+/(\\s|$)",
      description: L("删除根目录", "Deleting the root directory"),
      enabled: true,
    },
    {
      name: "no-force-push",
      pattern: "git\\s+push\\s+.*--force",
      description: L("强制推送", "Force pushing"),
      enabled: true,
    },
    {
      name: "no-curl-pipe-sh",
      pattern: "curl\\s.*\\|\\s*(ba)?sh",
      description: L("管道执行远程脚本", "Piping a download into a shell"),
      enabled: false,
    },
  ];
  const commandPolicy: CommandPolicyDto = {
    enabled: true,
    rules,
    defaultRules: rules.map((r) => ({ ...r, enabled: true })),
  };

  const pluginConfig: PluginConfigEntry[] = [
    {
      name: "sandbox",
      configuration: {
        title: "Sandbox",
        titleZh: "沙箱",
        description: "How agent commands are confined on this machine.",
        descriptionZh: "这台机器上智能体命令的隔离方式。",
        properties: {
          backend: {
            type: "enum",
            title: "Backend",
            titleZh: "后端",
            default: "bwrap",
            options: [
              { value: "bwrap", title: "bubblewrap" },
              { value: "seatbelt", title: "Seatbelt" },
              { value: "none", title: "None", titleZh: "不隔离" },
            ],
          },
          network: {
            type: "enum",
            title: "Network",
            titleZh: "网络",
            default: "open",
            options: [
              { value: "open", title: "Open", titleZh: "开放" },
              { value: "local", title: "Local only", titleZh: "仅本机" },
              { value: "none", title: "None", titleZh: "无" },
            ],
          },
          allowPaths: {
            type: "list",
            title: "Writable paths",
            titleZh: "可写路径",
            description: "Paths outside the Workspace the sandbox may write.",
            descriptionZh: "工作区之外允许写入的路径。",
            maxItems: 20,
          },
        },
      },
      values: { backend: "bwrap", network: "open", allowPaths: ["/tmp"] },
      unavailable: [
        { field: "backend", value: "seatbelt", reason: "macOS only", reasonZh: "仅 macOS" },
      ],
      actions: [
        {
          id: "verify",
          title: "Verify",
          titleZh: "验证",
          description: "Run a command through the sandbox and report what it could reach.",
          descriptionZh: "在沙箱里跑一条命令，报告它能触及什么。",
        },
      ],
    },
  ];
  const probeTargets: ProxyProbeTargetsResponse = {
    targets: [
      { provider: "openai", url: "https://api.openai.com/v1/models" },
      { provider: "anthropic", url: "https://api.anthropic.com/v1/models" },
      { provider: "gemini", url: "https://generativelanguage.googleapis.com/v1beta/models" },
      { provider: "deepseek", url: "https://api.deepseek.com/models" },
      { provider: "zai", url: "https://api.z.ai/api/paas/v4/models" },
      { provider: "bigmodel", url: "https://open.bigmodel.cn/api/paas/v4/models" },
    ],
  };

  const dirs: Record<string, DirListResponse> = {
    "/home/demo": {
      path: "/home/demo",
      parent: "/home",
      entries: [
        { name: ".adelie", path: "/home/demo/.adelie" },
        { name: "projects", path: "/home/demo/projects" },
      ],
    },
    "/home/demo/projects": {
      path: "/home/demo/projects",
      parent: "/home/demo",
      entries: [
        { name: "docs-expert", path: IDS.workspace },
        { name: "release-notes", path: "/home/demo/projects/release-notes" },
      ],
    },
    [IDS.workspace]: {
      path: IDS.workspace,
      parent: "/home/demo/projects",
      entries: [
        { name: "corpus", path: `${IDS.workspace}/corpus` },
        { name: "src", path: `${IDS.workspace}/src` },
      ],
    },
    "/home": { path: "/home", parent: "/", entries: [{ name: "demo", path: "/home/demo" }] },
    "/mnt/data": {
      path: "/mnt/data",
      parent: "/mnt",
      entries: [{ name: "datasets", path: "/mnt/data/datasets" }],
    },
    "/": { path: "/", parent: null, entries: [{ name: "home", path: "/home" }] },
  };

  const context: SessionContextResponse = {
    systemPrompt: 2_140,
    toolDefs: 1_860,
    userMessages: 320,
    assistantMessages: 4_210,
    toolRequests: 610,
    toolResults: 3_260,
    total: 12_400,
    topTools: [
      { name: "read_file", tokens: 2_100 },
      { name: "exec_command", tokens: 1_180 },
      { name: "edit_file", tokens: 590 },
    ],
    topFiles: [
      { path: "src/rag.ts", tokens: 1_640, ops: { read: 1, edit: 1, write: 0 } },
      { path: "test/rag.test.ts", tokens: 460, ops: { read: 1, edit: 0, write: 0 } },
    ],
    contextClosed: false,
    compactionThreshold: 800_000,
  };

  // Thirty days of usage: the docs Agent most days on the default model, the notes Agent on
  // a few, and a couple of days on the Anthropic model — enough to draw every chart.
  const rnd = seeded(2026);
  const usage: UsageDay[] = [];
  for (let day = 29; day >= 0; day -= 1) {
    const date = dayKey(ago(day));
    const busy = day % 7 !== 0 && day % 7 !== 6;
    const scale = busy ? 1 : 0.25;
    const docsRequests = Math.round((6 + rnd() * 14) * scale);
    usage.push({
      date,
      agentId: IDS.agents.docs,
      sessionId: day === 0 ? IDS.sessions.done : IDS.sessions.older[day % 4]!,
      provider: DEFAULT_MODEL.provider,
      modelId: DEFAULT_MODEL.modelId,
      cacheRead: Math.round(docsRequests * (18_000 + rnd() * 9_000)),
      cacheWrite: Math.round(docsRequests * (2_000 + rnd() * 1_500)),
      output: Math.round(docsRequests * (900 + rnd() * 700)),
      requests: docsRequests,
      completed: docsRequests - (rnd() < 0.15 ? 1 : 0),
      aborted: rnd() < 0.1 ? 1 : 0,
    });
    if (day % 3 === 0) {
      const notesRequests = Math.round((2 + rnd() * 5) * scale);
      usage.push({
        date,
        agentId: IDS.agents.notes,
        sessionId: IDS.sessions.notes[day % 2]!,
        provider: "anthropic",
        modelId: "claude-sonnet-5",
        cacheRead: Math.round(notesRequests * (12_000 + rnd() * 6_000)),
        cacheWrite: Math.round(notesRequests * (1_500 + rnd() * 900)),
        output: Math.round(notesRequests * (1_400 + rnd() * 900)),
        requests: notesRequests,
        completed: notesRequests,
        aborted: 0,
      });
    }
  }
  const usageErrors: UsageErrorItem[] = [
    {
      ts: iso(ago(0, 95)),
      firstTs: iso(ago(0, 180)),
      count: 4,
      source: "llm",
      code: "rate_limited",
      kind: "expected",
      message: "429 Too Many Requests from api.deepseek.com; retried after 8s.",
    },
    {
      ts: iso(ago(2, 40)),
      firstTs: iso(ago(2, 40)),
      count: 1,
      source: "http",
      code: "file_too_large",
      kind: "expected",
      message: "attachment exceeds the 100 MB limit (142 MB).",
    },
    {
      ts: iso(ago(5, 12)),
      firstTs: iso(ago(5, 12)),
      count: 1,
      source: "runtime",
      code: "internal",
      kind: "unexpected",
      message:
        "TypeError: cannot read properties of undefined (reading 'source') at rank (src/rag.ts:14).",
    },
  ];

  // The cleanup mode's own clock: a bill written half an hour ago (its day still ahead of it), one
  // applied with the day before, and a trash entry that a two-week retention has run out on.
  const storagePlanWrittenMs = ago(0, 30);
  const storageAppliedPlanMs = ago(1, 90);
  const storageStaleTrashMs = ago(20);

  // The admin's two notices: one to everybody, already read by one account, and one to this
  // account alone and still unread — so the account menu's badge shows 1 and both scopes render.
  const notices: AdminNotificationInfo[] = [
    {
      id: 2,
      scope: "user",
      userId: IDS.users.admin,
      title: L("密钥快到期了", "Your key expires soon"),
      body: L(
        "模型页那把 OpenAI 的 key 还有 5 天到期，记得换新的一把。",
        "The OpenAI key on the Models page expires in five days — swap in a new one.",
      ),
      sentBy: IDS.users.member,
      sentAt: iso(ago(0.05)),
      readCount: 0,
      recipients: 1,
    },
    {
      id: 1,
      scope: "global",
      title: L("周六凌晨维护", "Maintenance on Saturday"),
      body: L(
        "这台服务器周六 02:00–04:00 做维护，期间会话可能短暂断开。",
        "This server is under maintenance Saturday 02:00–04:00; Sessions may drop briefly.",
      ),
      sentBy: IDS.users.member,
      sentAt: iso(ago(1.1)),
      readAt: iso(ago(1.05)),
      readCount: 1,
      recipients: 2,
    },
  ];

  return {
    lang,
    now,
    user,
    users: [user, member],
    notices,
    me: {
      previewIsolated: true,
      desktopMode: false,
      sessionVia: "password",
      uploadLimits: {
        attachmentMaxMb: 100,
        attachmentTotalMb: 120,
        attachmentMaxCount: 20,
        imageMaxMb: 20,
        imageMaxCount: 20,
        videoMaxMb: 32,
        attachmentLimitMinMb: 1,
        attachmentLimitMaxMb: 200,
      },
      companyMode: false,
    },
    prefs: {
      lastProjectId: IDS.project,
      credentialGuideSeen: true,
      initialPasswordBannerDismissed: true,
      workMode: "dev",
    },
    serverSettings: {
      proxyForApp: true,
      proxyForAgent: true,
      proxyUrl: null,
      attachmentMaxMb: 100,
      attachmentTotalMb: 120,
      companyMode: false,
      agentApiEnabled: true,
    },
    // A configured speech model, so the settings page opens on a filled form: the default
    // gateway's address, its one model, and a key that is reported as stored rather than shown.
    asrConfig: {
      baseUrl: "https://tokendance.space",
      model: "qwen-audio-3.1-asr-flash-streaming",
      hasKey: true,
    },
    // A configured real-time voice model too, so the pet offers its call button and the settings
    // page opens on a filled form: the provider's own site, one of its realtime models, a voice,
    // and a key reported as stored rather than shown.
    realtimeConfig: {
      baseUrl: "https://dashscope.aliyuncs.com",
      model: "qwen3.8-omni-flash-realtime",
      voice: "Tina",
      hasKey: true,
    },
    // The translation model beside them on the 语音和翻译 page, opened on the server's defaults
    // with a key reported as stored rather than shown.
    translationConfig: {
      baseUrl: "https://tokendance.space/gateway/v1",
      model: "deepseek-v4.1-flash",
      hasKey: true,
    },
    // A ledger with one of everything the page has a branch for: a class that is never a
    // candidate, three that are, a duplicate-looking environment pair, and one path the scan
    // could not read (the page shows its gaps rather than rounding them away).
    storageReport: {
      root: "/home/demo/.adelie/data",
      scannedAt: iso(ago(0)),
      totalBytes: 5_819_900_000,
      classes: [
        {
          class: "protected",
          bytes: 19_700_000,
          files: 1269,
          entries: 43,
          candidateEntries: 0,
          candidateBytes: 0,
        },
        {
          class: "tmp_workspaces",
          bytes: 591_500_000,
          files: 23_731,
          entries: 83,
          candidateEntries: 2,
          candidateBytes: 2_360_000,
        },
        {
          class: "session_drafts",
          bytes: 1_500_000_000,
          files: 56_181,
          entries: 282,
          candidateEntries: 1,
          candidateBytes: 3_460_000,
        },
        {
          class: "traces",
          bytes: 462_300_000,
          files: 3344,
          entries: 51,
          candidateEntries: 0,
          candidateBytes: 0,
        },
        {
          class: "shared_env",
          bytes: 3_220_000_000,
          files: 101_755,
          entries: 28,
          candidateEntries: 0,
          candidateBytes: 0,
        },
        { class: "trash", bytes: 0, files: 0, entries: 0, candidateEntries: 0, candidateBytes: 0 },
        {
          class: "database",
          bytes: 23_900_000,
          files: 3,
          entries: 3,
          candidateEntries: 0,
          candidateBytes: 0,
        },
        {
          class: "other",
          bytes: 2_500_000,
          files: 13,
          entries: 5,
          candidateEntries: 0,
          candidateBytes: 0,
        },
      ],
      candidates: [
        {
          path: `${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-8e8a3ace`,
          class: "tmp_workspaces",
          bytes: 1_442_000,
          files: 12,
          lastModifiedAt: iso(ago(2, 30)),
          referenced: false,
          rules: ["unreferenced"],
        },
        // The class's second candidate, so the two that the class summary above counts are both
        // listed — and so a scan of this world writes the same bill the cleanup fixtures hold.
        {
          path: `${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-71c0be14`,
          class: "tmp_workspaces",
          bytes: 918_000,
          files: 7,
          lastModifiedAt: null,
          referenced: false,
          rules: ["empty", "unreferenced"],
        },
        {
          path: `${IDS.project}/agents/${IDS.agents.docs}/scratchpad/session-2026-09-30-10-00-00-1a2b3c4d`,
          class: "session_drafts",
          bytes: 3_460_000,
          files: 5,
          lastModifiedAt: null,
          referenced: false,
          rules: ["orphan"],
        },
      ],
      sharedEnvGroups: [
        {
          kind: "name",
          key: "playwright",
          members: [
            `${IDS.project}/agents/${IDS.agents.docs}/shared_env/playwright`,
            `${IDS.project}/agents/${IDS.agents.notes}/shared_env/playwright`,
          ],
          bytes: 243_000_000,
        },
      ],
      disk: { freeBytes: 8_100_000_000, totalBytes: 52_700_000_000 },
      unreadable: [`${IDS.project}/agents/${IDS.agents.notes}/scratchpad/sealed`],
    },
    storageSettings: {
      enabled: false,
      trashTtlDays: 14,
      pins: [],
    },
    // Two bills, newest first, sharing the ledger's clock above. The newest is still open — nothing
    // applied it and its day has not passed — so a page that is reloaded adopts it rather than
    // showing nothing; the older one was applied and is spent, which is what the "a bill is good
    // for one run" sentence and the "nothing to review" branch are for.
    storagePlans: [
      {
        id: planId(storagePlanWrittenMs, "4f2a1c"),
        root: "/home/demo/.adelie/data",
        createdAt: iso(storagePlanWrittenMs),
        expiresAt: iso(storagePlanWrittenMs + DAY),
        fingerprint: "9f1c0b7ad4e25360c2a8b1f0d7e64a39",
        totalBytes: 1_442_000 + 918_000 + 3_460_000,
        entries: [
          {
            path: `${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-8e8a3ace`,
            class: "tmp_workspaces",
            bytes: 1_442_000,
            files: 12,
            lastModifiedAt: iso(ago(2, 30)),
            rules: ["unreferenced"],
            fingerprint: "3b7d19c4028fe64a1c05d9b8e7f30215",
            executable: true,
          },
          // A second temporary Workspace, so "select all of this class" has more than one row to
          // take — and a candidate the ledger's own list does not show (that list is capped).
          {
            path: `${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-71c0be14`,
            class: "tmp_workspaces",
            bytes: 918_000,
            files: 7,
            lastModifiedAt: null,
            rules: ["empty", "unreferenced"],
            fingerprint: "c4a0e1735bd9f28640e1a7b3cd920f58",
            executable: true,
          },
          // The class this version only reports: drawn with its price tag beside it, and with a
          // box that cannot be ticked, which is the state the page has to be able to show.
          {
            path: `${IDS.project}/agents/${IDS.agents.docs}/scratchpad/session-2026-09-30-10-00-00-1a2b3c4d`,
            class: "session_drafts",
            bytes: 3_460_000,
            files: 5,
            lastModifiedAt: iso(ago(9, 40)),
            rules: ["orphan"],
            fingerprint: "7e2b68d1f0c395a8be47120df6a3c8e9",
            executable: false,
          },
        ],
        excluded: [],
        executableClasses: ["tmp_workspaces"],
        appliedAt: null,
        appliedPaths: [],
        usable: true,
        expired: false,
      },
      {
        id: planId(storageAppliedPlanMs, "9d13e7"),
        root: "/home/demo/.adelie/data",
        createdAt: iso(storageAppliedPlanMs),
        expiresAt: iso(storageAppliedPlanMs + DAY),
        fingerprint: "1d6fa309c8b7e4250af13d9c6b28e740",
        totalBytes: 2_140_000,
        entries: [
          {
            path: `${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-0c7f19aa`,
            class: "tmp_workspaces",
            bytes: 2_140_000,
            files: 33,
            lastModifiedAt: iso(ago(1, 200)),
            rules: ["unreferenced"],
            fingerprint: "a80c35e1b7d42f9603c8ae51d709b2f4",
            executable: true,
          },
        ],
        excluded: [],
        executableClasses: ["tmp_workspaces"],
        appliedAt: iso(storageAppliedPlanMs),
        appliedPaths: [`${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-0c7f19aa`],
        usable: false,
        expired: true,
      },
    ],
    // What a move put aside. The first entry is the tree the applied bill above moved, and is
    // inside the retention; the second is past it, so both purge routes — this entry, and
    // everything past the retention — have something to act on. Restoring either puts its trees
    // back and takes the entry away, as the server does once the entry holds nothing.
    storageTrash: [
      {
        id: trashId(storageAppliedPlanMs),
        createdAt: iso(storageAppliedPlanMs),
        planId: planId(storageAppliedPlanMs, "9d13e7"),
        bytes: 2_140_000,
        files: 33,
        items: [
          {
            path: `${IDS.project}/agents/${IDS.agents.docs}/workspaces/tmp-0c7f19aa`,
            class: "tmp_workspaces",
            bytes: 2_140_000,
            files: 33,
          },
        ],
        expired: false,
      },
      {
        id: trashId(storageStaleTrashMs),
        createdAt: iso(storageStaleTrashMs),
        planId: planId(storageStaleTrashMs, "b71e35"),
        bytes: 620_000,
        files: 9,
        items: [
          {
            path: `${IDS.project}/agents/${IDS.agents.notes}/scratchpad/session-2026-09-18-15-58-00-5f0c7a91`,
            class: "session_drafts",
            bytes: 620_000,
            files: 9,
          },
        ],
        expired: true,
      },
    ],
    project,
    members: [
      { userId: user.userId, role: "owner", createdAt: project.createdAt },
      { userId: member.userId, role: "member", createdAt: iso(ago(30)) },
    ],
    agents,
    agentConfigs: {
      [IDS.agents.docs]: agentConfig(agents[0]!, true),
      [IDS.agents.notes]: agentConfig(agents[1]!, false),
    },
    models: modelsResponse,
    sessions,
    schedules,
    library,
    pluginFiles,
    installed,
    installedPlugins,
    pluginIndex,
    readmes,
    benchmarks,
    benchmarkCases,
    caseFiles,
    machines,
    devices,
    version,
    update,
    memory,
    vault,
    userVault,
    agentApi,
    workspace,
    chatDefaults,
    commandPolicy,
    pluginConfig,
    probeTargets,
    dirs,
    context,
    usage,
    usageErrors,
  };
}

// ---------------------------------------------------------------------------------------------
// The API tab's Try it: one run's AMSP stream
// ---------------------------------------------------------------------------------------------

/** The Session the demo's Try it runs open. */
export const TRY_SESSION_ID = "session-2026-10-09-09-30-00-7d2e41c8";

/** `date`'s own format, in UTC: `Fri Oct  9 09:30:00 UTC 2026`. */
function dateOutput(ms: number): string {
  const d = new Date(ms);
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  const month = d.toLocaleString("en", { month: "short", timeZone: "UTC" });
  const date = String(d.getUTCDate()).padStart(2, " ");
  const time = d.toISOString().slice(11, 19);
  return `${day} ${month} ${date} ${time} UTC ${d.getUTCFullYear()}`;
}

/**
 * The body the try route streams, as `data:` lines and `[DONE]`: the example question answered
 * by running `date` over two Requests — the tool call's fragments and the complete call, its
 * result, then the answer's fragments and the complete answer, so the rendered view has
 * fragments to merge; a run that continues a Session gets one answer in one Request.
 */
export function amspTryStream(
  body: unknown,
  run: { agent: string; lang: Lang; now: number },
): string {
  const { agent, lang, now } = run;
  const L = <T>(zh: T, en: T): T => (lang === "zh" ? zh : en);
  const sessionField = (body as { session_id?: unknown } | null)?.session_id;
  const sessionId = typeof sessionField === "string" ? sessionField : TRY_SESSION_ID;
  let clock = now;
  const at = (stepMs: number) => new Date((clock += stepMs)).toISOString();
  const usage = (output: number, total: number, cacheRead: number) => ({
    cache_read: cacheRead,
    cache_write: 0,
    output,
    total,
  });
  const started: AmspEvent = {
    type: "run.started",
    at: at(0),
    session_id: sessionId,
    agent,
  };
  let events: AmspEvent[];
  if (typeof sessionField === "string") {
    const answer = usage(38, 3120, 2944);
    events = [
      started,
      { type: "request.started", at: at(120), request: 1 },
      {
        type: "text.done",
        at: at(1400),
        role: "assistant",
        text: L(
          "演示数据只回答第一个问题；真实的 Agent 会在这里接着同一个会话作答。",
          "The demo answers only the first question; a real agent would carry on this conversation here.",
        ),
        stop_reason: "completed",
      },
      { type: "request.done", at: at(20), request: 1, status: "completed", usage: answer },
      {
        type: "run.done",
        at: at(10),
        status: "completed",
        requests: 1,
        usage: answer,
        session_usage: usage(124, 5848, 5184),
      },
    ];
  } else {
    const call = usage(31, 1376, 1152);
    const answer = usage(55, 1352, 1088);
    const clockText = dateOutput(now + 1900);
    const answerText = L(
      `现在是 ${clockText.slice(11, 16)}（UTC），${new Date(now).getUTCFullYear()} 年 ${new Date(now).getUTCMonth() + 1} 月 ${new Date(now).getUTCDate()} 日。`,
      `It is ${clockText.slice(11, 16)} UTC on ${clockText.slice(0, 10)}, ${new Date(now).getUTCFullYear()}.`,
    );
    // The answer as a model streams it: three fragments, then the complete text.
    const third = Math.ceil(answerText.length / 3);
    const fragments = [0, 1, 2].map((i) => answerText.slice(i * third, (i + 1) * third));
    events = [
      started,
      {
        type: "context.opened",
        at: at(60),
        session_id: sessionId,
        provider: "anthropic",
        model_id: "claude-sonnet-5",
        context_window: 200000,
      },
      {
        type: "tools.ready",
        at: at(20),
        tools: ["exec_command", "read_file", "write_file", "edit_file", "web_fetch"].map(
          (name) => ({ name, description: "" }),
        ),
      },
      { type: "request.started", at: at(40), request: 1 },
      {
        type: "tool_call.delta",
        at: at(1200),
        tool_call_id: "toolu_try_date",
        name: "exec_command",
        arguments: '{"cmd": ',
      },
      {
        type: "tool_call.delta",
        at: at(200),
        tool_call_id: "toolu_try_date",
        name: "",
        arguments: '"date"}',
      },
      {
        type: "tool_call.done",
        at: at(100),
        tool_call_id: "toolu_try_date",
        name: "exec_command",
        arguments: '{"cmd":"date"}',
        stop_reason: "completed",
      },
      {
        type: "tool_result.done",
        at: at(260),
        tool_call_id: "toolu_try_date",
        output: `${clockText}\n`,
        stop_reason: "completed",
      },
      { type: "request.done", at: at(10), request: 1, status: "completed", usage: call },
      { type: "request.started", at: at(30), request: 2 },
      ...fragments.map((text): AmspEvent => ({
        type: "text.delta",
        at: at(400),
        role: "assistant",
        text,
      })),
      {
        type: "text.done",
        at: at(10),
        role: "assistant",
        text: answerText,
        stop_reason: "completed",
      },
      { type: "request.done", at: at(20), request: 2, status: "completed", usage: answer },
      {
        type: "run.done",
        at: at(10),
        status: "completed",
        requests: 2,
        usage: usage(86, 2728, 2240),
        session_usage: usage(86, 2728, 2240),
      },
    ];
  }
  return [...events.map((e) => JSON.stringify(e)), "[DONE]"].map((d) => `data: ${d}\n\n`).join("");
}
