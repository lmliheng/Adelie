/**
 * Every endpoint the Web App calls (`packages/web/src/api/endpoints.ts`), answered from the
 * demo store. Reads answer the fixtures; writes mutate them where the app shows the result
 * (a renamed Session, a saved model table, a new schedule) and answer `demo_read_only` where
 * the operation would need a machine, a registry or a provider behind it. Each handler's
 * return is annotated with the contract type it stands for, so a DTO change fails here
 * before it fails in the app.
 *
 * Grouped as endpoints.ts groups them, in its order.
 */
import type {
  AdminNotificationInfo,
  AdminNotificationResponse,
  AdminNotificationsResponse,
  AdminUserCreateResponse,
  AdminUsersResponse,
  AgentApiKeyCreateResponse,
  AgentApiKeyInfo,
  AgentApiResponse,
  AgentApiSettings,
  AgentConfigResponse,
  AgentCreateResponse,
  AgentDeleteResponse,
  AgentDeletionInfo,
  AgentHooksResponse,
  AgentKernelUpdateResponse,
  AgentPluginsInstallResponse,
  AgentSchedulesConfigDto,
  AgentSkillsConfigDto,
  AgentSkillsResponse,
  AgentsResponse,
  AgentVaultConfigDto,
  AllProjectSchedulesResponse,
  AppCenterLayout,
  AppCenterLayoutResponse,
  AppCenterResponse,
  AppCenterShortcut,
  ApprovalMode,
  AsrConfigResponse,
  AsrTestResponse,
  AsrTranscribeResponse,
  AttachmentUploadResponse,
  AuthResponse,
  BenchmarkCasesResponse,
  BuiltinBrowserHistoryResponse,
  BuiltinBrowserImportSourcesResponse,
  BuiltinBrowserSettings,
  BuiltinBrowserStatus,
  BenchmarkCreateResponse,
  BenchmarksResponse,
  CaseMaterial,
  ChatDefaultsDto,
  CommandPolicyDto,
  DefaultModelResponse,
  DesktopLoginItemStatusResponse,
  DesktopPetStatusResponse,
  DesktopTitleBarStatusResponse,
  DesktopTrayStatusResponse,
  DesktopUpdateStatusResponse,
  DeviceCommandResponse,
  DeviceDetailResponse,
  DeviceEventListResponse,
  DeviceGrantsResponse,
  DevicePermissionResponse,
  DevicesResponse,
  DeviceView,
  DirectorySkillsResponse,
  DirCreateResponse,
  DirDeleteResponse,
  DirListResponse,
  EndpointModelListResponse,
  FeedbackConfigResponse,
  FeedbackResponse,
  FilesStatResponse,
  GoalResponse,
  InstallResponse,
  InstalledPluginsResponse,
  MachinesResponse,
  MachinesUseResponse,
  McpServerTestResponse,
  MemberAddResponse,
  MembersResponse,
  MemoryFileResponse,
  MemoryFilesResponse,
  MemoryImportResponse,
  MemoryOverviewResponse,
  MemoryScopeExport,
  MeResponse,
  MessagesResponse,
  MultipartUploadStartResponse,
  MessagingBindingsResponse,
  ModelBalanceResponse,
  ModelExchangesResponse,
  ModelProtocolDetectResponse,
  ModelsResponse,
  ModelTestResponse,
  ModelUserKeyAssignResponse,
  ModelVisionDetectResponse,
  NotificationInfo,
  NotificationsResponse,
  ImportedThemesResponse,
  ThemeRegistryResponse,
  OrganizationsResponse,
  PluginConfigActionResponse,
  PluginConfigResponse,
  PluginDirectoryResponse,
  PluginFilesResponse,
  PluginIndexResponse,
  PluginLibraryResponse,
  PluginReadmeResponse,
  PrefsResponse,
  ProjectSchedulesResponse,
  ProjectsResponse,
  ProjectUpdateResponse,
  ProxyProbeResponse,
  ProxyProbeTargetsResponse,
  RealtimeConfigResponse,
  RealtimeStatusResponse,
  RealtimeTestResponse,
  RestartResponse,
  RetryNowResponse,
  ScheduleItem,
  SchedulesResponse,
  SemanticIdSuggestResponse,
  ServerSettingsResponse,
  SessionBatchResult,
  SessionCategory,
  SessionCategoryCounts,
  SessionContextResponse,
  SessionCreateResponse,
  SessionForkResponse,
  SessionInfo,
  SessionProcessesResponse,
  SessionResponse,
  SessionTodosPutRequest,
  SessionTodosResponse,
  SessionsBatchResponse,
  SessionsResponse,
  SessionTracesResponse,
  SshHostResponse,
  SshPasswordHostResponse,
  SshPasswordProbeResponse,
  StorageApplyResponse,
  StoragePlanEntryView,
  StoragePlanResponse,
  StoragePlansResponse,
  StoragePlanView,
  StoragePurgeResponse,
  StorageReportResponse,
  StorageRestoreResponse,
  StorageSettingsResponse,
  StorageTrashResponse,
  StreamWritesResponse,
  SubagentMessageResponse,
  TaskCreateResponse,
  TraceAnalysisResponse,
  TraceBundle,
  TraceEventsResponse,
  TraceImportResponse,
  TranslationConfigResponse,
  TranslationTestResponse,
  UpdateCheckResponse,
  UpdateJobStatus,
  UpdateProfileResponse,
  UsageErrorIgnoreAdded,
  UsageErrorIgnoreRule,
  UsageErrorIgnores,
  UsageErrorsClearResponse,
  UsageErrorsPage,
  UsageGranularity,
  UsageGroupBy,
  UsageModelTotals,
  UsageResponse,
  UsageSessionDay,
  UsageSessionDays,
  RunningSessionsResponse,
  UserInfo,
  VaultResponse,
  VersionHistoryResponse,
  VersionResponse,
  WorkflowInfo,
  WorkspaceFilesResponse,
  WorkspaceSearchResponse,
} from "@adelie/server/api";
// The catalog decides which groups publish a balance, as it does on the server.
import { providerInfo } from "../../../../core/dist/state/model-catalog.js";
import { READ_ONLY } from "./errors";
import { amspTryStream, dayKey, planId, trashId } from "./fixtures";
import type { DemoFixtures, UsageDay } from "./fixtures";
import { IDS } from "./ids";
import { empty, fail, json, raw, Router } from "./router";
import type { Answer, RequestContext } from "./router";
import type { DemoStore } from "./store";
import { payloadOf } from "./types";
import type { OmniMessage } from "./types";

type Ctx = RequestContext;

const record = (body: unknown): Record<string, unknown> =>
  typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};

/** Names of in-flight chunked uploads in the demo, so completion can answer with the submitted name. */
const multipartDrafts = new Map<string, string>();

const str = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

/**
 * The account's inbox, derived from the sender's rows: the global notices plus the ones this
 * account was named in, newest first. The admin-only fields (`readCount`, `recipients`) are
 * dropped — the reader's view is what the server sends it.
 */
function inboxOf(store: DemoStore): NotificationsResponse {
  const userId = store.f.user.userId;
  const notifications: NotificationInfo[] = store.f.notices
    .filter((row) => row.scope === "global" || row.userId === userId)
    .map((row) => ({
      id: row.id,
      scope: row.scope,
      ...(row.userId !== undefined ? { userId: row.userId } : {}),
      title: row.title,
      body: row.body,
      sentBy: row.sentBy,
      sentAt: row.sentAt,
      ...(row.readAt !== undefined ? { readAt: row.readAt } : {}),
    }));
  return { notifications, unread: notifications.filter((row) => row.readAt === undefined).length };
}

/** The notices this account may act on — what `inboxOf` shows, as the rows themselves. */
function visibleNotices(store: DemoStore): AdminNotificationInfo[] {
  const userId = store.f.user.userId;
  return store.f.notices.filter((row) => row.scope === "global" || row.userId === userId);
}

/**
 * Where the provider's WebSocket sits for a configured site — the server's own rule, minus its
 * refusals: Alibaba's sites serve the models one path shorter, the reseller's gateway is the
 * default shape. The gallery only needs a plausible string to render next to the check.
 */
function asrEndpoint(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    return "wss://tokendance.space/gateway/alibaba/api-ws/v1/inference";
  }
  const bailian = url.hostname === "aliyuncs.com" || url.hostname.endsWith(".aliyuncs.com");
  const scheme = url.protocol === "http:" ? "ws:" : "wss:";
  return `${scheme}//${url.host}${bailian ? "/api-ws/v1/inference" : "/gateway/alibaba/api-ws/v1/inference"}`;
}

/** Where the translation check asks: the configured site plus the chat-completions path. */
function translationEndpoint(baseUrl: string): string {
  return `${baseUrl.trim().replace(/\/+$/, "")}/chat/completions`;
}

/**
 * Where the call's WebSocket sits for a configured site — the server's own rule again: only the
 * site's origin is taken, the path is fixed, and the model rides in the query string. The gallery
 * only needs a plausible string to render next to the check.
 */
function realtimeEndpoint(baseUrl: string, model: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    return "wss://dashscope.aliyuncs.com/api-ws/v1/realtime?model=qwen3.8-omni-flash-realtime";
  }
  const scheme = url.protocol === "http:" ? "ws:" : "wss:";
  return `${scheme}//${url.host}/api-ws/v1/realtime?model=${encodeURIComponent(model)}`;
}

/** Function declarations rather than arrows: only those narrow control flow as `never` calls. */
function readOnly(what: string): never {
  return fail(409, READ_ONLY, `The gallery's demo cannot ${what}; it has no server behind it.`);
}

function notFound(what: string): never {
  return fail(404, "not_found", `${what} not found.`);
}

/**
 * The classes the reviewed cleanup may actually move — core's `EXECUTABLE_STORAGE_CLASSES`, which
 * this file cannot import (that module reaches for `node:crypto`, and the gallery runs in a
 * browser). A class outside this list is on a bill to be read and not acted on, which is a state
 * the page draws, so the demo keeps the same one-class answer the server gives.
 */
const EXECUTABLE_CLASSES = ["tmp_workspaces"] as const;

/** The mode gates every storage write, as it does on the server: off means nothing may be planned. */
function assertStorageMode(store: DemoStore): void {
  if (!store.f.storageSettings.enabled) {
    fail(409, "storage_mode_off", "Cleanup mode is off, so this is not available.");
  }
}

/** One of the demo's bills by id, or the same 404 the server answers with. */
function findPlan(store: DemoStore, planId: string): StoragePlanView {
  const plan = store.f.storagePlans.find((candidate) => candidate.id === planId);
  if (plan === undefined) {
    fail(404, "plan_not_found", "No plan with that id. Scan again for a new bill.");
  }
  return plan;
}

/** Adds or removes one pin, keeping the list sorted the way the server's does. */
function changePin(store: DemoStore, path: string, pinned: boolean): void {
  const current = store.f.storageSettings.pins;
  store.f.storageSettings.pins = pinned
    ? [...new Set([...current, path])].sort()
    : current.filter((existing) => existing !== path);
}

/** A short deterministic digest, for the fingerprints a bill carries. Not a security boundary. */
function mockFingerprint(...parts: (string | number)[]): string {
  let hash = 0x811c9dc5;
  for (const char of parts.join("\n")) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0").repeat(4);
}

/** Bills scanned in this session, so two ids of the same second do not collide. */
let scans = 0;

/**
 * A scan, as the server writes one: the ledger's candidates, minus the paths somebody pinned. The
 * demo has no disk to walk, so the candidates ARE the scan — which is why a pinned path really does
 * disappear from the next bill here, exactly as it would there.
 */
function scanStoragePlan(f: DemoFixtures, nowMs: number): StoragePlanView {
  scans += 1;
  const pins = new Set(f.storageSettings.pins);
  const excluded: string[] = [];
  const entries: StoragePlanEntryView[] = [];
  for (const candidate of f.storageReport.candidates) {
    if (candidate.rules.length === 0) continue;
    if (pins.has(candidate.path)) {
      excluded.push(candidate.path);
      continue;
    }
    entries.push({
      path: candidate.path,
      class: candidate.class,
      bytes: candidate.bytes,
      files: candidate.files,
      lastModifiedAt: candidate.lastModifiedAt,
      rules: candidate.rules,
      fingerprint: mockFingerprint(candidate.path, candidate.bytes),
      executable: (EXECUTABLE_CLASSES as readonly string[]).includes(candidate.class),
    });
  }
  const suffix = ((scans * 0x9e3779b1) >>> 0).toString(16).padStart(6, "0").slice(-6);
  return {
    id: planId(nowMs, suffix),
    root: f.storageReport.root,
    createdAt: new Date(nowMs).toISOString(),
    // The same day the server gives a bill: it describes one instant, and a day is how long that
    // description is worth acting on.
    expiresAt: new Date(nowMs + 86_400_000).toISOString(),
    fingerprint: mockFingerprint(nowMs, entries.map((entry) => entry.fingerprint).join("\n")),
    totalBytes: entries.reduce((sum, entry) => sum + entry.bytes, 0),
    entries,
    excluded,
    executableClasses: [...EXECUTABLE_CLASSES],
    appliedAt: null,
    appliedPaths: [],
    usable: true,
    expired: false,
  };
}

/** The cost of a Token bucket at the demo's default rates (USD per million). */
function costOf(day: Pick<UsageDay, "cacheRead" | "cacheWrite" | "output" | "provider">): number {
  const rate =
    day.provider === "anthropic"
      ? { cacheRead: 0.2, cacheWrite: 2.5, output: 10 }
      : { cacheRead: 0.0057, cacheWrite: 0.2857, output: 1.1429 };
  return (
    (day.cacheRead * rate.cacheRead + day.cacheWrite * rate.cacheWrite + day.output * rate.output) /
    1_000_000
  );
}

export const router = new Router();

// ---------------------------------------------------------------------------------------------
// Auth & user
// ---------------------------------------------------------------------------------------------

router
  .public("/api/auth/login", "/api/auth/logout", "/api/install", "/api/version")
  .post("/api/auth/login", ({ store, body }): AuthResponse => {
    const { userId, password } = record(body);
    if (str(password).length === 0) fail(401, "invalid_credentials", "Wrong user id or password.");
    if (userId !== undefined && userId !== store.f.user.userId) {
      fail(401, "invalid_credentials", "Wrong user id or password.");
    }
    store.signedIn = true;
    return { user: store.f.user };
  })
  .post("/api/auth/logout", ({ store }) => {
    store.signedIn = false;
    return empty();
  })
  .get("/api/install", (): InstallResponse => ({ installId: "gallery-demo" }))
  .get("/api/me", ({ store }): MeResponse => ({ user: store.f.user, ...store.f.me }))
  .put("/api/me/password", () => empty())
  .put("/api/me/profile", ({ store, body }): UpdateProfileResponse => {
    const patch = record(body);
    const user: UserInfo = { ...store.f.user };
    if (patch.displayName === null) delete user.displayName;
    else if (typeof patch.displayName === "string") user.displayName = patch.displayName;
    if (patch.avatar === null) delete user.avatar;
    else if (typeof patch.avatar === "string") user.avatar = patch.avatar;
    store.f.user = user;
    return { user };
  })
  .get("/api/me/prefs", ({ store }): PrefsResponse => ({ prefs: store.f.prefs }))
  .put("/api/me/prefs", ({ store, body }): PrefsResponse => {
    store.f.prefs = { ...store.f.prefs, ...record(body) };
    return { prefs: store.f.prefs };
  });

// ---------------------------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------------------------

