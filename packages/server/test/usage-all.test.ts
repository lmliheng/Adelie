/**
 * The cost center read over several Projects at once (`GET /api/usage`).
 *
 * The Projects are the caller's own list — the same one the project switcher offers — never a
 * query parameter, so the read cannot be pointed at another tenant by guessing an id. Inside
 * that set the numbers add up exactly as the single-Project read counts them: one row per
 * Request, cost fixed when the row was written, the success-rate denominator excluding aborted
 * requests. The by-Agent chart is answered by Project instead, because agent ids repeat inside
 * every Project (each one has its own `default_agent`), so summing them would merge unrelated
 * agents; the Agent filter is not honoured across Projects for the same reason.
 *
 * The repo-level cases pin the SQL: a scope of several ids sums exactly those, an empty scope
 * matches nothing (never "every row"), and the per-Project series groups by bucket AND Project.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { wire } from "@adelie/core/kernel";
import { openDatabase } from "../src/db/database.js";
import { ErrorsRepo } from "../src/db/repos/errors.js";
import { UsageRepo } from "../src/db/repos/usage.js";
import { formatLocalDate } from "../src/internal/dates.js";
import type { UsageResponse } from "../src/api/types.js";
import { apiClient, createTestApp, loginAdmin, provisionUser } from "./helpers.js";
import type { TestApp } from "./helpers.js";

describe("usage repo: a scope of several Projects", () => {
  let db: DatabaseSync;
  let repo: UsageRepo;
  let errors: ErrorsRepo;

  const insert = (
    projectId: string,
    opts: { total?: number; status?: string; modelId?: string; cost?: number | null } = {},
  ): void => {
    repo.insert({
      ts: "2026-11-30T10:00:00.000Z",
      date: "2026-11-30",
      projectId,
      agentId: "default_agent",
      sessionId: `s-${projectId}`,
      originSessionId: null,
      provider: "custom",
      modelId: opts.modelId ?? "m1",
      cacheRead: 1,
      cacheWrite: 2,
      output: 3,
      total: opts.total ?? 100,
      status: opts.status ?? "completed",
      cost: opts.cost === undefined ? 0.5 : opts.cost,
    });
  };

  beforeEach(() => {
    db = openDatabase(":memory:");
    repo = wire(UsageRepo, { db: db });
    errors = wire(ErrorsRepo, { db: db });
  });
  afterEach(() => db.close());

  it("sums exactly the Projects named, and nobody else's rows", () => {
    insert("p1", { total: 100 });
    insert("p1", { total: 50, status: "aborted" });
    insert("p2", { total: 25, modelId: "m2" });
    insert("p3", { total: 900, modelId: "m3" });

    const sums = repo.bucketByModel(["p1", "p2"]);
    const byModel = new Map(sums.map((s) => [s.modelId, s]));
    expect(byModel.get("m1")?.total).toBe(150);
    expect(byModel.get("m1")?.requests).toBe(2);
    expect(byModel.get("m2")?.total).toBe(25);
    // p3's row is in neither chart…
    expect(byModel.has("m3")).toBe(false);

    const groups = repo.groupsByModel(["p1", "p2"], "date");
    expect(groups.reduce((n, g) => n + g.requests, 0)).toBe(3);

    // …and its Model does not appear as a filter candidate either.
    expect(
      repo
        .distinctModels(["p1", "p2"])
        .map((m) => m.modelId)
        .sort(),
    ).toEqual(["m1", "m2"]);
  });

  it("an empty scope matches nothing — a caller with no Projects never reads everyone's rows", () => {
    insert("p1");

    expect(repo.bucketByModel([])).toEqual([]);
    expect(repo.groupsByModel([], "date")).toEqual([]);
    expect(repo.seriesByModel([], "day")).toEqual([]);
    expect(repo.distinctModels([])).toEqual([]);
    expect(repo.distinctAgentIds([])).toEqual([]);
    expect(errors.summary([])).toEqual({ total: 0, unexpected: 0 });
    expect(errors.recent([])).toEqual([]);
  });

  it("per-Project series: one set of counts per bucket AND Project, with the aborted-excluded denominator", () => {
    insert("p1");
    insert("p1", { status: "aborted" });
    insert("p2", { status: "failed" });
    insert("p3");

    const rows = repo.projectSeries(["p1", "p2"], "day");
    const byProject = new Map(
      rows.filter((r) => r.key === "2026-11-30").map((r) => [r.projectId, r] as const),
    );
    expect(byProject.get("p1")).toMatchObject({ requests: 2, completed: 1, denominator: 1 });
    expect(byProject.get("p2")).toMatchObject({ requests: 1, completed: 0, denominator: 1 });
    expect(byProject.has("p3")).toBe(false);
  });

  it("errors: the summary and the table read several Projects, and the admin's unattributed rows still join them", () => {
    const record = (projectId: string | null, kind: string, code: string): void => {
      errors.insert({
        ts: "2026-11-30T10:00:00.000Z",
        date: "2026-11-30",
        projectId,
        agentId: null,
        sessionId: null,
        source: "http",
        kind,
        code,
        status: 500,
        message: `${projectId ?? "global"} ${code}`,
      });
    };
    record("p1", "unexpected", "boom");
    record("p2", "expected", "invalid");
    record("p3", "unexpected", "other");
    record(null, "unexpected", "login_failed");

    expect(errors.summary(["p1", "p2"])).toEqual({ total: 2, unexpected: 1 });
    expect(errors.summary(["p1", "p2"], { includeGlobal: true })).toEqual({
      total: 3,
      unexpected: 2,
    });
    expect(errors.recent(["p1", "p2"])).toHaveLength(2);
  });
});

describe("GET /api/usage (every Project the caller can see, added together)", () => {
  let t: TestApp;

  /** A row as the recorder writes it, in the shape the dashboard's summary counts. */
  const insertUsage = (projectId: string, date: string, cost: number | null): void => {
    t.deps.db
      .prepare(
        "INSERT INTO usage_records (ts, date, project_id, agent_id, session_id, origin_session_id, provider, model_id, cache_read, cache_write, output, total, status, cost, cost_settled)" +
          " VALUES (?, ?, ?, ?, ?, NULL, 'custom', 'm1', 10, 1, 5, 16, 'completed', ?, 1)",
      )
      .run(`${date}T04:00:00.000Z`, date, projectId, "default_agent", `s-${projectId}`, cost);
  };

  beforeEach(async () => {
    t = await createTestApp();
  });
  afterEach(() => t.cleanup());

  it("adds up the caller's own Projects only, and answers the by-Agent chart by Project", async () => {
    const admin = await loginAdmin(t.app);
    const me = apiClient(t.app, admin.cookie);
    // The admin's list is its own Projects: the default one, and one it creates here.
    expect((await me.post("/api/projects", { projectId: "side", name: "Side" })).status).toBe(201);
    // Another account's Project has usage of its own — not the admin's to read.
    const kate = await provisionUser(t.app, "kate");

    const today = formatLocalDate(new Date());
    insertUsage("default_project", today, 0.25);
    insertUsage("side", today, 0.5);
    insertUsage("kate-default_project", today, 100);

    const body = (await (await me.get("/api/usage?groupBy=date&granularity=day")).json()) as
      UsageResponse | { error: string };
    expect(body).toHaveProperty("summary");
    const res = body as UsageResponse;
    expect(res.summary.total.requests).toBe(2);
    expect(res.summary.total.cost).toBeCloseTo(0.75, 12);
    // One line per Project, newest money not in play — both are today's.
    expect(res.byProjectSeries?.map((s) => s.projectId).sort()).toEqual([
      "default_project",
      "side",
    ]);
    // The by-Agent dimension is empty across Projects (ids repeat between them).
    expect(res.agentIds).toEqual([]);
    expect(res.byAgentSeries).toEqual([]);
    // A Model filter still crosses Projects: the same model in both is one candidate.
    expect(res.models.map((m) => m.modelId)).toEqual(["m1"]);

    // An account with one Project sees only that one, and it is its own.
    const kateBody = (await (
      await apiClient(t.app, kate.cookie).get("/api/usage?groupBy=date")
    ).json()) as UsageResponse;
    expect(kateBody.summary.total.requests).toBe(1);
    expect(kateBody.byProjectSeries?.map((s) => s.projectId)).toEqual(["kate-default_project"]);
  });

  it("takes no Project from the request, and refuses an anonymous read", async () => {
    const admin = await loginAdmin(t.app);
    const me = apiClient(t.app, admin.cookie);
    await provisionUser(t.app, "kate");
    const today = formatLocalDate(new Date());
    insertUsage("default_project", today, null);
    insertUsage("kate-default_project", today, null);
    // A projectId in the query is ignored: naming another account's Project adds nothing to the
    // caller's own set, and naming one's own changes nothing within it.
    const res = (await (
      await me.get("/api/usage?groupBy=date&projectId=kate-default_project")
    ).json()) as UsageResponse;
    expect(res.byProjectSeries?.map((s) => s.projectId)).toEqual(["default_project"]);
    // Without a session the read is refused like any other account-scoped route.
    const anonymous = apiClient(t.app, "");
    expect((await anonymous.get("/api/usage?groupBy=date")).status).toBe(401);
  });
});