router
  .get("/api/admin/users", ({ store }): AdminUsersResponse => ({ users: store.f.users }))
  .post("/api/admin/users", ({ store, body }): unknown => {
    const userId = str(record(body).userId, "new-user");
    const user: UserInfo = {
      userId,
      isAdmin: false,
      passwordIsInitial: true,
      createdAt: new Date().toISOString(),
    };
    store.f.users.push(user);
    return json({ user } satisfies AdminUserCreateResponse, 201);
  })
  .post("/api/admin/users/:userId/password", () => empty())
  .delete("/api/admin/users/:userId", ({ store, params }) => {
    store.f.users = store.f.users.filter((u) => u.userId !== params.userId);
    return empty();
  })
  // Admin notices: every signed-in account's own inbox, and the admin's sent list beside it. The
  // server's audience rule is reproduced here — a `user` notice is only ever visible to the
  // account it names, and a blank title or body is refused rather than stored.
  .get("/api/notifications", ({ store }): NotificationsResponse => inboxOf(store))
  .post("/api/notifications/:id/read", ({ store, params }): NotificationsResponse => {
    const row = visibleNotices(store).find((n) => n.id === Number(params.id));
    if (!row)
      return fail(404, "notification_not_found", `No notice ${params.id} for this account.`);
    row.readAt = new Date().toISOString();
    return inboxOf(store);
  })
  .post("/api/notifications/read-all", ({ store }): NotificationsResponse => {
    const at = new Date().toISOString();
    for (const row of visibleNotices(store)) row.readAt ??= at;
    return inboxOf(store);
  })
  .get("/api/admin/notifications", ({ store }): AdminNotificationsResponse => ({
    notifications: store.f.notices,
    limits: { title: 120, body: 2000 },
  }))
  .post("/api/admin/notifications", ({ store, body }): Answer => {
    const payload = record(body);
    const scope = str(payload.scope) === "user" ? "user" : "global";
    const title = str(payload.title).trim();
    const text = str(payload.body).trim();
    if (title === "" || text === "") fail(400, "bad_request", "title and body must not be blank.");
    const row: AdminNotificationInfo = {
      id: store.f.notices.reduce((max, n) => Math.max(max, n.id), 0) + 1,
      scope,
      ...(scope === "user" ? { userId: str(payload.userId, store.f.user.userId) } : {}),
      title,
      body: text,
      sentBy: store.f.user.userId,
      sentAt: new Date().toISOString(),
      readCount: 0,
      recipients: scope === "user" ? 1 : store.f.users.length,
    };
    store.f.notices.unshift(row);
    return json({ notification: row } satisfies AdminNotificationResponse, 201);
  })
  .delete("/api/admin/notifications/:id", ({ store, params }): Answer => {
    const id = Number(params.id);
    const before = store.f.notices.length;
    store.f.notices = store.f.notices.filter((n) => n.id !== id);
    if (store.f.notices.length === before)
      fail(404, "notification_not_found", `No notice ${params.id}.`);
    return empty();
  })
  .get("/api/admin/settings", ({ store }): ServerSettingsResponse => ({
    settings: store.f.serverSettings,
  }))
  // Speech input: the masked read, the save, the settings page's connectivity check and the
  // composer's transcription. The key stays write-only here as it is on the server — a save
  // records that one is stored, never what it is. There is no provider behind the gallery, so
  // the check answers from what the form would save rather than from a real call.
  .get("/api/asr/config", ({ store }): AsrConfigResponse => ({ config: store.f.asrConfig }))
  .put("/api/asr/config", ({ store, body }): AsrConfigResponse => {
    const update = record(body);
    const baseUrl = str(update.baseUrl).trim();
    const model = str(update.model).trim();
    if (baseUrl !== "") store.f.asrConfig.baseUrl = baseUrl;
    if (model !== "") store.f.asrConfig.model = model;
    if (str(update.apiKey).trim() !== "") store.f.asrConfig.hasKey = true;
    return { config: store.f.asrConfig };
  })
  .post("/api/asr/test", ({ store, body }): AsrTestResponse => {
    const request = record(body);
    const named = str(request.baseUrl).trim();
    const baseUrl = named !== "" ? named : store.f.asrConfig.baseUrl;
    const ok = str(request.apiKey).trim() !== "" || store.f.asrConfig.hasKey;
    return {
      ok,
      message: ok ? "" : "Could not reach the speech service.",
      endpoint: asrEndpoint(baseUrl),
    };
  })
  .post("/api/asr/transcribe", (): AsrTranscribeResponse => ({
    // Every signed-in user may talk into the admin's key. The gallery has no such key, so it
    // answers with the one thing a demo can honestly say instead of a transcript.
    text: "The gallery has no speech provider behind it, so this is the recording's stand-in text.",
  }))
  // Real-time voice: the desktop pet's call. Same three shapes as the speech input above — the
  // masked read, the save, the settings page's check — plus the status every signed-in session may
  // read, which is what lets the pet offer a call. No provider is behind the gallery, so the check
  // answers from what the form would save.
  .get("/api/realtime/config", ({ store }): RealtimeConfigResponse => ({
    config: store.f.realtimeConfig,
  }))
  .put("/api/realtime/config", ({ store, body }): RealtimeConfigResponse => {
    const update = record(body);
    const baseUrl = str(update.baseUrl).trim();
    const model = str(update.model).trim();
    const voice = str(update.voice).trim();
    if (baseUrl !== "") store.f.realtimeConfig.baseUrl = baseUrl;
    if (model !== "") store.f.realtimeConfig.model = model;
    if (voice !== "") store.f.realtimeConfig.voice = voice;
    if (str(update.apiKey).trim() !== "") store.f.realtimeConfig.hasKey = true;
    return { config: store.f.realtimeConfig };
  })
  .post("/api/realtime/test", ({ store, body }): RealtimeTestResponse => {
    const request = record(body);
    const named = str(request.baseUrl).trim();
    const baseUrl = named !== "" ? named : store.f.realtimeConfig.baseUrl;
    const asked = str(request.model).trim();
    const model = asked !== "" ? asked : store.f.realtimeConfig.model;
    const ok = str(request.apiKey).trim() !== "" || store.f.realtimeConfig.hasKey;
    return {
      ok,
      message: ok ? "" : "No real-time voice model is configured.",
      endpoint: realtimeEndpoint(baseUrl, model),
    };
  })
  .get("/api/realtime/status", ({ store }): RealtimeStatusResponse => ({
    configured: store.f.realtimeConfig.hasKey,
    model: store.f.realtimeConfig.model,
    voice: store.f.realtimeConfig.voice,
  }))
  // Translation: the same masked read, save and connectivity check as the two above. There is no
  // provider behind the gallery, so the check answers from what the form would save.
  .get("/api/translation/config", ({ store }): TranslationConfigResponse => ({
    config: store.f.translationConfig,
  }))
  .put("/api/translation/config", ({ store, body }): TranslationConfigResponse => {
    const update = record(body);
    const baseUrl = str(update.baseUrl).trim();
    const model = str(update.model).trim();
    if (baseUrl !== "") store.f.translationConfig.baseUrl = baseUrl;
    if (model !== "") store.f.translationConfig.model = model;
    if (str(update.apiKey).trim() !== "") store.f.translationConfig.hasKey = true;
    return { config: store.f.translationConfig };
  })
  .post("/api/translation/test", ({ store, body }): TranslationTestResponse => {
    const request = record(body);
    const named = str(request.baseUrl).trim();
    const baseUrl = named !== "" ? named : store.f.translationConfig.baseUrl;
    const hasKey = str(request.apiKey).trim() !== "" || store.f.translationConfig.hasKey;
    if (!hasKey) {
      fail(
        400,
        "translation_not_configured",
        "No translation model is configured: set one under Settings > Speech & Translation.",
      );
    }
    return { ok: true, message: "", endpoint: translationEndpoint(baseUrl) };
  })
  // The storage ledger's page, and the human-reviewed cleanup that reads it. The mode gates every
  // write here exactly as it does on the server, so the gallery can be walked through both pages:
  // off (the ledger alone, which is the default an untouched install has) and on (a bill to review,
  // a move into the trash, and the one deletion in the demo — `purge`).
  .get("/api/admin/storage", ({ store }): StorageReportResponse => ({
    report: store.f.storageReport,
  }))
  .get("/api/admin/storage/settings", ({ store }): StorageSettingsResponse => ({
    settings: store.f.storageSettings,
  }))
  .put("/api/admin/storage/settings", ({ store, body }): StorageSettingsResponse => {
    const update = record(body);
    store.f.storageSettings = {
      enabled:
        typeof update.enabled === "boolean" ? update.enabled : store.f.storageSettings.enabled,
      trashTtlDays:
        typeof update.trashTtlDays === "number"
          ? update.trashTtlDays
          : store.f.storageSettings.trashTtlDays,
      pins: Array.isArray(update.pins)
        ? update.pins.filter((path): path is string => typeof path === "string")
        : store.f.storageSettings.pins,
    };
    return { settings: store.f.storageSettings };
  })
  .get("/api/admin/storage/plans", ({ store }): StoragePlansResponse => ({
    plans: store.f.storagePlans,
  }))
  .post("/api/admin/storage/plans", ({ store }): unknown => {
    assertStorageMode(store);
    const nowMs = Date.now();
    const plan = scanStoragePlan(store.f, nowMs);
    store.f.storagePlans.unshift(plan);
    return json({ plan } satisfies StoragePlanResponse, 201);
  })
  .get("/api/admin/storage/plans/:planId", ({ store, params }): StoragePlanResponse => ({
    plan: findPlan(store, str(params.planId)),
  }))
  .post(
    "/api/admin/storage/plans/:planId/pin",
    ({ store, params, body }): StorageSettingsResponse => {
      assertStorageMode(store);
      // The bill is read first, as the server reads it: pinning an entry of a bill that is gone is
      // told so rather than answered with a settings blob.
      findPlan(store, str(params.planId));
      const { path, pinned } = record(body);
      changePin(store, str(path), typeof pinned === "boolean" ? pinned : true);
      return { settings: store.f.storageSettings };
    },
  )
  .post("/api/admin/storage/apply", ({ store, body }): StorageApplyResponse => {
    assertStorageMode(store);
    const request = record(body);
    const plan = findPlan(store, str(request.planId));
    if (plan.appliedAt !== null) {
      fail(409, "plan_used", "This plan has already been applied. Scan again for a new bill.");
    }
    if (plan.expired) {
      fail(409, "plan_expired", "This plan is older than 24 hours. Scan again.");
    }
    if (str(request.fingerprint) !== plan.fingerprint) {
      fail(409, "plan_stale", "The fingerprint does not match this plan. Read the bill again.");
    }
    const paths = Array.isArray(request.paths)
      ? request.paths.filter((path): path is string => typeof path === "string")
      : [];
    if (paths.length === 0) {
      fail(400, "nothing_selected", "Nothing was selected. Approve at least one entry.");
    }
    // Checked as the server checks it — the whole batch, before anything moves — so a path the
    // demo would refuse is refused here too rather than silently taken.
    const entries = paths.map((path) => {
      const entry = plan.entries.find((row) => row.path === path);
      if (entry === undefined) fail(400, "unknown_path", `Not an entry of this plan: ${path}.`);
      if (!entry.executable) {
        fail(
          409,
          "class_not_executable",
          `This version does not clean ${entry.class} entries: ${path}.`,
        );
      }
      if (store.f.storageSettings.pins.includes(path)) {
        fail(409, "pinned_path", `Pinned — it will never be cleaned: ${path}.`);
      }
      return entry;
    });
    const moved = entries.map((entry) => ({
      path: entry.path,
      bytes: entry.bytes,
      files: entry.files,
    }));
    const nowMs = Date.now();
    const id = moved.length === 0 ? null : trashId(nowMs);
    if (id !== null) {
      store.f.storageTrash.unshift({
        id,
        createdAt: new Date(nowMs).toISOString(),
        planId: plan.id,
        bytes: moved.reduce((sum, item) => sum + item.bytes, 0),
        files: moved.reduce((sum, item) => sum + item.files, 0),
        items: entries.map((entry) => ({
          path: entry.path,
          class: entry.class,
          bytes: entry.bytes,
          files: entry.files,
        })),
        expired: false,
      });
    }
    // Spent whatever moved: the demo's ledger is one fixed measurement rather than a walk of a
    // disk that has changed, so the report keeps showing the trees the trash now holds — the
    // server would re-measure, and the trash block is where this world shows the move.
    plan.appliedAt = new Date(nowMs).toISOString();
    plan.appliedPaths = moved.map((item) => item.path);
    plan.usable = false;
    return {
      planId: plan.id,
      trashId: id,
      moved,
      failed: [],
      freedBytes: moved.reduce((sum, item) => sum + item.bytes, 0),
    };
  })
  .get("/api/admin/storage/trash", ({ store }): StorageTrashResponse => ({
    entries: store.f.storageTrash,
    ttlDays: store.f.storageSettings.trashTtlDays,
  }))
  .post("/api/admin/storage/trash/restore", ({ store, body }): StorageRestoreResponse => {
    assertStorageMode(store);
    const id = str(record(body).id);
    const entry = store.f.storageTrash.find((candidate) => candidate.id === id);
    if (entry === undefined) fail(404, "trash_not_found", "No trash entry with that id.");
    // Everything is restored and nothing is skipped: the demo has no disk behind it, so the two
    // reasons the server skips an item (it is not there any more, something else took its path)
    // cannot arise here. The entry then holds nothing, which is when the server removes it.
    store.f.storageTrash = store.f.storageTrash.filter((candidate) => candidate.id !== id);
    return { id, restored: entry.items.map((item) => item.path), skipped: [], remaining: false };
  })
  .post("/api/admin/storage/trash/purge", ({ store, body }): StoragePurgeResponse => {
    assertStorageMode(store);
    const requested = record(body).id;
    const id = typeof requested === "string" ? requested : null;
    if (id !== null && !store.f.storageTrash.some((entry) => entry.id === id)) {
      fail(404, "trash_not_found", "No trash entry with that id.");
    }
    const targets =
      id === null
        ? store.f.storageTrash.filter((entry) => entry.expired)
        : store.f.storageTrash.filter((entry) => entry.id === id);
    const purged = targets.map((entry) => ({
      id: entry.id,
      bytes: entry.bytes,
      files: entry.files,
    }));
    store.f.storageTrash = store.f.storageTrash.filter(
      (entry) => !purged.some((gone) => gone.id === entry.id),
    );
    return { purged };
  })
  .put("/api/admin/settings", ({ store, body }): ServerSettingsResponse => {
    store.f.serverSettings = { ...store.f.serverSettings, ...record(body) };
    return { settings: store.f.serverSettings };
  })
  .get("/api/admin/plugin-config", ({ store }): PluginConfigResponse => ({
    plugins: store.f.pluginConfig,
  }))
  .put("/api/admin/plugin-config", ({ store, body }): PluginConfigResponse => {
    const { name, values } = record(body);
    const entry = store.f.pluginConfig.find((p) => p.name === name);
    if (entry) entry.values = { ...entry.values, ...record(values) };
    return { plugins: store.f.pluginConfig };
  })
  .post("/api/admin/plugin-config/action", ({ store }): PluginConfigActionResponse => ({
    ok: true,
    message: "The sandbox confined the command as configured.",
    messageZh: "沙箱按配置隔离了命令。",
    plugins: store.f.pluginConfig,
  }))
  .get(
    "/api/admin/settings/proxy-probe",
    ({ store }): ProxyProbeTargetsResponse => store.f.probeTargets,
  )
  .post("/api/admin/settings/proxy-probe/:provider", ({ store, params }): ProxyProbeResponse => {
    const target = store.f.probeTargets.targets.find((t) => t.provider === params.provider);
    if (!target) notFound("Probe target");
    return { probe: { ...target, outcome: "reachable", ms: 180 + target.url.length, status: 401 } };
  });

// ---------------------------------------------------------------------------------------------
// Projects & members
// ---------------------------------------------------------------------------------------------

router
  .get("/api/projects", ({ store }): ProjectsResponse => ({ projects: [store.f.project] }))
  .post("/api/projects", (): unknown => readOnly("create a Project"))
  .patch("/api/projects/:projectId", ({ store, body }): ProjectUpdateResponse => {
    store.f.project.name = str(record(body).name, store.f.project.name);
    return { project: store.f.project };
  })
  .delete("/api/projects/:projectId", () => readOnly("delete the Project"))
  .get("/api/projects/:projectId/members", ({ store }): MembersResponse => ({
    members: store.f.members,
  }))
  .post("/api/projects/:projectId/members", ({ store, body }): unknown => {
    const member = {
      userId: str(record(body).userId, "guest"),
      role: "member" as const,
      createdAt: new Date().toISOString(),
    };
    store.f.members.push(member);
    return json({ member } satisfies MemberAddResponse, 201);
  })
  .delete("/api/projects/:projectId/members/:userId", ({ store, params }) => {
    store.f.members = store.f.members.filter((m) => m.userId !== params.userId);
    return empty();
  })
  .get(
    "/api/projects/:projectId/chat-defaults",
    ({ store }): ChatDefaultsDto => store.f.chatDefaults,
  )
  .put("/api/projects/:projectId/chat-defaults", ({ store, body }): ChatDefaultsDto => {
    const { sandbox } = store.f.chatDefaults;
    store.f.chatDefaults = {
      ...(record(body) as ChatDefaultsDto),
      ...(sandbox ? { sandbox } : {}),
    };
    return store.f.chatDefaults;
  })
  .get(
    "/api/projects/:projectId/command-policy",
    ({ store }): CommandPolicyDto => store.f.commandPolicy,
  )
  .put("/api/projects/:projectId/command-policy", ({ store, body }): CommandPolicyDto => {
    const { enabled, rules } = record(body);
    store.f.commandPolicy = {
      ...store.f.commandPolicy,
      enabled: typeof enabled === "boolean" ? enabled : store.f.commandPolicy.enabled,
      rules: Array.isArray(rules)
        ? (rules as CommandPolicyDto["rules"]).map((r) => ({ ...r, enabled: r.enabled !== false }))
        : store.f.commandPolicy.rules,
    };
    return store.f.commandPolicy;
  });

// ---------------------------------------------------------------------------------------------
// Models and provider keys
// ---------------------------------------------------------------------------------------------

router
  .get("/api/projects/:projectId/models", ({ store }): ModelsResponse => store.f.models)
  .put("/api/projects/:projectId/models", ({ store, body }): ModelsResponse => {
    const { defaultModel, visionModel, models } = record(body) as Partial<{
      defaultModel: ModelsResponse["defaultModel"];
      visionModel: ModelsResponse["visionModel"];
      models: Array<Record<string, unknown>>;
    }>;
    if (Array.isArray(models)) {
      store.f.models.models = models.map((entry) => {
        const existing = store.f.models.models.find(
          (m) => m.provider === entry.provider && m.modelId === entry.modelId,
        );
        const { apiKey, clearApiKey, baseUrl, renamedFrom, discount, ...rest } = entry;
        const credential = { ...(existing?.credential ?? {}) };
        if (typeof apiKey === "string" && apiKey !== "") {
          credential.apiKeyMasked = `${apiKey.slice(0, 4)}…${apiKey.slice(-4)}`;
          credential.createdAt = new Date().toISOString();
        }
        if (clearApiKey === true) delete credential.apiKeyMasked;
        if (typeof baseUrl === "string") credential.baseUrl = baseUrl;
        if (baseUrl === null) delete credential.baseUrl;
        void renamedFrom;
        const next = {
          ...(existing ?? {}),
          ...(rest as Partial<ModelsResponse["models"][number]>),
          provider: str(entry.provider),
          modelId: str(entry.modelId),
          isDefault:
            defaultModel?.provider === entry.provider && defaultModel?.modelId === entry.modelId,
        } as ModelsResponse["models"][number];
        if (Object.keys(credential).length > 0) next.credential = credential;
        else delete next.credential;
        if (typeof discount === "number") next.discount = discount;
        else if (discount === null) delete next.discount;
        return next;
      });
    }
    if (defaultModel) store.f.models.defaultModel = defaultModel;
    if (visionModel) store.f.models.visionModel = visionModel;
    store.f.models.updatedAt = new Date().toISOString();
    return store.f.models;
  })
  .put("/api/projects/:projectId/models/default", ({ store, body }): DefaultModelResponse => {
    const { provider, modelId } = record(body);
    const ref = { provider: str(provider), modelId: str(modelId) };
    store.f.models.defaultModel = ref;
    for (const m of store.f.models.models) {
      m.isDefault = m.provider === ref.provider && m.modelId === ref.modelId;
    }
    return { defaultModel: ref };
  })
  .get("/api/projects/:projectId/models/balance", ({ store, query }): ModelBalanceResponse => {
    const provider = query.get("provider") ?? "";
    const fetchedAt = new Date().toISOString();
    const info = providerInfo(provider);
    if (info?.balance === undefined) {
      const message = `The ${provider} group publishes no balance.`;
      return { ok: false, provider, error: "unsupported", message, fetchedAt };
    }
    const keyed = store.f.models.models.some(
      (m) => m.provider === provider && m.credential?.apiKeyMasked,
    );
    if (!keyed) {
      const message = `The ${info.label} group stores no API key.`;
      return { ok: false, provider, error: "no_key", message, fetchedAt };
    }
    return { ok: true, provider, amount: "110.00", currency: "CNY", fetchedAt };
  })
  .post("/api/projects/:projectId/models/test", (): ModelTestResponse => ({
    ok: true,
    latencyMs: 640,
    ttftMs: 410,
    tps: 62.5,
  }))
  .post("/api/projects/:projectId/models/detect", ({ body }): ModelProtocolDetectResponse => {
    const baseUrl = str(record(body).baseUrl, "https://example.invalid");
    return {
      detected: "openai-chat",
      baseUrl: baseUrl.replace(/\/+$/, ""),
      probes: [
        {
          clientType: "openai-responses",
          url: `${baseUrl}/responses`,
          outcome: "route_missing",
          status: 404,
        },
        {
          clientType: "ant-messages",
          url: `${baseUrl}/messages`,
          outcome: "route_missing",
          status: 404,
        },
        {
          clientType: "openai-chat",
          url: `${baseUrl}/chat/completions`,
          outcome: "served",
          status: 401,
        },
      ],
    };
  })
  .post("/api/projects/:projectId/models/list", (): EndpointModelListResponse => ({
    ok: true,
    models: ["qwen3.8-27b-local", "qwen3.6-35b-a3b"],
  }))
  .post("/api/projects/:projectId/models/detect-vision", (): ModelVisionDetectResponse => ({
    outcome: "unsupported",
  }))
  // One of the account's own global secrets, copied onto a group's models as their key. The
  // fixture holds no plaintext either, so the rows take the entry's masked value — which is what
  // the page can see afterwards anyway, the whole point of the flow.
  .post(
    "/api/projects/:projectId/models/assign-user-key",
    ({ store, body }): ModelUserKeyAssignResponse => {
      const { provider, key } = record(body);
      const entry = store.f.userVault.entries.find((e) => e.key === key);
      if (entry === undefined) fail(400, "bad_request", `Not in your user vault: ${str(key)}.`);
      const createdAt = new Date().toISOString();
      let applied = 0;
      for (const m of store.f.models.models) {
        if (m.provider !== provider) continue;
        m.credential = { ...(m.credential ?? {}), apiKeyMasked: entry.valueMasked, createdAt };
        applied += 1;
      }
      return { applied };
    },
  )
  .post("/api/projects/:projectId/model-oauth/start", () =>
    readOnly("open a provider authorization flow"),
  )
  .get("/api/projects/:projectId/model-oauth/:flowId", () => notFound("Authorization flow"))
  .post("/api/projects/:projectId/model-oauth/:flowId/code", () => notFound("Authorization flow"));

for (const route of ["platform-auth", "modelscope-auth"]) {
  router
    .post(`/api/projects/:projectId/${route}/start`, () => readOnly("start a key authorization"))
    .get(`/api/projects/:projectId/${route}/:flowId/status`, () =>
      fail(404, `${route.replace("-", "_")}_flow_not_found`, "No such flow."),
    )
    .post(`/api/projects/:projectId/${route}/:flowId/retry`, () =>
      fail(404, `${route.replace("-", "_")}_flow_not_found`, "No such flow."),
    )
    .post(`/api/projects/:projectId/${route}/:flowId/cancel`, () => ({ ok: true }));
}
router.post("/api/projects/:projectId/platform-auth/sync", ({ store }): unknown => ({
  ...store.f.models,
  added: 0,
  updated: 0,
}));

// ---------------------------------------------------------------------------------------------
// Vault, template placeholders, memory
// ---------------------------------------------------------------------------------------------

const agentOf = ({ store, params }: Ctx) => {
  const agent = store.f.agents.find((a) => a.agentId === params.agentId);
  if (!agent) notFound("Agent");
  return agent;
};
const configOf = (ctx: Ctx): AgentConfigResponse => {
  const config = ctx.store.f.agentConfigs[agentOf(ctx).agentId];
  if (!config) notFound("Agent config");
  return config;
};

router
  .get(
    "/api/projects/:projectId/agents/:agentId/vault",
    (ctx): VaultResponse => ctx.store.f.vault[agentOf(ctx).agentId] ?? { entries: [] },
  )
  .put("/api/projects/:projectId/agents/:agentId/vault", (ctx): VaultResponse => {
    const agentId = agentOf(ctx).agentId;
    const entries = record(ctx.body).entries;
    const previous = ctx.store.f.vault[agentId]?.entries ?? [];
    const next: VaultResponse = {
      entries: Array.isArray(entries)
        ? (entries as Array<{ key: string; value?: string }>).map((e) => ({
            key: e.key,
            valueMasked:
              typeof e.value === "string"
                ? `${e.value.slice(0, 3)}…${e.value.slice(-3)}`
                : (previous.find((p) => p.key === e.key)?.valueMasked ?? "***"),
          }))
        : previous,
    };
    ctx.store.f.vault[agentId] = next;
    return next;
  })
  // The signed-in account's own vault (the account menu's dialog) and the assign step that copies
  // from it into an Agent's table. Values are masked on the way out here too — the fixture holds
  // no plaintext at all, which is the same promise the server makes.
  .get("/api/me/vault", (ctx): VaultResponse => ctx.store.f.userVault)
  .put("/api/me/vault", (ctx): VaultResponse => {
    const entries = record(ctx.body).entries;
    const previous = ctx.store.f.userVault.entries;
    if (!Array.isArray(entries)) return ctx.store.f.userVault;
    const next: VaultResponse = {
      entries: (entries as Array<{ key: string; value?: string }>).map((e) => ({
        key: e.key,
        valueMasked:
          typeof e.value === "string"
            ? `${e.value.slice(0, 3)}…${e.value.slice(-3)}`
            : (previous.find((p) => p.key === e.key)?.valueMasked ?? "***"),
      })),
    };
    ctx.store.f.userVault = next;
    return next;
  })
  .post("/api/me/vault/import", (ctx): VaultResponse => {
    const body = record(ctx.body);
    const table: unknown =
      typeof body.json === "string" ? (JSON.parse(body.json) as unknown) : body;
    if (table === null || typeof table !== "object" || Array.isArray(table))
      fail(400, "bad_request", 'json must be an object of "KEY": "value" pairs.');
    const stored = new Map(ctx.store.f.userVault.entries.map((e) => [e.key, e.valueMasked]));
    for (const [key, value] of Object.entries(table as Record<string, unknown>)) {
      stored.set(
        key,
        typeof value === "string" ? `${value.slice(0, 3)}…${value.slice(-3)}` : "***",
      );
    }
    const next: VaultResponse = {
      entries: [...stored].map(([key, valueMasked]) => ({ key, valueMasked })),
    };
    ctx.store.f.userVault = next;
    return next;
  })
  .post(
    "/api/projects/:projectId/agents/:agentId/vault/assign-user-vault",
    (ctx): VaultResponse => {
      const agentId = agentOf(ctx).agentId;
      const wanted = record(ctx.body).keys;
      const keys = Array.isArray(wanted) ? (wanted as string[]) : [];
      const userEntries = ctx.store.f.userVault.entries;
      const missing = keys.filter((key) => !userEntries.some((e) => e.key === key));
      if (missing.length > 0)
        fail(400, "bad_request", `Not in your user vault: ${missing.join(", ")}.`);
      const previous = ctx.store.f.vault[agentId]?.entries ?? [];
      const kept = previous.filter((entry) => !keys.includes(entry.key));
      const copied = userEntries.filter((entry) => keys.includes(entry.key));
      const next: VaultResponse = { entries: [...kept, ...copied] };
      ctx.store.f.vault[agentId] = next;
      return next;
    },
  )
  .post(
    "/api/projects/:projectId/agents/:agentId/vault/template-placeholder",
    (ctx): AgentVaultConfigDto => {
      const config = configOf(ctx);
      config.config.vault = {
        ...config.config.vault,
        templateHasPlaceholder: true,
        legacySectionPresent: false,
      };
      return config.config.vault;
    },
  )
  .post(
    "/api/projects/:projectId/agents/:agentId/skills/template-placeholder",
    (ctx): AgentSkillsConfigDto => {
      const config = configOf(ctx);
      config.config.skills = {
        ...config.config.skills,
        templateHasPlaceholder: true,
        legacySectionPresent: false,
      };
      return config.config.skills;
    },
  )
  .post(
    "/api/projects/:projectId/agents/:agentId/schedules/template-placeholder",
    (ctx): AgentSchedulesConfigDto => {
      const config = configOf(ctx);
      config.config.schedules = { ...config.config.schedules, templateHasPlaceholder: true };
      return config.config.schedules;
    },
  );

const memoryOf = (ctx: Ctx) => {
  const memory = ctx.store.f.memory[agentOf(ctx).agentId];
  if (!memory) notFound("Memory");
  return memory;
};

router
  .get(
    "/api/projects/:projectId/agents/:agentId/memory",
    (ctx): MemoryOverviewResponse => memoryOf(ctx).overview,
  )
  .post(
    "/api/projects/:projectId/agents/:agentId/memory/template-placeholder",
    (ctx): MemoryOverviewResponse => {
      const memory = memoryOf(ctx);
      memory.overview.templateHasMemory = true;
      return memory.overview;
    },
  )
  .get(
    "/api/projects/:projectId/agents/:agentId/memory/scopes/:scopeKey/files",
    (ctx): MemoryFilesResponse => ({
      scopeKey: ctx.params.scopeKey!,
      files: memoryOf(ctx)
        .files.filter((f) => f.scopeKey === ctx.params.scopeKey)
        .map((f) => f.file),
    }),
  )
  .get(
    "/api/projects/:projectId/agents/:agentId/memory/scopes/:scopeKey/files/:name",
    (ctx): MemoryFileResponse => {
      const found = memoryOf(ctx).files.find(
        (f) => f.scopeKey === ctx.params.scopeKey && f.file.name === ctx.params.name,
      );
      if (!found) notFound("Memory file");
      return found;
    },
  )
  .delete("/api/projects/:projectId/agents/:agentId/memory/scopes/:scopeKey/files/:name", (ctx) => {
    const memory = memoryOf(ctx);
    memory.files = memory.files.filter(
      (f) => !(f.scopeKey === ctx.params.scopeKey && f.file.name === ctx.params.name),
    );
    const scope = memory.overview.scopes.find((s) => s.scopeKey === ctx.params.scopeKey);
    if (scope) scope.fileCount = memory.files.filter((f) => f.scopeKey === scope.scopeKey).length;
    return empty();
  })
  .get(
    "/api/projects/:projectId/agents/:agentId/memory/scopes/:scopeKey/export",
    (ctx): MemoryScopeExport => {
      const memory = memoryOf(ctx);
      const scope = memory.overview.scopes.find((s) => s.scopeKey === ctx.params.scopeKey);
      if (!scope) notFound("Memory scope");
      return {
        format: "penguin-memory-scope",
        version: 1,
        scopeKey: scope.scopeKey,
        kind: scope.kind,
        ...(scope.workspacePath ? { workspacePath: scope.workspacePath } : {}),
        exportedAt: new Date().toISOString(),
        index: scope.hasIndex ? "# Memory\n" : null,
        files: memory.files
          .filter((f) => f.scopeKey === scope.scopeKey)
          .map((f) => ({ name: f.file.name, content: f.content })),
      };
    },
  )
  .post(
    "/api/projects/:projectId/agents/:agentId/memory/scopes/:scopeKey/import",
    (ctx): MemoryImportResponse => ({
      scopeKey: ctx.params.scopeKey!,
      mode: "skip",
      added: [],
      overwritten: [],
      skipped: memoryOf(ctx)
        .files.filter((f) => f.scopeKey === ctx.params.scopeKey)
        .map((f) => f.file.name),
      removed: [],
      indexWritten: false,
    }),
  );

// ---------------------------------------------------------------------------------------------
// Agents and their config
// ---------------------------------------------------------------------------------------------

router
  .get("/api/projects/:projectId/agents", ({ store }): AgentsResponse => ({
    agents: store.f.agents,
  }))
  .post("/api/projects/:projectId/agents", ({ store, body }): unknown => {
    const { agentId, name, description } = record(body);
    const id = str(agentId, `agent-${store.f.agents.length + 1}`);
    if (store.f.agents.some((a) => a.agentId === id))
      fail(409, "agent_exists", "An Agent with that id exists.");
    const agent: AgentsResponse["agents"][number] = {
      agentId: id,
      name: str(name, id),
      ...(typeof description === "string" ? { description } : {}),
      createdAt: new Date().toISOString(),
      activeSessionCount: 0,
      sessionCount: 0,
      sessionActivity: Array.from({ length: 30 }, () => 0),
      toolCount: 4,
      version: 1,
      kernelOutdated: false,
      vaultKeyCount: 0,
      scheduleCount: 0,
      skillCount: 0,
      hookCount: 0,
      pluginUpdates: [],
      memoryCount: 0,
      apiEnabled: false,
    };
    store.f.agents.push(agent);
    const template = store.f.agentConfigs[IDS.agents.notes]!;
    store.f.agentConfigs[id] = {
      ...template,
      config: { ...template.config, name: agent.name, description: agent.description, version: 1 },
      stateDir: template.stateDir.replace(IDS.agents.notes, id),
      activeSessionCount: 0,
    };
    store.f.installed[id] = { skills: [], hooks: [], workflows: [] };
    store.f.vault[id] = { entries: [] };
    store.f.memory[id] = {
      overview: { ...store.f.memory[IDS.agents.notes]!.overview, scopes: [] },
      files: [],
    };
    return json({ agent } satisfies AgentCreateResponse, 201);
  })
  .get("/api/projects/:projectId/agents/:agentId/config", (ctx): AgentConfigResponse =>
    configOf(ctx),
  )
  .put("/api/projects/:projectId/agents/:agentId/config", (ctx): AgentConfigResponse => {
    const current = configOf(ctx);
    const { agentsMd, config } = record(ctx.body) as {
      agentsMd?: string;
      config?: Record<string, unknown>;
    };
    if (typeof agentsMd === "string") current.agentsMd = agentsMd;
    if (config) {
      const next = { ...current.config } as Record<string, unknown>;
      for (const [key, value] of Object.entries(config)) {
        const previous = next[key];
        next[key] =
          typeof value === "object" &&
          value !== null &&
          !Array.isArray(value) &&
          typeof previous === "object" &&
          previous !== null
            ? { ...(previous as Record<string, unknown>), ...(value as Record<string, unknown>) }
            : value;
      }
      current.config = next as unknown as AgentConfigResponse["config"];
      const agent = agentOf(ctx);
      if (typeof config.name === "string") agent.name = config.name;
      if (typeof config.description === "string") agent.description = config.description;
      agent.updatedAt = new Date().toISOString();
    }
    return current;
  })
  .post(
    "/api/projects/:projectId/agents/:agentId/config/mcp-test",
    ({ body }): McpServerTestResponse => ({
      ok: true,
      tools: [
        `mcp__${str(record(body).name, "server")}__read_file`,
        `mcp__${str(record(body).name, "server")}__list_directory`,
      ],
      latencyMs: 820,
    }),
  )
  .post("/api/projects/:projectId/agents/:agentId/config/reset", (ctx): AgentConfigResponse =>
    configOf(ctx),
  )
  .post(
    "/api/projects/:projectId/agents/:agentId/config/kernel-update",
    (ctx): AgentKernelUpdateResponse => {
      const config = configOf(ctx);
      config.config.kernelOutdated = false;
      config.config.kernelVersion = config.config.kernelLatest;
      agentOf(ctx).kernelOutdated = false;
      return {
        advanced: ["runtime", "tools"],
        kept: ["prompt"],
        kernelVersion: config.config.kernelLatest,
      };
    },
  )
  .delete("/api/projects/:projectId/agents/:agentId", (ctx) => {
    const agent = agentOf(ctx);
    if (agent.agentId === IDS.agents.docs)
      fail(409, "agent_builtin", "The docs Agent is the demo's; it stays.");
    ctx.store.f.agents = ctx.store.f.agents.filter((a) => a.agentId !== agent.agentId);
    // The demo has no files to remove: the deletion is over as it answers.
    const deletion: AgentDeletionInfo = {
      deletionId: `${agent.agentId}-0`,
      agentId: agent.agentId,
      phase: "done",
      total: 0,
      removed: 0,
    };
    return json({ deletion } satisfies AgentDeleteResponse, 202);
  })
  // No removal ever runs in the background here, so no deletion is known.
  .get("/api/projects/:projectId/agent-deletions/:deletionId", () =>
    fail(404, "agent_deletion_not_found", "No such deletion is in progress."),
  );

// ---------------------------------------------------------------------------------------------
// An Agent's public API: its switches, approval mode and keys (the stream itself is not mocked)
// ---------------------------------------------------------------------------------------------

const API_APPROVAL_MODES: readonly ApprovalMode[] = [
  "allow-all",
  "deny-all",
  "read-only",
  "always-ask",
];

/** `n` random bytes as base64url, the alphabet the server's keys and key ids are written in. */
function base64url(n: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * The Agent's settings, as the server reads an Agent never configured: off, keyed, allow-all.
 * The store's own object: answers hand out a copy, as a server's JSON would, since the app keeps
 * what it is given and a later write here must not reach into its state.
 */
const apiOf = (ctx: Ctx): AgentApiSettings => {
  const agentId = agentOf(ctx).agentId;
  ctx.store.f.agentApi[agentId] ??= {
    enabled: false,
    open: false,
    approvalMode: "allow-all",
    keys: [],
  };
  return ctx.store.f.agentApi[agentId];
};

router
  .get("/api/projects/:projectId/agents/:agentId/api", (ctx): AgentApiResponse => ({
    api: structuredClone(apiOf(ctx)),
    serverEnabled: ctx.store.f.serverSettings.agentApiEnabled,
  }))
  .put("/api/projects/:projectId/agents/:agentId/api", (ctx): AgentApiResponse => {
    const settings = apiOf(ctx);
    const { enabled, open, approvalMode } = record(ctx.body);
    if (typeof enabled === "boolean") {
      settings.enabled = enabled;
      agentOf(ctx).apiEnabled = enabled;
    }
    if (typeof open === "boolean") settings.open = open;
    const mode = API_APPROVAL_MODES.find((m) => m === approvalMode);
    if (mode !== undefined) settings.approvalMode = mode;
    return {
      api: structuredClone(settings),
      serverEnabled: ctx.store.f.serverSettings.agentApiEnabled,
    };
  })
  .post("/api/projects/:projectId/agents/:agentId/api/keys", (ctx): unknown => {
    const settings = apiOf(ctx);
    const name = str(record(ctx.body).name).trim();
    if (name.length < 1 || name.length > 64) {
      fail(400, "bad_request", "A key's name is 1 to 64 characters.");
    }
    const secret = `penguin_${base64url(32)}`;
    const key: AgentApiKeyInfo = {
      keyId: base64url(12),
      name,
      prefix: secret.slice(0, 16),
      createdBy: ctx.store.f.user.userId,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    settings.keys.push(key);
    return json({ key: { ...key }, secret } satisfies AgentApiKeyCreateResponse, 201);
  })
  .delete("/api/projects/:projectId/agents/:agentId/api/keys/:keyId", (ctx) => {
    const settings = apiOf(ctx);
    const kept = settings.keys.filter((k) => k.keyId !== ctx.params.keyId);
    if (kept.length === settings.keys.length) fail(404, "key_not_found", "No such key.");
    settings.keys = kept;
    return empty();
  })
  // Try it: the stream a real run sends, scripted (fixtures.ts), whole in one body.
  .post("/api/projects/:projectId/agents/:agentId/api/try", (ctx) =>
    raw(
      amspTryStream(ctx.body, {
        agent: `${ctx.params.projectId}/${ctx.params.agentId}`,
        lang: ctx.store.lang,
        now: Date.now(),
      }),
      {
        "content-type": "text/event-stream; charset=utf-8",
      },
    ),
  );

// ---------------------------------------------------------------------------------------------
// Sessions: the list, directories, creation, the row
// ---------------------------------------------------------------------------------------------

const TEMP_WORKSPACE = /[/\\]workspaces[/\\][^/\\]+$/;
const isTemp = (workspace: string) => workspace === "" || TEMP_WORKSPACE.test(workspace);

/**
 * The server's rule: a company Session is in no category; otherwise archived first, then a
 * person's conversation is active and every other source background.
 */
function categoryOf(row: SessionInfo): SessionCategory | null {
  if (row.source === "company") return null;
  if (row.archived) return "archived";
  return row.source === undefined || row.source === "user" ? "active" : "background";
}

/** An organization's desk or ticket Session, by its owner, the durable `org` stamp or its source. */
const isOrgRow = (row: SessionInfo) =>
  (row.orgId ?? "") !== "" || row.client === "org" || row.source === "company";

function countsOf(rows: readonly SessionInfo[]): SessionCategoryCounts {
  const counts: SessionCategoryCounts = { active: 0, background: 0, archived: 0 };
  for (const row of rows) {
    const category = categoryOf(row);
    if (category !== null) counts[category] += 1;
  }
  return counts;
}

/** Newest creation first: the list's default order. */
const byCreated = (a: SessionInfo, b: SessionInfo) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

/** `order=activity`: last activity first, ties by id — both by code point, as the server compares. */
function byActivity(
  a: Pick<SessionInfo, "lastActiveAt" | "sessionId">,
  b: Pick<SessionInfo, "lastActiveAt" | "sessionId">,
): number {
  if (a.lastActiveAt !== b.lastActiveAt) return a.lastActiveAt > b.lastActiveAt ? -1 : 1;
  return a.sessionId > b.sessionId ? -1 : a.sessionId < b.sessionId ? 1 : 0;
}

/** One page of an Agent's list, as the GET route's query and the batch route's entries both ask. */
interface ListAsk {
  ownOnly: boolean;
  activity: boolean;
  category: SessionCategory | null;
  group: string | null;
  counts: boolean;
  /** Activity order only: the rows strictly below the last one the sidebar holds. */
  before: { lastActiveAt: string; sessionId: string } | null;
  /** Absent (or not positive): the whole list. */
  limit: number;
  offset: number;
}

/** One Agent's list page from the fixtures, under the server's rules. */
function listPage(store: DemoStore, agentId: string, ask: ListAsk): SessionsResponse {
  // `ownOnly` (excludeOrg) asks for the user's own rows: an organization's Sessions leave the
  // page and the totals alike. A request for a category, a Workspace group or counts leaves
  // the company Sessions out too, which no category holds.
  const { ownOnly, activity, category, group, before, limit, offset } = ask;
  const classified = category !== null || group !== null || ask.counts;
  const all = store.f.sessions
    .filter(
      (s) =>
        s.agentId === agentId &&
        !(ownOnly && isOrgRow(s)) &&
        !(classified && categoryOf(s) === null),
    )
    .sort(activity ? byActivity : byCreated);
  let rows = category ? all.filter((s) => categoryOf(s) === category) : all;
  if (group !== null) {
    rows = rows.filter((s) => (group === "temp" ? isTemp(s.workspace) : s.workspace === group));
  }
  if (before !== null) {
    if (!activity) fail(400, "bad_request", "before requires order=activity.");
    if (!Number.isFinite(Date.parse(before.lastActiveAt)) || !before.sessionId)
      fail(400, "bad_request", "before must be <lastActiveAt>,<sessionId>.");
    rows = rows.filter((s) => byActivity(s, before) > 0);
  }
  const page = Number.isFinite(limit) && limit > 0 ? rows.slice(offset, offset + limit) : rows;
  const response: SessionsResponse = { sessions: page };
  if (ask.counts) {
    response.counts = countsOf(all);
    const byWorkspace: Record<string, SessionInfo[]> = {};
    for (const row of all) (byWorkspace[row.workspace] ??= []).push(row);
    response.workspaceCounts = Object.fromEntries(
      Object.entries(byWorkspace).map(([path, list]) => [path, countsOf(list)]),
    );
    // The newest CREATION per path, whatever order the page is in.
    response.workspaceLatest = Object.fromEntries(
      Object.entries(byWorkspace).map(([path, list]) => [
        path,
        list.reduce((latest, row) => (row.createdAt > latest ? row.createdAt : latest), ""),
      ]),
    );
  }
  return response;
}

router
  .get("/api/projects/:projectId/agents/:agentId/sessions", (ctx): SessionsResponse => {
    const { store, params, query } = ctx;
    // `before=<lastActiveAt>,<sessionId>`: split at the first comma.
    const rawBefore = query.get("before");
    const comma = rawBefore?.indexOf(",") ?? -1;
    if (rawBefore !== null && comma < 0)
      fail(400, "bad_request", "before must be <lastActiveAt>,<sessionId>.");
    return listPage(store, str(params.agentId), {
      ownOnly: query.get("excludeOrg") === "1",
      activity: query.get("order") === "activity",
      category: query.get("category") as SessionCategory | null,
      group: query.get("workspaceGroup"),
      counts: query.get("counts") === "1",
      before:
        rawBefore === null
          ? null
          : { lastActiveAt: rawBefore.slice(0, comma), sessionId: rawBefore.slice(comma + 1) },
      limit: Number(query.get("limit")),
      offset: Number(query.get("offset")) || 0,
    });
  })
  // The account menu's "what is running now": the demo's live Sessions (four of them run in
  // the fixtures), running first, matching the real route's ordering rule.
  .get("/api/projects/:projectId/sessions/running", ({ store }): RunningSessionsResponse => ({
    sessions: [
      ...store.f.sessions.filter((s) => s.status === "running"),
      ...store.f.sessions.filter((s) => s.status === "compacting"),
    ],
  }))
  // The sidebar's whole reload in one request: each entry answered as the GET route would,
  // and an Agent the demo does not have is an answer about that Agent (`absent`), never a
  // failure of the batch.
  .post("/api/projects/:projectId/sessions/batch", ({ store, body }): SessionsBatchResponse => {
    const requests = record(body).requests;
    if (!Array.isArray(requests)) fail(400, "bad_request", "requests must be an array.");
    const results = requests.map((entry): SessionBatchResult => {
      const ask = record(entry);
      const agentId = str(ask.agentId);
      if (!store.f.agents.some((a) => a.agentId === agentId)) {
        return { agentId, ok: false, reason: "absent" };
      }
      const before = record(ask.before);
      const page = listPage(store, agentId, {
        ownOnly: ask.excludeOrg === true,
        activity: ask.order === "activity",
        category: (ask.category as SessionCategory | undefined) ?? null,
        group: typeof ask.workspaceGroup === "string" ? ask.workspaceGroup : null,
        counts: ask.withCounts === true,
        before:
          ask.before === undefined
            ? null
            : { lastActiveAt: str(before.lastActiveAt), sessionId: str(before.sessionId) },
        limit: Number(ask.limit),
        offset: Number(ask.offset) || 0,
      });
      return { agentId, ok: true, ...page };
    });
    return { results };
  })
  .get("/api/projects/:projectId/dirs", ({ store, query }): DirListResponse => {
    const path = query.get("path") || "/home/demo";
    const listing = store.f.dirs[path] ?? { path, parent: "/home/demo", entries: [] };
    // The home request that builds the finder's sidebar also carries the machine's own places,
    // as the server's does: a Linux machine's root and one mounted disk.
    if (query.get("path") || query.get("places") !== "1") return listing;
    return {
      ...listing,
      platform: "linux",
      standardFolders: {},
      locations: [
        { path: "/", kind: "root" },
        { path: "/mnt/data", kind: "volume", label: "data" },
      ],
    };
  })
  .get("/api/projects/:projectId/machines/:machineId/dirs", ({ store, query }): DirListResponse => {
    const path = query.get("path") || "/home/demo";
    return store.f.dirs[path] ?? { path, parent: "/home/demo", entries: [] };
  })
  // The picker's "New folder": made for real in the demo's own little filesystem, so the folder
  // it just made is there when the picker reloads the parent — the same round trip as the app's.
  .post("/api/projects/:projectId/dirs", ({ store, body }): unknown => {
    const input = record(body);
    const parent = typeof input.parent === "string" ? input.parent : "";
    const name = typeof input.name === "string" ? input.name : "";
    if (name === "") fail(400, "dir_name_empty", "Enter a folder name.");
    if (name === "." || name === ".." || /[\\/]/.test(name)) {
      fail(400, "dir_name_invalid", "A folder name cannot be a path, `.` or `..`.");
    }
    const listing = store.f.dirs[parent];
    if (listing === undefined) fail(404, "dir_not_found", `Directory does not exist: ${parent}.`);
    if (listing.entries.some((entry) => entry.name === name)) {
      fail(409, "dir_exists", `Something is already there: ${parent}/${name}.`);
    }
    const path = parent.endsWith("/") ? `${parent}${name}` : `${parent}/${name}`;
    listing.entries.push({ name, path, kind: "dir" });
    store.f.dirs[path] = { path, parent, entries: [] };
    return json({ path } satisfies DirCreateResponse, 201);
  })
  // The picker's "Delete", the pair of the one above: the demo's little filesystem drops the
  // folder it just created, so the parent the picker reloads no longer lists it. Only an empty
  // folder goes — the server refuses anything else and never deletes a tree — and only this
  // server's own filesystem, which is what the machine-scoped listing's absence says.
  .delete("/api/projects/:projectId/dirs", ({ store, body }): unknown => {
    const input = record(body);
    const target = typeof input.path === "string" ? input.path : "";
    const listing = store.f.dirs[target];
    if (listing === undefined) fail(404, "dir_not_found", `Directory does not exist: ${target}.`);
    if (listing.entries.length > 0) {
      fail(409, "dir_not_empty", `Directory is not empty: ${target}.`);
    }
    delete store.f.dirs[target];
    // The parent listing, when the demo's filesystem holds one: a root has none.
    const parent = listing.parent === null ? undefined : store.f.dirs[listing.parent];
    if (parent !== undefined) {
      parent.entries = parent.entries.filter((entry) => entry.path !== target);
    }
    return { path: target } satisfies DirDeleteResponse;
  })
  // Only the desktop app's own window may ask macOS for a folder, and the gallery is not one.
  .post("/api/projects/:projectId/dirs/access", () =>
    fail(
      403,
      "desktop_shell_only",
      "Asking macOS for a folder is available from the desktop app's own window.",
    ),
  )
  .get("/api/projects/:projectId/dir-skills", ({ query }): DirectorySkillsResponse => ({
    path: query.get("path") ?? "",
    skills: [],
  }))
  .post("/api/projects/:projectId/agents/:agentId/sessions", (ctx): unknown => {
    const agent = agentOf(ctx);
    const body = record(ctx.body) as Partial<SessionInfo>;
    const session = ctx.store.createSession(agent.agentId, body);
    return json({ session } satisfies SessionCreateResponse, 201);
  })
  .post("/api/sessions/:sessionId/fork", ({ store, params }): unknown => {
    const source = store.session(params.sessionId!);
    if (!source) notFound("Session");
    const session = store.createSession(source.agentId, {
      ...(source.title ? { title: `${source.title} (fork)` } : {}),
      workspace: source.workspace,
    });
    return json({ session } satisfies SessionForkResponse, 201);
  })
  .get("/api/sessions/:sessionId", ({ store, params }): SessionResponse => {
    const session = store.session(params.sessionId!);
    if (!session) notFound("Session");
    return {
      session: {
        ...session,
        tracePath: `/home/demo/.adelie/data/traces/${session.sessionId}/001.jsonl`,
      },
    };
  })
  .patch("/api/sessions/:sessionId", ({ store, params, body }): SessionResponse => {
    const session = store.patchSession(params.sessionId!, record(body) as Partial<SessionInfo>);
    if (!session) notFound("Session");
    return { session };
  })
  .delete("/api/sessions/:sessionId", ({ store, params }) => {
    if (!store.deleteSession(params.sessionId!)) notFound("Session");
    return empty();
  });

// ---------------------------------------------------------------------------------------------
// Messaging bindings: nothing bound in the demo; every write needs a platform behind it
// ---------------------------------------------------------------------------------------------

router.get("/api/sessions/:sessionId/messaging", (): MessagingBindingsResponse => ({
  bindings: [],
}));
for (const channel of ["feishu", "telegram", "qq", "wechat", "email"]) {
  router
    .put(`/api/sessions/:sessionId/messaging/${channel}`, () =>
      readOnly("save a messaging binding"),
    )
    .post(`/api/sessions/:sessionId/messaging/${channel}/test`, () =>
      readOnly("test a messaging binding"),
    );
}
router
  .post("/api/sessions/:sessionId/messaging/:channel/state", () =>
    readOnly("connect a messaging channel"),
  )
  .post("/api/sessions/:sessionId/messaging/:channel/test-message", () =>
    readOnly("send a test message"),
  )
  .post("/api/sessions/:sessionId/messaging/qq/scan", () => readOnly("start a QQ scan"))
  .post("/api/sessions/:sessionId/messaging/qq/scan/poll", () => readOnly("poll a QQ scan"))
  .post("/api/sessions/:sessionId/messaging/qq/scan/cancel", () => empty())
  .post("/api/sessions/:sessionId/messaging/wechat/scan", () => readOnly("start a WeChat scan"))
  .post("/api/sessions/:sessionId/messaging/wechat/scan/poll", () => readOnly("poll a WeChat scan"))
  .post("/api/sessions/:sessionId/messaging/wechat/scan/verify", () => empty())
  .post("/api/sessions/:sessionId/messaging/wechat/scan/cancel", () => empty());

// ---------------------------------------------------------------------------------------------
// Messages, tasks, approvals, the run
// ---------------------------------------------------------------------------------------------

const transcriptOf = ({ store, params }: Ctx) => {
  const transcript = store.transcript(params.sessionId!);
  if (!transcript) notFound("Session");
  return transcript;
};

router
  .get("/api/sessions/:sessionId/messages", (ctx): MessagesResponse => {
    const transcript = transcriptOf(ctx);
    const live = ctx.store.liveTail(ctx.params.sessionId!);
    const windowed = ctx.query.has("tailLimit") || ctx.query.has("before");
    const before = ctx.query.get("before");
    const messages = before === null ? transcript.history : [];
    return {
      messages,
      ...(live && before === null ? { live } : {}),
      ...(windowed
        ? {
            page: {
              earlierTurns: 0,
              prior: {
                subagentTokens: 0,
                elapsedMs: 0,
                apiMs: 0,
                toolMs: 0,
                sessionTokens: 0,
                contextTokens: 0,
              },
            },
          }
        : {}),
    };
  })
  .post("/api/sessions/:sessionId/tasks", ({ store, params, body }): unknown => {
    const sessionId = params.sessionId!;
    const row = store.session(sessionId);
    if (!row) notFound("Session");
    const input = record(body).input;
    const text = Array.isArray(input)
      ? input
          .map((part) =>
            typeof part === "object" && part !== null && "text" in part
              ? str((part as { text: unknown }).text)
              : "",
          )
          .filter((t) => t !== "")
          .join("\n")
      : "";
    if (row.status !== "idle") {
      if (record(body).queueIfBusy === true) {
        row.pendingFollowUpCount += 1;
        return json({ sessionId, queued: true } satisfies TaskCreateResponse, 202);
      }
      fail(409, "session_busy", "A Task is already running.");
    }
    store.startTask(sessionId, text || "…");
    return json({ sessionId } satisfies TaskCreateResponse, 202);
  })
  // A large attachment goes straight into the Session's scratchpad: the demo keeps nothing on disk,
  // and the answer carries the name and path the message's `file` part would then name.
  .post("/api/sessions/:sessionId/attachments", ({ store, params, query }): Answer => {
    if (!store.session(params.sessionId!)) notFound("Session");
    const name = query.get("name") ?? "attachment";
    return json(
      {
        fileName: name,
        path: `/demo/scratchpad/${name}`,
        bytes: 0,
      } satisfies AttachmentUploadResponse,
      201,
    );
  })
  // Chunked upload (a large attachment goes out as parallel slices). The demo keeps nothing, so
  // the plan is answered from the size, every slice is accepted, and completion hands back the
  // same shape the single-shot route above does.
  .post("/api/sessions/:sessionId/attachments/multipart", ({ store, params, body }): Answer => {
    if (!store.session(params.sessionId!)) notFound("Session");
    const b = record(body);
    const name = typeof b.name === "string" ? b.name : "attachment";
    const size = typeof b.size === "number" ? b.size : 0;
    const chunkSize = 4 * 1024 * 1024;
    multipartDrafts.set("demo-upload", name);
    return json(
      {
        uploadId: "demo-upload",
        chunkSize,
        totalChunks: Math.max(1, Math.ceil(size / chunkSize)),
      } satisfies MultipartUploadStartResponse,
      201,
    );
  })
  .put(
    "/api/sessions/:sessionId/attachments/multipart/:uploadId/:index",
    ({ store, params }): Answer => {
      if (!store.session(params.sessionId!)) notFound("Session");
      return empty();
    },
  )
  .post(
    "/api/sessions/:sessionId/attachments/multipart/:uploadId/complete",
    ({ store, params }): Answer => {
      if (!store.session(params.sessionId!)) notFound("Session");
      const name = multipartDrafts.get(params.uploadId!) ?? "attachment";
      multipartDrafts.delete(params.uploadId!);
      return json(
        {
          fileName: name,
          path: `/demo/scratchpad/${name}`,
          bytes: 0,
        } satisfies AttachmentUploadResponse,
        201,
      );
    },
  )
  .delete(
    "/api/sessions/:sessionId/attachments/multipart/:uploadId",
    ({ store, params }): Answer => {
      if (!store.session(params.sessionId!)) notFound("Session");
      multipartDrafts.delete(params.uploadId!);
      return empty();
    },
  )
  // What the network panel asks for when a model row is opened: the request and response the
  // server kept for that call. The demo runs no model, so the list is empty and the panel falls
  // back to what the stream itself reported.
  .get("/api/sessions/:sessionId/model-exchanges", (): ModelExchangesResponse => ({
    exchanges: [],
  }))
  // The network panel's "what the server wrote" view, by the stream id the page gave it. The
  // demo's stream is the browser's, not a server's, so nothing was ever captured: null is the
  // honest answer (the view then says so instead of an error).
  .get("/api/sessions/:sessionId/stream-writes", (): StreamWritesResponse => ({ record: null }))
  .get("/api/sessions/:sessionId/goal", (): GoalResponse => ({ goal: null }))
  // The sidebar foot's 待做 block reads every open conversation. The demo starts the list empty
  // and keeps nothing: the PUT answers the list that was sent, so an edit lands visibly and a
  // reload drops it again.
  .get("/api/sessions/:sessionId/todos", (): SessionTodosResponse => ({ items: [] }))
  .put("/api/sessions/:sessionId/todos", ({ body }): SessionTodosResponse => ({
    items: (body as SessionTodosPutRequest).items,
  }))
  .post("/api/sessions/:sessionId/approvals/:toolCallId", ({ store, params, body }) => {
    const decision = record(body).decision === "deny" ? "deny" : "allow";
    if (!store.decide(params.sessionId!, params.toolCallId!, decision)) {
      fail(404, "approval_not_found", "No approval is pending for that call.");
    }
    return empty();
  })
  .post("/api/sessions/:sessionId/tool-calls/:toolCallId/background", ({ store, params }) => {
    if (!store.detachToolCall(params.sessionId!, params.toolCallId!)) {
      fail(404, "tool_call_not_found", "That call is not executing.");
    }
    return empty();
  })
  .post("/api/sessions/:sessionId/abort", ({ store, params }) => {
    store.abort(params.sessionId!);
    return empty();
  })
  .post("/api/sessions/:sessionId/retry-now", (): RetryNowResponse => ({ skipped: false }))
  .get("/api/sessions/:sessionId/processes", ({ store, params }): SessionProcessesResponse => {
    const row = store.session(params.sessionId!);
    return {
      processes: row?.backgroundTasks?.processes
        ? [
            {
              processId: "proc-links",
              pid: 48_112,
              cmd: "node scripts/check-links.mjs --all",
              cwd: IDS.workspace,
              startedAt: row.lastActiveAt,
              running: true,
            },
          ]
        : [],
    };
  })
  .post("/api/sessions/:sessionId/processes/:processId/kill", ({ store, params }) => {
    const row = store.session(params.sessionId!);
    if (row) delete row.backgroundTasks;
    return empty();
  })
  .delete("/api/sessions/:sessionId/processes/:processId", () => empty())
  .post("/api/sessions/:sessionId/steer", ({ store, params }) => {
    const row = store.session(params.sessionId!);
    if (!row || row.status === "idle") fail(409, "not_running", "No Task is running.");
    return empty(202);
  })
  .post(
    "/api/sessions/:sessionId/subagents/:childSessionId/message",
    (): SubagentMessageResponse => ({
      outcome: "steered",
    }),
  )
  .post("/api/sessions/:sessionId/subagents/:childSessionId/abort", () => empty())
  .delete("/api/sessions/:sessionId/steer/:steerId", () =>
    fail(409, "not_pending", "Already delivered."),
  )
  .delete("/api/sessions/:sessionId/follow-ups/:followUpId", () =>
    fail(409, "follow_up_started", "Already started."),
  )
  .post("/api/sessions/:sessionId/compact", ({ store, params }): unknown => {
    const sessionId = params.sessionId!;
    if (!store.session(sessionId)) notFound("Session");
    return json({ sessionId } satisfies TaskCreateResponse, 202);
  })
  // In-session model switch. The demo answers the way the server does for a Session that
  // never ran: the row moves inside the request (200 with the Session), so the picker works
  // without a compaction to stream.
  .post("/api/sessions/:sessionId/switch-model", ({ store, params, body }): SessionResponse => {
    const to = record(body);
    const session = store.patchSession(params.sessionId!, {
      ...(typeof to.provider === "string" ? { provider: to.provider } : {}),
      ...(typeof to.modelId === "string" ? { modelId: to.modelId } : {}),
    });
    if (!session) notFound("Session");
    return { session };
  })
  .get("/api/sessions/:sessionId/context", ({ store }): SessionContextResponse => store.f.context);

// ---------------------------------------------------------------------------------------------
// Traces
// ---------------------------------------------------------------------------------------------

/** What the server derives from a Trace file, derived here from the transcript the same way. */
function analyze(history: readonly OmniMessage[]): TraceAnalysisResponse {
  const ms = (m: OmniMessage) => Date.parse(m.timestamp);
  const requests: TraceAnalysisResponse["requests"] = [];
  const tasks: TraceAnalysisResponse["tasks"] = [];
  const toolCalls: TraceAnalysisResponse["toolCalls"] = [];
  const modelSegments: TraceAnalysisResponse["modelSegments"] = [];
  const toolSpans: TraceAnalysisResponse["toolSpans"] = [];
  const usageTrend: TraceAnalysisResponse["usageTrend"] = [];
  let taskIndex = -1;
  let openRequest: (typeof requests)[number] | null = null;
  let previous: OmniMessage | null = null;
  const calls = new Map<string, { index: number; span: (typeof toolSpans)[number] }>();
  history.forEach((message, i) => {
    const p = payloadOf(message);
    if (p === null) {
      // The session_meta record opens the file: it belongs to no turn and times nothing.
      previous = message;
      return;
    }
    if (p.type === "text" && p.role === "user") {
      taskIndex += 1;
      tasks.push({
        taskIndex,
        messageFrom: i,
        messageTo: i,
        startTs: "",
        endTs: message.timestamp,
        tokens: { cacheRead: 0, cacheWrite: 0, output: 0 },
        llmMs: 0,
        toolMs: 0,
      });
    }
    const task = tasks[tasks.length - 1];
    if (task) {
      task.messageTo = i;
      task.endTs = message.timestamp;
    }
    if (p.type === "request_begin") {
      openRequest = { beginTs: message.timestamp, taskIndex: Math.max(taskIndex, 0) };
      requests.push(openRequest);
      if (task && task.startTs === "") task.startTs = message.timestamp;
    } else if (p.type === "request_end" && openRequest) {
      const duration = ms(message) - Date.parse(openRequest.beginTs);
      openRequest.endTs = message.timestamp;
      openRequest.durationMs = duration;
      openRequest.activeMs = duration;
      openRequest.status = p.status;
      if (task) task.llmMs += duration;
      openRequest = null;
    } else if (
      p.type === "thinking" ||
      (p.type === "text" && p.role === "assistant") ||
      p.type === "tool_call"
    ) {
      const kind = p.type === "thinking" ? "thinking" : p.type === "text" ? "text" : "tool_call";
      modelSegments.push({
        kind,
        startTs: previous ? previous.timestamp : message.timestamp,
        endTs: message.timestamp,
        taskIndex: Math.max(taskIndex, 0),
        ...(p.type === "tool_call" ? { toolCallId: p.tool_call_id, name: p.name } : {}),
      });
      if (p.type === "tool_call") {
        const span = {
          toolCallId: p.tool_call_id,
          name: p.name,
          callTs: message.timestamp,
          taskIndex: Math.max(taskIndex, 0),
        };
        toolSpans.push(span);
        calls.set(p.tool_call_id, { index: toolCalls.length, span });
        toolCalls.push({ toolCallId: p.tool_call_id, name: p.name, startTs: message.timestamp });
      }
    } else if (p.type === "tool_call_output") {
      const call = calls.get(p.tool_call_id);
      if (call) {
        const started = Date.parse(call.span.callTs);
        call.span.outputTs = message.timestamp;
        call.span.stopReason = p.stop_reason ?? "completed";
        const entry = toolCalls[call.index]!;
        entry.endTs = message.timestamp;
        entry.durationMs = ms(message) - started;
        entry.stopReason = p.stop_reason ?? "completed";
        if (task) task.toolMs += ms(message) - started;
      }
    } else if (p.type === "approval_decision") {
      const call = calls.get(p.tool_call_id);
      if (call) {
        call.span.approvalTs = message.timestamp;
        call.span.decision = p.decision;
      }
    } else if (p.type === "token_usage") {
      usageTrend.push({
        ts: message.timestamp,
        requestTotal: p.request.total,
        sessionTotal: p.session.total,
      });
      if (task) {
        task.tokens = {
          cacheRead: p.request.cache_read,
          cacheWrite: p.request.cache_write,
          output: p.request.output,
        };
        task.context = { ...task.tokens };
        task.cost = costOf({ ...task.tokens, provider: "deepseek" });
      }
    }
    previous = message;
  });
  const elapsedMs = tasks.reduce(
    (sum, t) => sum + (t.startTs ? Math.max(0, Date.parse(t.endTs) - Date.parse(t.startTs)) : 0),
    0,
  );
  // The context ring's bound, read off the file's head session_meta as the server does.
  const head = history.find((m) => m.type === "session_meta")?.payload;
  const contextWindow =
    head !== undefined && "model_context_window" in head ? head.model_context_window : undefined;
  return {
    elapsedMs,
    ...(contextWindow !== undefined ? { modelContextWindow: contextWindow } : {}),
    apiMs: tasks.reduce((sum, t) => sum + t.llmMs, 0),
    toolMs: tasks.reduce((sum, t) => sum + t.toolMs, 0),
    cost: tasks.reduce((sum, t) => sum + (t.cost ?? 0), 0),
    requests,
    tasks,
    toolCalls,
    modelSegments,
    toolSpans,
    otherSpans: [],
    reconnectCount: 0,
    compactionCount: 0,
    usageTrend,
  };
}

const traceFile = (ctx: Ctx, sessionId: string) => {
  const transcript = ctx.store.transcript(sessionId);
  const row = ctx.store.session(sessionId);
  if (!transcript || !row) notFound("Trace");
  return { transcript, row };
};

const traceEvents = (ctx: Ctx, sessionId: string): TraceEventsResponse => {
  const { transcript } = traceFile(ctx, sessionId);
  const offset = Number(ctx.query.get("offset")) || 0;
  const limit = Number(ctx.query.get("limit")) || 200;
  return {
    events: transcript.history.slice(offset, offset + limit),
    offset,
    limit,
    total: transcript.history.length,
  };
};

/**
 * The demo transcript stands in for a Session that was compacted once, so the Trace panel's
 * multi-shard shape is what the gallery shows: one pill per shard, and the whole-Session export
 * offered beside the per-file one.
 */
const TRACE_SHARDS = [1, 2];

/** A shard's JSON Lines content: the demo transcript, written the way the Trace Writer would. */
const traceShardContent = (ctx: Ctx, sessionId: string): string =>
  traceFile(ctx, sessionId)
    .transcript.history.map((m) => JSON.stringify(m))
    .join("\n");

const traceJsonl = (ctx: Ctx, sessionId: string) =>
  raw(traceShardContent(ctx, sessionId), {
    "content-type": "application/x-ndjson",
    "content-disposition": `attachment; filename="${sessionId}-001.jsonl"`,
  });

/** Whole-Session bundle: the same content that the per-file download serves, every shard of it. */
const traceBundle = (ctx: Ctx, sessionId: string): TraceBundle => ({
  format: "adelie-trace-bundle",
  version: 1,
  sessionId,
  shards: TRACE_SHARDS.map((index) => ({ index, content: traceShardContent(ctx, sessionId) })),
});

router
  .get("/api/sessions/:sessionId/traces", (ctx): SessionTracesResponse => {
    const { transcript, row } = traceFile(ctx, ctx.params.sessionId!);
    return {
      files: TRACE_SHARDS.map((index) => ({
        index,
        date: dayKey(Date.parse(row.createdAt)),
        sizeBytes: JSON.stringify(transcript.history).length,
        mtime: row.lastActiveAt,
      })),
    };
  })
  .get("/api/sessions/:sessionId/traces/:index", (ctx) => traceEvents(ctx, ctx.params.sessionId!))
  .get("/api/sessions/:sessionId/traces/:index/analysis", (ctx): TraceAnalysisResponse =>
    analyze(traceFile(ctx, ctx.params.sessionId!).transcript.history),
  )
  .get("/api/projects/:projectId/agents/:agentId/traces/:sessionId/export", (ctx) =>
    json(traceBundle(ctx, ctx.params.sessionId!), 200),
  )
  .get("/api/projects/:projectId/agents/:agentId/traces/:sessionId/:index", (ctx) =>
    traceEvents(ctx, ctx.params.sessionId!),
  )
  .get(
    "/api/projects/:projectId/agents/:agentId/traces/:sessionId/:index/analysis",
    (ctx): TraceAnalysisResponse =>
      analyze(traceFile(ctx, ctx.params.sessionId!).transcript.history),
  )
  .get("/api/projects/:projectId/agents/:agentId/traces/:sessionId/:index/download", (ctx) =>
    traceJsonl(ctx, ctx.params.sessionId!),
  )
  .post("/api/projects/:projectId/agents/:agentId/traces/import", (): unknown =>
    json(
      {
        sessionId: "s-imported",
        index: 1,
        date: dayKey(Date.now()),
        shards: 1,
      } satisfies TraceImportResponse,
      201,
    ),
  );

// ---------------------------------------------------------------------------------------------
// Usage
// ---------------------------------------------------------------------------------------------

function filterUsage(store: DemoStore, query: URLSearchParams, withModel: boolean): UsageDay[] {
  const from = query.get("from");
  const to = query.get("to");
  const agentId = query.get("agentId");
  const provider = query.get("provider");
  const modelId = query.get("modelId");
  return store.f.usage.filter(
    (day) =>
      (!from || day.date >= from) &&
      (!to || day.date <= to) &&
      (!agentId || day.agentId === agentId) &&
      (!withModel || !provider || (day.provider === provider && day.modelId === modelId)),
  );
}

const bucket = (day: UsageDay[]): UsageResponse["summary"]["today"] => ({
  total: day.reduce((s, d) => s + d.cacheRead + d.cacheWrite + d.output, 0),
  requests: day.reduce((s, d) => s + d.requests, 0),
  cost: day.reduce((s, d) => s + costOf(d), 0),
  hasUncosted: false,
});

/** The series bucket a day falls in at a granularity: the day, its ISO week's Monday, or its month. */
function bucketKey(date: string, granularity: UsageGranularity): string {
  if (granularity === "month") return date.slice(0, 7);
  if (granularity === "week") {
    const d = new Date(`${date}T00:00:00Z`);
    const weekday = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - weekday);
    return d.toISOString().slice(0, 10);
  }
  return date;
}

/**
 * The demo's error-ignore rules: none until the panel makes one, and they live here rather than in
 * the store because the store is fixtures, which a rule is not. A rule made in the gallery holds
 * nothing back — the demo's error table does not filter — so the panel shows it listed, and the
 * stats keep reporting 0 ignored.
 */
let demoIgnoreRules: UsageErrorIgnoreRule[] = [];

router
  .get("/api/projects/:projectId/usage/errors", ({ store, query }): UsageErrorsPage => {
    const kind = query.get("kind");
    const items = store.f.usageErrors.filter((e) => !kind || e.kind === kind);
    const offset = Number(query.get("offset")) || 0;
    const limit = Number(query.get("limit")) || items.length;
    return {
      items: items.slice(offset, offset + limit),
      total: items.reduce((n, e) => n + e.count, 0),
      rows: items.length,
    };
  })
  .delete("/api/projects/:projectId/usage/errors", ({ store, query }): UsageErrorsClearResponse => {
    // Same narrowing as the read above: the panel's clear sends the category its table is
    // showing, so the demo behaves the way the route does.
    const kind = query.get("kind");
    const going = kind ? store.f.usageErrors.filter((e) => e.kind === kind) : store.f.usageErrors;
    store.f.usageErrors = kind ? store.f.usageErrors.filter((e) => e.kind !== kind) : [];
    return { deleted: going.length };
  })
  .get("/api/projects/:projectId/usage/errors/ignores", (): UsageErrorIgnores => ({
    rules: demoIgnoreRules,
  }))
  .post("/api/projects/:projectId/usage/errors/ignores", ({ body }): UsageErrorIgnoreAdded => {
    const given = record(body);
    const rule: UsageErrorIgnoreRule = {
      id: (demoIgnoreRules.at(-1)?.id ?? 0) + 1,
      source: str(given.source),
      code: str(given.code),
      messageLike: str(given.messageLike) === "" ? null : str(given.messageLike),
      note: str(given.note) === "" ? null : str(given.note),
      createdBy: "admin",
      createdAt: new Date().toISOString(),
      hidden: 0,
      lastTs: null,
    };
    demoIgnoreRules = [...demoIgnoreRules, rule];
    // The demo's error table is fixtures: nothing new is written, so a rule covers nothing yet.
    return { rule, hidden: 0 };
  })
  .delete(
    "/api/projects/:projectId/usage/errors/ignores/:id",
    ({ params }): { removed: boolean } => {
      const before = demoIgnoreRules.length;
      demoIgnoreRules = demoIgnoreRules.filter((rule) => String(rule.id) !== params.id);
      return { removed: demoIgnoreRules.length !== before };
    },
  )
  .get("/api/projects/:projectId/usage/model-totals", ({ store }): UsageModelTotals => {
    const totals = new Map<string, UsageModelTotals["totals"][number]>();
    for (const day of store.f.usage) {
      const key = `${day.provider}/${day.modelId}`;
      const entry = totals.get(key) ?? {
        provider: day.provider,
        modelId: day.modelId,
        tokens: 0,
        requests: 0,
      };
      entry.tokens += day.cacheRead + day.cacheWrite + day.output;
      entry.requests += day.requests;
      totals.set(key, entry);
    }
    return { totals: [...totals.values()] };
  })
  // Usage by day, split by Session (the account menu's run record). The fixtures are daily
  // rows that already name their Session, so this folds the same rows the cost center reads;
  // today is always answered, at zero when nothing ran.
  .get("/api/projects/:projectId/usage/session-days", ({ store, query }): UsageSessionDays => {
    const days = Number(query.get("days") ?? "7");
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      fail(400, "bad_request", "days must be a whole number between 1 and 90.");
    }
    const today = dayKey(store.f.now);
    const from = dayKey(store.f.now - (days - 1) * 86_400_000);
    const byDate = new Map<string, UsageSessionDay>();
    for (const row of store.f.usage) {
      if (row.date < from || row.date > today) continue;
      const day = byDate.get(row.date) ?? {
        date: row.date,
        cacheRead: 0,
        cacheWrite: 0,
        output: 0,
        total: 0,
        requests: 0,
        cost: 0,
        hasUncosted: false,
        sessions: [],
      };
      const title = store.f.sessions.find((s) => s.sessionId === row.sessionId)?.title;
      const session = day.sessions.find((s) => s.sessionId === row.sessionId) ?? {
        sessionId: row.sessionId,
        agentId: row.agentId,
        ...(title !== undefined ? { title } : {}),
        cacheRead: 0,
        cacheWrite: 0,
        output: 0,
        total: 0,
        requests: 0,
        cost: 0,
        hasUncosted: false,
      };
      if (!day.sessions.includes(session)) day.sessions.push(session);
      for (const target of [day, session]) {
        target.cacheRead += row.cacheRead;
        target.cacheWrite += row.cacheWrite;
        target.output += row.output;
        target.total += row.cacheRead + row.cacheWrite + row.output;
        target.requests += row.requests;
        target.cost = (target.cost ?? 0) + costOf(row);
      }
      byDate.set(row.date, day);
    }
    const out = [...byDate.values()];
    for (const day of out) day.sessions.sort((a, b) => b.total - a.total);
    out.sort((a, b) => b.date.localeCompare(a.date));
    if (!byDate.has(today)) {
      out.unshift({
        date: today,
        cacheRead: 0,
        cacheWrite: 0,
        output: 0,
        total: 0,
        requests: 0,
        cost: 0,
        hasUncosted: false,
        sessions: [],
      });
    }
    return { days: out };
  })
  .get("/api/projects/:projectId/usage", usageDashboard)
  // The all-Projects read: the same figures, answered by Project (the demo has one).
  .get("/api/usage", usageAllDashboard);

/**
 * The dashboard for the demo Project — the single-Project read both routes start from.
 */
function usageDashboard({ store, query }: Ctx): UsageResponse {
  const groupBy = (query.get("groupBy") ?? "date") as UsageGroupBy;
  const granularity = (query.get("granularity") ?? "day") as UsageGranularity;
  const days = filterUsage(store, query, true);
  const today = dayKey(store.f.now);
  const weekAgo = dayKey(store.f.now - 7 * 86_400_000);
  const keyOf = (d: UsageDay) =>
    groupBy === "date"
      ? d.date
      : groupBy === "agent"
        ? d.agentId
        : groupBy === "model"
          ? d.modelId
          : d.sessionId;
  const groups = new Map<string, UsageResponse["groups"][number]>();
  for (const d of days) {
    const key = keyOf(d);
    const row = groups.get(key) ?? {
      key,
      ...(groupBy === "model" ? { provider: d.provider } : {}),
      cacheRead: 0,
      cacheWrite: 0,
      output: 0,
      total: 0,
      requests: 0,
      cost: 0,
      hasUncosted: false,
    };
    row.cacheRead += d.cacheRead;
    row.cacheWrite += d.cacheWrite;
    row.output += d.output;
    row.total += d.cacheRead + d.cacheWrite + d.output;
    row.requests += d.requests;
    row.cost = (row.cost ?? 0) + costOf(d);
    groups.set(key, row);
  }
  const buckets = new Map<string, UsageResponse["series"][number]>();
  const dates = [...new Set(days.map((d) => d.date))].sort();
  for (const date of dates) {
    const key = bucketKey(date, granularity);
    if (!buckets.has(key)) {
      buckets.set(key, {
        bucket: key,
        cacheRead: 0,
        cacheWrite: 0,
        output: 0,
        total: 0,
        cost: 0,
        requests: 0,
        completed: 0,
        denominator: 0,
      });
    }
  }
  const perAgent = new Map<string, UsageResponse["byAgentSeries"][number]>();
  const perModel = new Map<string, UsageResponse["byModelSeries"][number]>();
  const keys = [...buckets.keys()];
  const zeros = () => keys.map(() => 0);
  for (const d of days) {
    const key = bucketKey(d.date, granularity);
    const point = buckets.get(key)!;
    point.cacheRead += d.cacheRead;
    point.cacheWrite += d.cacheWrite;
    point.output += d.output;
    point.total += d.cacheRead + d.cacheWrite + d.output;
    point.cost = (point.cost ?? 0) + costOf(d);
    point.requests += d.requests;
    point.completed += d.completed;
    point.denominator += d.requests - d.aborted;
    const index = keys.indexOf(key);
    const agent = perAgent.get(d.agentId) ?? {
      agentId: d.agentId,
      requests: zeros(),
      completed: zeros(),
      denominator: zeros(),
    };
    agent.requests[index]! += d.requests;
    agent.completed[index]! += d.completed;
    agent.denominator[index]! += d.requests - d.aborted;
    perAgent.set(d.agentId, agent);
    const modelKey = `${d.provider}/${d.modelId}`;
    const model = perModel.get(modelKey) ?? {
      provider: d.provider,
      modelId: d.modelId,
      requests: zeros(),
      completed: zeros(),
      denominator: zeros(),
    };
    model.requests[index]! += d.requests;
    model.completed[index]! += d.completed;
    model.denominator[index]! += d.requests - d.aborted;
    perModel.set(modelKey, model);
  }
  const unexpected = store.f.usageErrors.filter((e) => e.kind === "unexpected").length;
  return {
    summary: {
      today: bucket(store.f.usage.filter((d) => d.date === today)),
      last7d: bucket(store.f.usage.filter((d) => d.date >= weekAgo)),
      total: bucket(store.f.usage),
    },
    groupBy,
    groups: [...groups.values()],
    granularity,
    series: keys.map((key) => buckets.get(key)!),
    byAgentSeries: [...perAgent.values()],
    byModelSeries: [...perModel.values()],
    errors: {
      total: store.f.usageErrors.reduce((n, e) => n + e.count, 0),
      rows: store.f.usageErrors.length,
      unexpected,
      ignored: 0,
      topCode: store.f.usageErrors[0]
        ? {
            source: store.f.usageErrors[0].source,
            code: store.f.usageErrors[0].code,
            kind: store.f.usageErrors[0].kind,
            count: 1,
          }
        : null,
      recent: store.f.usageErrors,
    },
    agentIds: [...new Set(store.f.usage.map((d) => d.agentId))],
    models: [...perModel.values()].map(({ provider, modelId }) => ({ provider, modelId })),
  };
}

/**
 * The all-Projects read (`GET /api/usage`): one Project in the demo, so every bucket's counts
 * land on it, and the by-Agent dimension is empty — agent ids repeat across Projects, so that
 * chart is answered by Project instead (the same contract the server keeps).
 */
function usageAllDashboard(ctx: Ctx): UsageResponse {
  const res = usageDashboard(ctx);
  return {
    ...res,
    byAgentSeries: [],
    byProjectSeries: [
      {
        projectId: IDS.project,
        requests: res.series.map((p) => p.requests),
        completed: res.series.map((p) => p.completed),
        denominator: res.series.map((p) => p.denominator),
      },
    ],
    agentIds: [],
  };
}

// ---------------------------------------------------------------------------------------------
// Workspace files
// ---------------------------------------------------------------------------------------------

const normalizePath = (path: string) => path.replace(/^\.?\/+/, "").replace(/\/+$/, "");

/**
 * The Files panel's operations over the one demo Workspace, for both ways the panel names it: a
 * Session (`/api/sessions/:sessionId/files…`) and a directory (`/api/projects/:projectId/
 * workspace-files…?workspace=`, the new-chat draft's folder). Every scope sees the same files.
 */
const workspaceFiles = {
  list: ({ store, query }: Ctx): WorkspaceFilesResponse => {
    const path = normalizePath(query.get("path") ?? "");
    const entries = store.f.workspace.entries[path];
    if (!entries) notFound("Directory");
    return { path, entries };
  },
  read: ({ store, query }: Ctx) => {
    const path = normalizePath(query.get("path") ?? "");
    const content = store.f.workspace.content[path];
    if (content === undefined) notFound("File");
    const name = path.slice(path.lastIndexOf("/") + 1);
    return raw(content, {
      "content-type": path.endsWith(".json") ? "application/json" : "text/plain; charset=utf-8",
      etag: `"${content.length}-${path.length}"`,
      ...(query.get("download") === "1"
        ? { "content-disposition": `attachment; filename="${name}"` }
        : {}),
    });
  },
  write: ({ store, query, body }: Ctx) => {
    const path = normalizePath(query.get("path") ?? "");
    const data = str(record(body).dataBase64);
    try {
      store.f.workspace.content[path] = decodeURIComponent(escape(atob(data)));
    } catch {
      store.f.workspace.content[path] = "";
    }
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    const name = path.slice(path.lastIndexOf("/") + 1);
    const entries = (store.f.workspace.entries[dir] ??= []);
    const size = store.f.workspace.content[path]!.length;
    const existing = entries.find((e) => e.name === name);
    if (existing) {
      existing.sizeBytes = size;
      existing.mtime = new Date().toISOString();
    } else entries.push({ name, kind: "file", sizeBytes: size, mtime: new Date().toISOString() });
    return empty();
  },
  remove: ({ store, query }: Ctx) => {
    const path = normalizePath(query.get("path") ?? "");
    delete store.f.workspace.content[path];
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    const name = path.slice(path.lastIndexOf("/") + 1);
    store.f.workspace.entries[dir] = (store.f.workspace.entries[dir] ?? []).filter(
      (e) => e.name !== name,
    );
    return empty();
  },
  reveal: () => fail(404, "not_desktop", "Only the desktop shell can reveal a file."),
  create: ({ store, body }: Ctx) => {
    const { path: named, kind } = record(body);
    const path = normalizePath(str(named));
    if (path === "") fail(400, "bad_request", "path must name the new entry.");
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    const name = path.slice(path.lastIndexOf("/") + 1);
    const entries = (store.f.workspace.entries[dir] ??= []);
    if (entries.some((e) => e.name === name))
      fail(409, "target_exists", "Something already exists at this path.");
    const mtime = new Date().toISOString();
    if (kind === "dir") {
      entries.push({ name, kind: "dir", sizeBytes: 0, mtime });
      store.f.workspace.entries[path] ??= [];
    } else {
      entries.push({ name, kind: "file", sizeBytes: 0, mtime });
      store.f.workspace.content[path] = "";
    }
    return empty();
  },
  /** A file moves alone; a folder takes every listing and file under it along. */
  move: ({ store, body }: Ctx) => {
    const { from, to } = record(body);
    const source = normalizePath(str(from));
    const target = normalizePath(str(to));
    const ws = store.f.workspace;
    const folder = ws.entries[source] !== undefined;
    if (!folder && ws.content[source] === undefined) notFound("File");
    if (ws.content[target] !== undefined || ws.entries[target] !== undefined)
      fail(409, "target_exists", "The destination exists.");
    if (folder && target.startsWith(`${source}/`))
      fail(400, "bad_request", "A folder cannot move into itself.");
    const moved = (path: string) =>
      path === source || path.startsWith(`${source}/`)
        ? `${target}${path.slice(source.length)}`
        : path;
    for (const key of Object.keys(ws.content)) {
      const next = moved(key);
      if (next === key) continue;
      ws.content[next] = ws.content[key]!;
      delete ws.content[key];
    }
    for (const key of Object.keys(ws.entries)) {
      const next = moved(key);
      if (next === key) continue;
      ws.entries[next] = ws.entries[key]!;
      delete ws.entries[key];
    }
    const parentOf = (path: string) =>
      path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
    const was = (ws.entries[parentOf(source)] ?? []).find((e) => e.name === nameOf(source));
    ws.entries[parentOf(source)] = (ws.entries[parentOf(source)] ?? []).filter(
      (e) => e.name !== nameOf(source),
    );
    (ws.entries[parentOf(target)] ??= []).push({
      name: nameOf(target),
      kind: folder ? "dir" : "file",
      sizeBytes: was?.sizeBytes ?? 0,
      mtime: new Date().toISOString(),
    });
    return empty();
  },
  /**
   * A .docx's text as Markdown, which the server extracts for the Files panel's Word preview
   * (see `routes/workspace-files.ts`). The demo Workspace is text, so the "extraction" is simply
   * what the fixtures hold at that path — the panel routes on the file's name and never reads
   * these bytes as a document. The legacy-.doc and no-extraction answers are the server's own
   * codes, so the panel's two refusal messages are exercised here too.
   */
  previewText: ({ store, query }: Ctx) => {
    const path = normalizePath(query.get("path") ?? "");
    const content = store.f.workspace.content[path];
    if (content === undefined) notFound("File");
    const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
    if (name.endsWith(".doc"))
      fail(
        415,
        "doc_legacy",
        "Legacy .doc files cannot be previewed; save the file as .docx or download it.",
      );
    if (!name.endsWith(".docx"))
      fail(415, "preview_unavailable", "No text preview for this file type.");
    return raw(content, {
      "content-type": "text/markdown; charset=utf-8",
      etag: `"${content.length}-${path.length}"`,
    });
  },
  search: ({ store, query }: Ctx): WorkspaceSearchResponse => {
    const q = (query.get("q") ?? "").toLowerCase();
    if (q === "") fail(400, "empty_query", "Nothing to search for.");
    const hits: WorkspaceSearchResponse["hits"] = [];
    for (const [dir, entries] of Object.entries(store.f.workspace.entries)) {
      for (const entry of entries) {
        if (entry.name.toLowerCase().includes(q)) {
          hits.push({
            path: dir ? `${dir}/${entry.name}` : entry.name,
            kind: entry.kind,
            sizeBytes: entry.sizeBytes,
            mtime: entry.mtime,
          });
        }
      }
    }
    return { hits, truncated: false };
  },
};

for (const base of ["/api/sessions/:sessionId/files", "/api/projects/:projectId/workspace-files"]) {
  router
    .get(base, workspaceFiles.list)
    .get(`${base}/content`, workspaceFiles.read)
    .get(`${base}/preview-text`, workspaceFiles.previewText)
    .put(`${base}/content`, workspaceFiles.write)
    .delete(`${base}/content`, workspaceFiles.remove)
    .post(`${base}/reveal`, workspaceFiles.reveal)
    .post(`${base}/create`, workspaceFiles.create)
    .post(`${base}/move`, workspaceFiles.move)
    .get(`${base}/search`, workspaceFiles.search);
}

router
  // The separate preview origin has no counterpart here: the file is served as the page itself.
  .get("/api/sessions/:sessionId/files/preview-redirect", ({ store, query }) => {
    const path = normalizePath(query.get("path") ?? "");
    const content = store.f.workspace.content[path];
    if (content === undefined) notFound("File");
    return raw(content, {
      "content-type": path.endsWith(".html")
        ? "text/html; charset=utf-8"
        : "text/plain; charset=utf-8",
    });
  })
  .post("/api/sessions/:sessionId/files/stat", ({ store, body }): FilesStatResponse => {
    const paths = record(body).paths;
    return {
      existing: Array.isArray(paths)
        ? paths.filter(
            (p): p is string =>
              typeof p === "string" && store.f.workspace.content[normalizePath(p)] !== undefined,
          )
        : [],
    };
  });

// ---------------------------------------------------------------------------------------------
// Schedules
// ---------------------------------------------------------------------------------------------

const withoutAgent = (item: ProjectSchedulesResponse["schedules"][number]): ScheduleItem => {
  const { agentId, ...rest } = item;
  void agentId;
  return rest;
};

router
  .get("/api/projects/:projectId/agents/:agentId/schedules", (ctx): SchedulesResponse => ({
    schedules: ctx.store.f.schedules
      .filter((s) => s.agentId === agentOf(ctx).agentId)
      .map(withoutAgent),
    invalidFiles: [],
  }))
  .get("/api/projects/:projectId/schedules", ({ store }): ProjectSchedulesResponse => ({
    schedules: store.f.schedules,
    invalidFiles: [],
  }))
  // The demo data root holds one Project, so the cross-Project overview draws one section here:
  // what this answers is the *shape* (Projects, each with its own tasks and the name to head it
  // with), which is what the page is built from.
  .get("/api/schedules", ({ store }): AllProjectSchedulesResponse => ({
    projects: [
      {
        projectId: store.f.project.projectId,
        name: store.f.project.name ?? store.f.project.projectId,
        schedules: store.f.schedules,
        invalidFiles: [],
      },
    ],
  }))
  .post("/api/projects/:projectId/agents/:agentId/schedules", (ctx): unknown => {
    const agent = agentOf(ctx);
    const body = record(ctx.body);
    const name = str(body.name, `task-${ctx.store.f.schedules.length + 1}`);
    if (ctx.store.f.schedules.some((s) => s.agentId === agent.agentId && s.name === name)) {
      fail(409, "schedule_exists", "A task with that name exists.");
    }
    const item: ProjectSchedulesResponse["schedules"][number] = {
      agentId: agent.agentId,
      name,
      prompt: str(body.prompt),
      enabled: body.enabled !== false,
      startAt: str(body.startAt, new Date().toISOString()),
      ...(typeof body.period === "string" ? { period: body.period } : {}),
      ...(typeof body.endAt === "string" ? { endAt: body.endAt } : {}),
      ...(typeof body.sessionId === "string" ? { sessionId: body.sessionId } : {}),
      ...(typeof body.workspace === "string" ? { workspace: body.workspace } : {}),
      ...(typeof body.modelId === "string" && typeof body.provider === "string"
        ? { modelId: body.modelId, provider: body.provider }
        : {}),
      status: body.enabled === false ? "disabled" : "active",
      nextFireAt: str(body.startAt, new Date(Date.now() + 3_600_000).toISOString()),
      queued: false,
      creatorUserId: ctx.store.f.user.userId,
    };
    ctx.store.f.schedules.push(item);
    agent.scheduleCount += 1;
    return json(withoutAgent(item), 201);
  })
  .put("/api/projects/:projectId/agents/:agentId/schedules/:name", (ctx): ScheduleItem => {
    const agent = agentOf(ctx);
    const item = ctx.store.f.schedules.find(
      (s) => s.agentId === agent.agentId && s.name === ctx.params.name,
    );
    if (!item) notFound("Scheduled task");
    const body = record(ctx.body);
    Object.assign(item, body);
    item.status = item.enabled ? "active" : "disabled";
    if (item.enabled)
      item.nextFireAt = item.nextFireAt ?? new Date(Date.now() + 3_600_000).toISOString();
    else delete item.nextFireAt;
    return withoutAgent(item);
  })
  .delete("/api/projects/:projectId/agents/:agentId/schedules/:name", (ctx) => {
    const agent = agentOf(ctx);
    const before = ctx.store.f.schedules.length;
    ctx.store.f.schedules = ctx.store.f.schedules.filter(
      (s) => !(s.agentId === agent.agentId && s.name === ctx.params.name),
    );
    if (ctx.store.f.schedules.length === before) notFound("Scheduled task");
    agent.scheduleCount = Math.max(0, agent.scheduleCount - 1);
    return empty();
  });

// ---------------------------------------------------------------------------------------------
// Plugins, skills and hooks
// ---------------------------------------------------------------------------------------------

const installedOf = (ctx: Ctx) => {
  const agent = agentOf(ctx);
  return (ctx.store.f.installed[agent.agentId] ??= { skills: [], hooks: [], workflows: [] });
};

/** What one Agent holds of the plugin library, as the server's install routes answer it. */
const installedParts = (
  installed: ReturnType<typeof installedOf>,
): AgentPluginsInstallResponse => ({
  skills: installed.skills,
  hooks: installed.hooks,
  workflows: installed.workflows,
});

const libraryPlugins = (store: DemoStore) => store.f.library.groups.flatMap((g) => g.plugins);

router
  .get("/api/plugins", ({ store }): PluginLibraryResponse => store.f.library)
  .get("/api/plugins/directory", ({ store }): PluginDirectoryResponse => ({
    path: "/home/demo/.adelie/data/plugins",
    plugins: libraryPlugins(store)
      .filter((plugin) => plugin.source === "user")
      .map((plugin) => plugin.name)
      .sort(),
  }))
  .get("/api/plugins/registry", ({ store }): PluginIndexResponse => store.f.pluginIndex)
  .get("/api/plugins/registry/readme", ({ store, query }): PluginReadmeResponse => {
    const name = query.get("name") ?? "";
    return { name, readme: store.f.readmes[name] ?? null };
  })
  .get("/api/plugins/:plugin/files", ({ store, params }): PluginFilesResponse => {
    const files = store.f.pluginFiles[params.plugin!];
    if (!files) {
      if (!libraryPlugins(store).some((p) => p.name === params.plugin)) notFound("Plugin");
      return { files: {} };
    }
    return { files };
  })
  // On-demand translation spends the Project's default model on the server, so the demo does
  // not pretend to do it.
  .post("/api/plugins/:plugin/translate", () => readOnly("translate a plugin file"))
  // An import needs a server: the upload's zip would have to be unpacked and validated, and the
  // download fetched — the demo has neither, the same as the two archive installs (see
  // skills/hooks above). The directory line and the delete below are the demo's own state, so
  // they answer for real.
  .post("/api/plugins/upload", () => readOnly("import a plugin archive"))
  .post("/api/plugins/download", () => readOnly("download a plugin from a URL"))
  .get("/api/plugins/:plugin/archive", ({ params }) =>
    raw("PK\u0003\u0004 demo archive", {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${params.plugin}.zip"`,
    }),
  )
  .delete("/api/plugins/:plugin", ({ store, params }) => {
    const group = store.f.library.groups.find((g) =>
      g.plugins.some((p) => p.name === params.plugin && p.source === "user"),
    );
    if (!group) notFound("Plugin");
    group.plugins = group.plugins.filter((p) => !(p.name === params.plugin && p.source === "user"));
    return empty();
  })
  .get("/api/projects/:projectId/agents/:agentId/plugins", (ctx): AgentPluginsInstallResponse =>
    installedParts(installedOf(ctx)),
  )
  .post("/api/projects/:projectId/agents/:agentId/plugins", (ctx): unknown => {
    const installed = installedOf(ctx);
    const agent = agentOf(ctx);
    const names = record(ctx.body).names;
    const wanted = Array.isArray(names)
      ? names.filter((n): n is string => typeof n === "string")
      : [];
    for (const name of wanted) {
      const plugin = libraryPlugins(ctx.store).find((p) => p.name === name);
      if (!plugin) fail(404, "unknown_plugin", `No plugin named ${name}.`);
      for (const skill of plugin.skills) {
        installed.skills = installed.skills.filter((s) => s.name !== skill.name);
        installed.skills.push({ ...skill });
      }
      if (plugin.hooks.length > 0) {
        installed.hooks = installed.hooks.filter((h) => h.name !== plugin.name);
        installed.hooks.push({
          name: plugin.name,
          description: plugin.description,
          ...(plugin.descriptionZh ? { descriptionZh: plugin.descriptionZh } : {}),
          version: plugin.version,
          events: [...plugin.hooks],
        });
      }
      // The apps a plugin ships are installed beside its skills and hooks; each folder then
      // names this plugin as the one that wrote it, the way the server's install marker says.
      for (const id of plugin.workflows ?? []) {
        installed.workflows = installed.workflows.filter((w) => w.id !== id);
        installed.workflows.push({ id, plugin: { name: plugin.name, version: plugin.version } });
      }
      agent.pluginUpdates = agent.pluginUpdates.filter((u) => u.name !== name);
    }
    agent.skillCount = installed.skills.length;
    agent.hookCount = installed.hooks.length;
    return json(installedParts(installed), 201);
  })
  .get("/api/projects/:projectId/agents/:agentId/skills", (ctx): AgentSkillsResponse => ({
    skills: installedOf(ctx).skills,
  }))
  .get("/api/projects/:projectId/agents/:agentId/hooks", (ctx): AgentHooksResponse => ({
    hooks: installedOf(ctx).hooks,
  }))
  .delete("/api/projects/:projectId/agents/:agentId/hooks/:name", (ctx) => {
    const installed = installedOf(ctx);
    const before = installed.hooks.length;
    installed.hooks = installed.hooks.filter((h) => h.name !== ctx.params.name);
    if (installed.hooks.length === before) notFound("Hook package");
    agentOf(ctx).hookCount = installed.hooks.length;
    return empty();
  })
  .post("/api/projects/:projectId/agents/:agentId/hooks/archive", () =>
    readOnly("install a hook archive"),
  )
  .get("/api/projects/:projectId/agents/:agentId/hooks/:name/archive", ({ params }) =>
    raw("PK\u0003\u0004 demo archive", {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${params.name}.zip"`,
    }),
  )
  .post("/api/projects/:projectId/agents/:agentId/skills/archive", () =>
    readOnly("install a skill archive"),
  )
  .get("/api/projects/:projectId/agents/:agentId/skills/:name/archive", ({ params }) =>
    raw("PK\u0003\u0004 demo archive", {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${params.name}.zip"`,
    }),
  )
  .delete("/api/projects/:projectId/agents/:agentId/skills/:name", (ctx) => {
    const installed = installedOf(ctx);
    const before = installed.skills.length;
    installed.skills = installed.skills.filter((s) => s.name !== ctx.params.name);
    if (installed.skills.length === before) notFound("Skill");
    agentOf(ctx).skillCount = installed.skills.length;
    return empty();
  });

// ---------------------------------------------------------------------------------------------
// Benchmarks
// ---------------------------------------------------------------------------------------------

const benchmarkOf = ({ store, params }: Ctx) => {
  const benchmark = store.f.benchmarks.find((b) => b.id === params.benchmarkId);
  if (!benchmark) notFound("Benchmark");
  return benchmark;
};

const caseFilesOf = (ctx: Ctx, material: CaseMaterial): Record<string, string> => {
  const benchmark = benchmarkOf(ctx);
  const files = ctx.store.f.caseFiles[`${benchmark.id}/${ctx.params.caseId}`];
  if (!files) notFound("Case");
  return files[material];
};

const listCaseFiles = (ctx: Ctx, material: CaseMaterial): WorkspaceFilesResponse => {
  const files = caseFilesOf(ctx, material);
  const path = normalizePath(ctx.query.get("path") ?? "");
  const seen = new Set<string>();
  const entries: WorkspaceFilesResponse["entries"] = [];
  for (const [filePath, content] of Object.entries(files)) {
    if (path !== "" && !filePath.startsWith(`${path}/`)) continue;
    const rest = path === "" ? filePath : filePath.slice(path.length + 1);
    const name = rest.split("/")[0]!;
    if (seen.has(name)) continue;
    seen.add(name);
    const isDir = rest.includes("/");
    entries.push({
      name,
      kind: isDir ? "dir" : "file",
      sizeBytes: isDir ? 0 : content.length,
      mtime: new Date(ctx.store.f.now).toISOString(),
    });
  }
  return { path, entries };
};

const caseFileContent = (ctx: Ctx, material: CaseMaterial) => {
  const files = caseFilesOf(ctx, material);
  const path = normalizePath(ctx.query.get("path") ?? "");
  const content = files[path];
  if (content === undefined) notFound("File");
  return raw(content, { "content-type": "text/plain; charset=utf-8", etag: `"${content.length}"` });
};

router
  .get("/api/projects/:projectId/benchmarks", ({ store }): BenchmarksResponse => ({
    benchmarks: store.f.benchmarks,
  }))
  .get("/api/projects/:projectId/benchmarks/:benchmarkId/cases", (ctx): BenchmarkCasesResponse => ({
    cases: ctx.store.f.benchmarkCases[benchmarkOf(ctx).id] ?? [],
  }))
  .post("/api/projects/:projectId/benchmarks", ({ store, body }): unknown => {
    const { id, title, description, runs, cases } = record(body);
    const benchmarkId = str(id, `benchmark-${store.f.benchmarks.length + 1}`);
    if (store.f.benchmarks.some((b) => b.id === benchmarkId))
      fail(409, "benchmark_exists", "That id is taken.");
    const list = Array.isArray(cases) ? (cases as Array<Record<string, unknown>>) : [];
    const benchmark: BenchmarksResponse["benchmarks"][number] = {
      id: benchmarkId,
      title: str(title, benchmarkId),
      ...(typeof description === "string" ? { description } : {}),
      runs: typeof runs === "number" ? runs : 1,
      status: "published",
      caseCount: list.length,
      evaluations: [],
      agentIds: [],
    };
    store.f.benchmarks.push(benchmark);
    store.f.benchmarkCases[benchmarkId] = list.map((c) => ({
      id: str(c.id),
      title: str(c.title, str(c.id)),
    }));
    for (const c of list) {
      store.f.caseFiles[`${benchmarkId}/${str(c.id)}`] = {
        statement: { "README.md": `# ${str(c.title)}\n\n${str(c.statement)}\n` },
        rubric: { "README.md": str(c.rubric) },
      };
    }
    return json({ benchmark } satisfies BenchmarkCreateResponse, 201);
  })
  .delete("/api/projects/:projectId/benchmarks/:benchmarkId", (ctx) => {
    const benchmark = benchmarkOf(ctx);
    ctx.store.f.benchmarks = ctx.store.f.benchmarks.filter((b) => b.id !== benchmark.id);
    return empty();
  })
  .get("/api/projects/:projectId/benchmarks/:benchmarkId/cases/:caseId/files", (ctx) =>
    listCaseFiles(ctx, "statement"),
  )
  .get("/api/projects/:projectId/benchmarks/:benchmarkId/cases/:caseId/rubric/files", (ctx) =>
    listCaseFiles(ctx, "rubric"),
  )
  .get("/api/projects/:projectId/benchmarks/:benchmarkId/cases/:caseId/files/content", (ctx) =>
    caseFileContent(ctx, "statement"),
  )
  .get(
    "/api/projects/:projectId/benchmarks/:benchmarkId/cases/:caseId/rubric/files/content",
    (ctx) => caseFileContent(ctx, "rubric"),
  );

// ---------------------------------------------------------------------------------------------
// Agent State export / import
// ---------------------------------------------------------------------------------------------

router
  .get("/api/projects/:projectId/agents/:agentId/export", ({ params }) =>
    raw("\u001f\u008b demo snapshot", {
      "content-type": "application/gzip",
      "content-disposition": `attachment; filename="${params.agentId}.tar.gz"`,
    }),
  )
  .post("/api/projects/:projectId/agents/:agentId/import", () => readOnly("import a snapshot"));

// ---------------------------------------------------------------------------------------------
// Machines (admin)
// ---------------------------------------------------------------------------------------------

const machinesResponse = (store: DemoStore): MachinesResponse => store.f.machines;

router
  .get("/api/projects/:projectId/machines", ({ store }) => machinesResponse(store))
  .post("/api/projects/:projectId/machines/probe", ({ store }) => {
    const checkedAt = new Date().toISOString();
    for (const machine of store.f.machines.machines) {
      if (machine.status) machine.status = { ...machine.status, checkedAt };
    }
    return machinesResponse(store);
  })
  .post("/api/projects/:projectId/machines/use", ({ store, body }): unknown => {
    const ids = record(body).machines;
    const refused: MachinesUseResponse["refused"] = Array.isArray(ids)
      ? ids
          .filter((id): id is string => typeof id === "string")
          .map((machineId) => ({ machineId, why: "no-image" as const }))
      : [];
    return json({ ...machinesResponse(store), refused } satisfies MachinesUseResponse, 202);
  })
  .post(
    "/api/projects/:projectId/machines/ssh-hosts/password/probe",
    (): SshPasswordProbeResponse => ({
      alias: "demo-host",
      host: "203.0.113.5",
      port: 22,
      user: "ubuntu",
      fingerprint: "SHA256:demoFingerprintDemoFingerprintDemoFingerprint00",
      keyType: "ssh-ed25519",
    }),
  )
  .post("/api/projects/:projectId/machines/ssh-hosts/password", ({ store }): unknown => {
    store.f.machines.machines.push({
      id: "ssh:demo-host",
      alias: "demo-host",
      name: null,
      ssh: { host: "203.0.113.5", user: "ubuntu", port: 22 },
      addedAt: new Date().toISOString(),
      firstConnectedAt: null,
      lastConnectedAt: null,
      installed: null,
      machineId: null,
      local: false,
      connection: null,
      api: null,
      status: null,
      root: `~/.adelie/data`,
    });
    return json(
      { alias: "demo-host", ...machinesResponse(store) } satisfies SshPasswordHostResponse,
      201,
    );
  })
  .post("/api/projects/:projectId/machines/ssh-hosts", ({ store, body }): unknown => {
    const { alias, hostName } = record(body);
    const name = str(alias, "new-host");
    if (store.f.machines.machines.some((m) => m.alias === name))
      fail(409, "ssh_host_exists", "That alias exists.");
    store.f.machines.machines.push({
      id: `ssh:${name}`,
      alias: name,
      name: null,
      ssh: { host: str(hostName, "203.0.113.5"), user: null, port: null },
      addedAt: new Date().toISOString(),
      firstConnectedAt: null,
      lastConnectedAt: null,
      installed: null,
      machineId: null,
      local: false,
      connection: null,
      api: null,
      status: null,
      root: `~/.adelie/data`,
    });
    void hostName;
    return json(machinesResponse(store), 201);
  })
  .get("/api/projects/:projectId/machines/ssh-hosts/:alias", ({ params }): SshHostResponse => ({
    alias: params.alias!,
    hostName: `${params.alias}.example.internal`,
    user: "ubuntu",
    port: 22,
    editable: true,
  }))
  .put("/api/projects/:projectId/machines/ssh-hosts/:alias", ({ store }) => machinesResponse(store))
  .put("/api/projects/:projectId/machines/:machineId/name", ({ store, body, params }) => {
    const machine = store.f.machines.machines.find((m) => m.id === params.machineId);
    if (machine === undefined) fail(404, "unknown_machine", "No such machine.");
    const name = typeof record(body).name === "string" ? String(record(body).name).trim() : "";
    machine.name = name === "" ? null : name;
    return machinesResponse(store);
  })
  .post("/api/projects/:projectId/machines/stop-using", ({ store }) => machinesResponse(store))
  .post("/api/projects/:projectId/machines/:machineId/install", () =>
    readOnly("install on a machine"),
  )
  .post("/api/projects/:projectId/machines/:machineId/connect", () => readOnly("connect a machine"))
  .post("/api/projects/:projectId/machines/:machineId/release", ({ store }) =>
    machinesResponse(store),
  )
  .post("/api/projects/:projectId/machines/:machineId/restart", () => readOnly("restart a machine"))
  .post("/api/projects/:projectId/machines/:machineId/disconnect", ({ store }) =>
    machinesResponse(store),
  )
  .delete("/api/projects/:projectId/machines/:machineId/job", ({ store }) =>
    machinesResponse(store),
  );

// ---------------------------------------------------------------------------------------------
// Version and self-update
// ---------------------------------------------------------------------------------------------

const idleJob: UpdateJobStatus = { state: "idle", targetVersion: null, output: "" };

router
  .get("/api/version", ({ store }): VersionResponse => store.f.version)
  .get("/api/version/history", (): VersionHistoryResponse => ({
    current: null,
    entries: [],
    lastRollback: null,
  }))
  .post("/api/version/history/rollback", () => readOnly("roll a version back"))
  .get("/api/version/history/ifaces/:hash", () => notFound("Interface table"))
  .get("/api/version/history/diff", () => ({ added: [], removed: [], changed: [] }))
  .get("/api/version/update-check", ({ store }): UpdateCheckResponse => store.f.update)
  .get("/api/version/update", (): UpdateJobStatus => idleJob)
  .post("/api/version/update", () => readOnly("update the server"))
  .post("/api/version/restart", (): RestartResponse => ({
    restarting: false,
    reason: "no_supervisor",
  }));

// ---------------------------------------------------------------------------------------------
// Feedback: the demo answers as an install that has a queue behind it, so the entry renders
// ---------------------------------------------------------------------------------------------

/** How many submissions the demo has accepted, so each one is answered with its own item id. */
let filedFeedback = 0;

router
  .get("/api/feedback", (): FeedbackConfigResponse => ({ ok: true, configured: true }))
  .post("/api/feedback", ({ body }): FeedbackResponse => {
    const title = str(record(body).title).trim();
    // The title is the one field the server's own route insists on; the demo refuses it here
    // rather than filing something the queue could not name.
    if (title === "") fail(400, "bad_request", "A title is required.");
    filedFeedback += 1;
    return { ok: true, id: `req-demo-${filedFeedback}` };
  });

// ---------------------------------------------------------------------------------------------
// Desktop client update (the shell's own; a browser-only gallery has none)
// ---------------------------------------------------------------------------------------------

router
  .get("/api/desktop/update", (): DesktopUpdateStatusResponse => ({ status: null }))
  .post("/api/desktop/update/check", () => notFound("Desktop updater"))
  .post("/api/desktop/update/download", () => notFound("Desktop updater"))
  .post("/api/desktop/update/install", () => notFound("Desktop updater"))
  .get("/api/desktop/tray", (): DesktopTrayStatusResponse => ({ status: null }))
  .put("/api/desktop/tray", () => empty())
  // The pet window, like the tray: a shell-owned preference with no shell here, so the read is
  // "unknown" (null, which the page and the Appearance switch read as off) and the write lands.
  .get("/api/desktop/pet", (): DesktopPetStatusResponse => ({ status: null }))
  .put("/api/desktop/pet", () => empty())
  // Starting at sign-in, the same shape: Windows' own record is unknown here (null draws no row,
  // which is the honest answer for a browser gallery) and the write is acknowledged.
  .get("/api/desktop/login-item", (): DesktopLoginItemStatusResponse => ({ status: null }))
  .put("/api/desktop/login-item", () => empty())
  // The window's own title bar, the same shape: a browser gallery is not the shell's window, so
  // no caption was handed over (`status: null` draws nothing — the honest answer for macOS and
  // for an older shell, which is the same thing the page reads it as) and the colours the page
  // relays are acknowledged rather than repainting a window that is not there.
  .get("/api/desktop/title-bar", (): DesktopTitleBarStatusResponse => ({ status: null }))
  .put("/api/desktop/title-bar", () => empty())
  .post("/api/desktop/privacy-settings", () => notFound("Desktop mode"));

// ---------------------------------------------------------------------------------------------
// The built-in browser: the desktop shell's, so it answers as a server with no shell does
// ---------------------------------------------------------------------------------------------

function browserUnavailable(): never {
  return fail(503, "browser_unavailable", "The built-in browser needs the desktop app.");
}

router
  .get("/api/builtin-browser/status", (): BuiltinBrowserStatus => ({
    available: false,
    reason: "not_desktop",
    tabs: [],
    activeTabId: null,
  }))
  .post("/api/builtin-browser/tabs", browserUnavailable)
  .post("/api/builtin-browser/tabs/claim", browserUnavailable)
  .post("/api/builtin-browser/tabs/session", browserUnavailable)
  .post("/api/builtin-browser/tabs/on-screen", browserUnavailable)
  .post("/api/builtin-browser/tabs/:tab/activate", browserUnavailable)
  .delete("/api/builtin-browser/tabs/:tab", browserUnavailable)
  .get("/api/builtin-browser/import/sources", (): BuiltinBrowserImportSourcesResponse => ({
    sources: [],
  }))
  .post("/api/builtin-browser/import", () => readOnly("import into the built-in browser"))
  .get("/api/builtin-browser/settings", (): BuiltinBrowserSettings => ({ homepage: null }))
  .put("/api/builtin-browser/settings", () => readOnly("change the built-in browser's settings"))
  .get("/api/builtin-browser/history", (): BuiltinBrowserHistoryResponse => ({ entries: [] }))
  .delete("/api/builtin-browser/history", () => empty())
  .post("/api/builtin-browser/clear-data", browserUnavailable);

// ---------------------------------------------------------------------------------------------
// Company mode: off in the demo, so every organization route answers as the server does then
// ---------------------------------------------------------------------------------------------

function companyOff(): never {
  return fail(404, "company_mode_off", "Company mode is off.");
}

router
  .get("/api/projects/:projectId/organizations", (): OrganizationsResponse => ({
    organizations: [],
  }))
  .post("/api/projects/:projectId/organizations", companyOff)
  .post("/api/projects/:projectId/suggest-id", ({ body }): SemanticIdSuggestResponse => {
    const name = str(record(body).name, "untitled");
    const id = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return id === ""
      ? { id: `untitled-${dayKey(Date.now())}`, source: "placeholder", reason: "no_ascii" }
      : { id, source: "fallback", reason: "no_free_model" };
  })
  .get("/api/projects/:projectId/organizations/:orgId", companyOff)
  .patch("/api/projects/:projectId/organizations/:orgId", companyOff)
  .delete("/api/projects/:projectId/organizations/:orgId", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/chart", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/employees", companyOff)
  .patch("/api/projects/:projectId/organizations/:orgId/employees/:agentId", companyOff)
  .delete("/api/projects/:projectId/organizations/:orgId/employees/:agentId", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/employees/:agentId/desk", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/employees/:agentId/desk", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/handbook", companyOff)
  .put("/api/projects/:projectId/organizations/:orgId/handbook", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/handbook/files", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/handbook/files/*", companyOff)
  .put("/api/projects/:projectId/organizations/:orgId/handbook/files/*", companyOff)
  .delete("/api/projects/:projectId/organizations/:orgId/handbook/files/*", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/calendar", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/calendar", companyOff)
  .put("/api/projects/:projectId/organizations/:orgId/calendar/:agentId/:name", companyOff)
  .delete("/api/projects/:projectId/organizations/:orgId/calendar/:agentId/:name", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/tickets", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/tickets/:ticketId", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/tickets", companyOff)
  .put("/api/projects/:projectId/organizations/:orgId/tickets/:ticketId", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/tickets/:ticketId/:action", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/channels", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/channels", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/channels/:channelId", companyOff)
  .patch("/api/projects/:projectId/organizations/:orgId/channels/:channelId", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/channels/:channelId/members", companyOff)
  .delete(
    "/api/projects/:projectId/organizations/:orgId/channels/:channelId/members/:principal",
    companyOff,
  )
  .get("/api/projects/:projectId/organizations/:orgId/channels/:channelId/messages", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/channels/:channelId/messages", companyOff)
  .post("/api/projects/:projectId/organizations/:orgId/channels/:channelId/read", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/finance", companyOff)
  .get("/api/projects/:projectId/organizations/:orgId/sessions", companyOff);

// ---------------------------------------------------------------------------------------------
// Workflows and the Project's plugin list
// ---------------------------------------------------------------------------------------------

const isAppCenterLayout = (value: unknown): value is AppCenterLayout =>
  typeof value === "object" &&
  value !== null &&
  (value as { v?: unknown }).v === 1 &&
  Array.isArray((value as { items?: unknown }).items);

/**
 * The App Center's tiles: every workflow folder its Agents hold in the demo, in Agent order.
 * The demo's folders are those its plugin installs recorded (the workflows route above answers
 * an empty list too), so the stock fixtures show no tiles. `hidden` lists the ones whose
 * manifest keeps them off — the demo keeps none. The layout is the viewer's own, read from
 * the prefs the server keeps it in (ui_prefs.appCenterLayouts, by Project id).
 */
function appCenterListing(store: DemoStore, projectId: string, hidden: boolean): AppCenterResponse {
  const shortcuts: AppCenterShortcut[] = [];
  if (!hidden) {
    for (const agent of store.f.agents) {
      for (const workflow of store.f.installed[agent.agentId]?.workflows ?? []) {
        shortcuts.push({
          agentId: agent.agentId,
          workflowId: workflow.id,
          title: workflow.id,
          path: `/app/${projectId}/${agent.agentId}/${workflow.id}`,
          build: "ready",
          ...(workflow.plugin !== null ? { plugin: workflow.plugin.name } : {}),
        });
      }
    }
  }
  return {
    shortcuts,
    unavailable: { agents: [] },
    layout: store.f.prefs.appCenterLayouts?.[projectId] ?? null,
  };
}

router
  .get("/api/projects/:projectId/agents/:agentId/workflows", (): { workflows: WorkflowInfo[] } => ({
    workflows: [],
  }))
  .get("/api/projects/:projectId/app-center", ({ store, params }): AppCenterResponse =>
    appCenterListing(store, params.projectId ?? "", false),
  )
  .get("/api/projects/:projectId/app-center/hidden", ({ store, params }): AppCenterResponse =>
    appCenterListing(store, params.projectId ?? "", true),
  )
  .put(
    "/api/projects/:projectId/app-center/layout",
    ({ store, params, body }): AppCenterLayoutResponse => {
      const projectId = params.projectId ?? "";
      const layout = record(body).layout;
      if (layout !== null && !isAppCenterLayout(layout)) {
        fail(400, "bad_request", "layout must be { v: 1, items: [...] }, or null.");
      }
      const layouts = { ...(store.f.prefs.appCenterLayouts ?? {}) };
      if (layout === null) delete layouts[projectId];
      else layouts[projectId] = layout;
      store.f.prefs = { ...store.f.prefs, appCenterLayouts: layouts };
      return { layout: layouts[projectId] ?? null };
    },
  )
  .patch("/api/projects/:projectId/agents/:agentId/workflows/:workflowId/app-center", (ctx) => {
    agentOf(ctx);
    return notFound("Workflow");
  })
  .post("/api/projects/:projectId/agents/:agentId/workflows/:workflowId/reload", () =>
    notFound("Workflow"),
  )
  .get("/api/projects/:projectId/agents/:agentId/workflows/:workflowId/history", () => ({
    versions: [],
  }))
  .post("/api/projects/:projectId/agents/:agentId/workflows/:workflowId/rollback", () =>
    notFound("Workflow"),
  )
  .delete("/api/projects/:projectId/agents/:agentId/workflows/:workflowId", () =>
    notFound("Workflow"),
  )
  .get(
    "/api/projects/:projectId/plugins/installed",
    ({ store }): InstalledPluginsResponse => store.f.installedPlugins,
  )
  .put(
    "/api/projects/:projectId/plugins/installed",
    ({ store, body }): InstalledPluginsResponse => {
      const list = record(body).plugins;
      if (Array.isArray(list)) {
        const wanted = new Set(list.filter((p): p is string => typeof p === "string"));
        for (const plugin of store.f.installedPlugins.plugins)
          plugin.everywhere = wanted.has(plugin.specifier);
      }
      return store.f.installedPlugins;
    },
  )
  .post(
    "/api/projects/:projectId/plugins/installed",
    ({ store, body }): InstalledPluginsResponse => {
      const specifier = str(record(body).specifier);
      if (!store.f.installedPlugins.shipped.includes(specifier))
        fail(404, "plugin_not_shipped", "This build does not ship that plugin.");
      if (!store.f.installedPlugins.plugins.some((p) => p.specifier === specifier)) {
        store.f.installedPlugins.plugins.push({
          specifier,
          active: false,
          builtin: true,
          modules: [],
          replaces: [],
          everywhere: true,
          machines: [],
          here: true,
        });
        store.f.installedPlugins.restartPending = true;
      }
      return store.f.installedPlugins;
    },
  )
  .delete(
    "/api/projects/:projectId/plugins/installed",
    ({ store, query }): InstalledPluginsResponse => {
      const specifier = query.get("specifier");
      store.f.installedPlugins.plugins = store.f.installedPlugins.plugins.filter(
        (p) => p.specifier !== specifier,
      );
      return store.f.installedPlugins;
    },
  );

// ---------------------------------------------------------------------------------------------
// The terminal list (a direct fetch in the app): nothing to attach to without a machine
// ---------------------------------------------------------------------------------------------

router.get("/api/terminals", () => ({ terminals: [] }));

// ---------------------------------------------------------------------------------------------
// Imported themes: the demo has none (a gallery is not an installation), so the appearance page
// shows the directory to drop a file in and nothing else. The stylesheet the app links
// (`/api/themes.css`) is not fetched by the app itself — the real server turns the same files
// into CSS for the browser — so only the list is answered here.
// ---------------------------------------------------------------------------------------------

router.get("/api/themes", (): ImportedThemesResponse => ({
  dir: "/data/themes",
  themes: [],
  rejected: [],
}));

// An import needs a server: the file would have to be validated and written, and a download
// fetched. The gallery has none, the same answer the plugin imports give — and its demo identity
// is not an admin, so the appearance page does not draw the entry at all.
router
  .post("/api/themes/upload", () => readOnly("import a theme from a file"))
  .post("/api/themes/download", () => readOnly("import a theme from an address"));

// The remote catalogue the appearance page offers an admin: one entry, from the real library, so
// the gallery shows what a card is. Nobody here can import one (the demo is not an admin), so the
// import route is the same refusal the two above give.
router.get("/api/themes/registry", (): ThemeRegistryResponse => ({
  base: "https://cdn.jsdelivr.net/gh/lmliheng/adelie-themes@main/",
  name: "Adelie Themes",
  updatedAt: "2026-10-29",
  fetchedAt: 1_761_700_800_000,
  themes: [
    {
      id: "trae-cn",
      name: "Trae CN",
      nameZh: "Trae 国内版",
      author: "lmliheng",
      description: "Trae's near-black greys with its brand green.",
      descriptionZh: "Trae 国内版的近黑灰底与品牌绿。",
      file: "themes/trae-cn.json",
      version: "1.0.0",
      swatch: {
        light: {
          "--ui-canvas": "#f5f9fe",
          "--ui-surface": "#ffffff",
          "--ui-fg": "#1c2026",
          "--ui-accent": "#00a56e",
        },
        dark: {
          "--ui-canvas": "#0a0b0d",
          "--ui-surface": "#0c0c0d",
          "--ui-fg": "#edeff2",
          "--ui-accent": "#32f08c",
        },
      },
      installed: false,
    },
  ],
}));

router.post("/api/themes/registry/import", () => readOnly("import a theme from the theme library"));

// ---------------------------------------------------------------------------------------------
// Devices
// ---------------------------------------------------------------------------------------------

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

/** How the demo's audit times read: the newest a few minutes old, the oldest days. */
const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const demoDeviceEvents: DeviceDetailResponse["events"] = [
  {
    deviceId: "android-R58M12ABC",
    at: minutesAgo(3),
    kind: "action",
    actor: "admin",
    action: "screenshot",
    detail: { op: "screenshot", ok: true },
  },
  {
    deviceId: "android-R58M12ABC",
    at: minutesAgo(12),
    kind: "state",
    actor: "system",
    action: "online",
    detail: { from: "connecting", to: "online" },
  },
  {
    deviceId: "android-R58M12ABC",
    at: minutesAgo(3 * 24 * 60),
    kind: "state",
    actor: "system",
    action: "paired",
    detail: { transport: "usb" },
  },
];

const findDevice = (store: DemoStore, deviceId: string): DeviceView => {
  const device =
    store.f.devices.devices.find((row) => row.id === deviceId) ?? store.f.devices.devices[0];
  if (device === undefined) fail(404, "not_found", `No device ${deviceId}.`);
  return device;
};

const deviceGrants = (device: DeviceView): DeviceGrantsResponse => ({
  grants: device.grants.map((projectId) => ({
    projectId,
    grantedBy: "admin",
    grantedAt: minutesAgo(3 * 24 * 60),
  })),
});

router
  .get("/api/projects/:projectId/devices", ({ store }): DevicesResponse => store.f.devices)
  .post("/api/projects/:projectId/devices/pair", (): DeviceCommandResponse => ({
    ok: true,
    data: {
      pairing: {
        qr: "WIFI:T:ADB;S:adb-0f1e2d3c;P:123456;;",
        serviceName: "adb-0f1e2d3c",
        code: "123456",
        expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      },
    },
  }))
  .get("/api/projects/:projectId/devices/:deviceId", ({ store, params }): DeviceDetailResponse => ({
    device: findDevice(store, params.deviceId!),
    events: demoDeviceEvents,
  }))
  .get("/api/projects/:projectId/devices/:deviceId/events", (): DeviceEventListResponse => ({
    events: demoDeviceEvents,
  }))
  .post(
    "/api/projects/:projectId/devices/:deviceId/commands",
    ({ store, params, body }): DeviceCommandResponse => {
      const device = findDevice(store, params.deviceId!);
      const input = record(body);
      const op = typeof input.op === "string" ? input.op : "";
      const args = record(input.args ?? {});
      switch (op) {
        case "screenshot":
          return { ok: true, data: { mimeType: "image/png", bytes: 70, base64: TINY_PNG_BASE64 } };
        case "files.list":
          return {
            ok: true,
            data: {
              path: str(args.path, "/sdcard"),
              entries: [
                { name: "DCIM", dir: true, sizeBytes: 4096, modifiedAt: minutesAgo(20) },
                {
                  name: "photo.jpg",
                  dir: false,
                  sizeBytes: 2_048_000,
                  modifiedAt: minutesAgo(24 * 60),
                },
              ],
            },
          };
        case "files.pull":
          return {
            ok: true,
            data: {
              path: str(args.path, "/sdcard/photo.jpg"),
              name: "photo.jpg",
              mimeType: "image/jpeg",
              bytes: 3,
              base64: Buffer.from([0xff, 0xd8, 0xff]).toString("base64"),
            },
          };
        case "files.push":
          return { ok: true, data: { path: str(args.path, "/sdcard/x.jpg"), bytes: 3 } };
        case "apps.list":
          return {
            ok: true,
            data: {
              apps: [
                { packageName: "com.android.chrome", thirdParty: true },
                { packageName: "com.tencent.mm", thirdParty: true },
              ],
              all: args.all === true,
            },
          };
        case "apps.install":
          return { ok: true, data: { bytes: 3, output: "Success" } };
        case "apps.uninstall":
          return {
            ok: true,
            data: { packageName: str(args.packageName, "com.example"), output: "Success" },
          };
        case "shell.exec":
          return {
            ok: true,
            data: {
              command: str(args.command, "getprop ro.product.model"),
              code: 0,
              stdout: `${device.name}\n`,
              stderr: "",
            },
          };
        case "input.tap":
        case "input.swipe":
        case "input.text":
        case "input.key":
          return { ok: true, data: {} };
        case "notify.list":
          return {
            ok: true,
            data: { notifications: device.snapshot?.notifications?.data ?? [], count: 1 },
          };
        case "snapshot.refresh":
          return { ok: true, data: { at: new Date().toISOString() } };
        default:
          return { ok: false, error: { code: "unsupported", message: `The demo has no ${op}.` } };
      }
    },
  )
  .put(
    "/api/projects/:projectId/devices/:deviceId/permissions",
    ({ store, params, body }): DevicePermissionResponse => {
      const device = findDevice(store, params.deviceId!);
      const input = record(body);
      const capability = typeof input.capability === "string" ? input.capability : "";
      (device.permissions as Record<string, boolean>)[capability] = input.allowed === true;
      return { device };
    },
  )
  .post(
    "/api/projects/:projectId/devices/:deviceId/grants",
    ({ store, params, body }): DeviceGrantsResponse => {
      const device = findDevice(store, params.deviceId!);
      const target = str(record(body).projectId, "default_project");
      if (!device.grants.includes(target)) device.grants.push(target);
      return deviceGrants(device);
    },
  )
  .delete(
    "/api/projects/:projectId/devices/:deviceId/grants/:targetProjectId",
    ({ store, params }): DeviceGrantsResponse => {
      const device = findDevice(store, params.deviceId!);
      device.grants = device.grants.filter((projectId) => projectId !== params.targetProjectId);
      return deviceGrants(device);
    },
  )
  .delete("/api/projects/:projectId/devices/:deviceId", ({ store, params }): Answer => {
    store.f.devices.devices = store.f.devices.devices.filter((row) => row.id !== params.deviceId);
    return empty();
  });
