/**
 * The Benchmark package format (src/benchmark-format/), the one PenguinHarness 0.2.22 ships as
 * `@penguinharness/rsi-workbench/format`:
 *
 * - A manifest written by `writeBenchmarkManifest` reads back exactly as written: the older keys
 *   top-level, `id` beside them, `version` and the `[origin]` table where the package says.
 * - A manifest from before those keys reads as it always did — its directory's id, unversioned,
 *   of unknown origin — and keys the format does not know are ignored.
 * - An `id` that contradicts its directory is refused as `benchmark_id_mismatch`; a version that
 *   is neither `x.y.z` nor a date version, or an origin that is not a table of known kinds, is
 *   `benchmark_manifest_invalid`.
 * - A dated version starts at the day's `.1`, takes the next number the same day, and never goes
 *   backwards; the legacy `-` spelling is the same version.
 * - A scoreboard keeps every well-formed record and drops a bad one on its own; an Agent State
 *   version may be a build number or a label.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BenchmarkManifestError,
  compareDateVersions,
  nextDateVersion,
  parseBenchmarkManifest,
  parseScoreboard,
  readBenchmarkManifest,
  serializeBenchmarkManifest,
  writeBenchmarkManifest,
  type BenchmarkManifest,
} from "../src/benchmark-format/index.js";

let tmpRoot: string;

beforeEach(async () => {
  tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "adelie-benchmark-format-"));
});

afterEach(async () => {
  await fs.rm(tmpRoot, { recursive: true, force: true });
});

const manifest: BenchmarkManifest = {
  id: "report-writing",
  title: "Report writing",
  description: "Hard cases for the report writer",
  version: "1.2.3",
  runs: 2,
  status: "published",
  origin: {
    kind: "git",
    url: "https://github.com/Prism-Shadow/penguin-harness-benchmark/tree/main/packages/x",
    ref: "0123456789abcdef0123456789abcdef01234567",
    path: "packages/x",
    imported_at: "2026-12-10T09:00:00Z",
  },
};

describe("benchmark manifest", () => {
  it("writes a manifest that reads back as written, [origin] last", async () => {
    const dir = path.join(tmpRoot, "report-writing");
    await fs.mkdir(dir);
    await writeBenchmarkManifest(dir, manifest);
    expect(await readBenchmarkManifest(dir)).toEqual(manifest);
    const text = await fs.readFile(path.join(dir, "benchmark_config.toml"), "utf8");
    // The keys an older release reads stay top-level; the table comes last.
    expect(text.indexOf("title")).toBeLessThan(text.indexOf("[origin]"));
    expect(text.indexOf('kind = "git"')).toBeGreaterThan(text.indexOf("[origin]"));
  });

  it("round-trips through text without losing package metadata", () => {
    const withMetadata: BenchmarkManifest = {
      ...manifest,
      titleZh: "报告写作",
      lastUpdate: "2026-12-09T08:00:00Z",
      author: { name: "Prism-Shadow", homepage: "https://github.com/Prism-Shadow" },
      references: ["https://arxiv.org/abs/2501.00000"],
    };
    expect(
      parseBenchmarkManifest(serializeBenchmarkManifest(withMetadata), withMetadata.id),
    ).toEqual(withMetadata);
  });

  it("reads a manifest from before id, version and origin as its directory's, unversioned", () => {
    const legacy = parseBenchmarkManifest(
      'title = "Legacy"\nruns = 3\nstatus = "draft"\nfuture_key = "ignored"\n',
      "legacy-bench",
    );
    expect(legacy).toEqual({
      id: "legacy-bench",
      title: "Legacy",
      runs: 3,
      status: "draft",
    });
  });

  it("refuses an id that contradicts the directory", () => {
    expect(() => parseBenchmarkManifest('id = "other"\ntitle = "X"\n', "mine")).toThrowError(
      expect.objectContaining({ code: "benchmark_id_mismatch" }),
    );
  });

  it("refuses a version or an origin out of shape", () => {
    const invalid = (text: string) => () => parseBenchmarkManifest(text, "b");
    expect(invalid('title = "X"\nversion = "1.2"\n')).toThrowError(BenchmarkManifestError);
    expect(invalid('title = "X"\n[origin]\nkind = "sneaky"\n')).toThrowError(
      expect.objectContaining({ code: "benchmark_manifest_invalid" }),
    );
    expect(invalid('title = "X"\n[origin]\nkind = "git"\nref = "main"\n')).toThrowError(
      BenchmarkManifestError,
    );
  });

  it("is not a Benchmark where the directory has no manifest, or is not an id", async () => {
    await fs.mkdir(path.join(tmpRoot, "empty"));
    expect(await readBenchmarkManifest(path.join(tmpRoot, "empty"))).toBeNull();
    await fs.mkdir(path.join(tmpRoot, ".jobs"));
    expect(await readBenchmarkManifest(path.join(tmpRoot, ".jobs"))).toBeNull();
  });
});

describe("dated versions", () => {
  it("starts at .1, counts up the same day, and never goes backwards", () => {
    const day = new Date(2026, 11, 14, 9, 0, 0);
    expect(nextDateVersion(undefined, day)).toBe("2026.12.14.1");
    expect(nextDateVersion("2026.12.14.1", day)).toBe("2026.12.14.2");
    expect(nextDateVersion("2026.12.14.9", day)).toBe("2026.12.14.10");
    const next = new Date(2026, 11, 15, 9, 0, 0);
    expect(nextDateVersion("2026.12.14.9", next)).toBe("2026.12.15.1");
    // A previous version dated ahead (a clock that ran ahead) takes its next number.
    expect(nextDateVersion("2026.12.20.4", day)).toBe("2026.12.20.5");
  });

  it("orders by date then number, and the legacy spelling is the same version", () => {
    expect(compareDateVersions("2026.12.14.9", "2026.12.14.10")).toBeLessThan(0);
    expect(compareDateVersions("2026.12.14.1", "2026.12.15.1")).toBeLessThan(0);
    expect(compareDateVersions("2026-12-14.1", "2026.12.14.1")).toBe(0);
    expect(compareDateVersions("not-a-version", "2026.12.14.1")).toBeLessThan(0);
  });
});

describe("scoreboard", () => {
  const record = {
    time: "2026-12-10T09:30:00Z",
    agent_id: "default_agent",
    version: 3,
    provider: "deepseek",
    model_id: "deepseek-v4-flash",
    thinking_level: "medium",
    score: 65,
    cost: 0.0125,
    duration_ms: 57500,
    cases: [
      {
        case: "CASE-001-summary",
        score: 60,
        cost: 0.013,
        duration_ms: 45000,
        runs: [{ score: 60, cost: 0.013, duration_ms: 45000, session_id: "session-1" }],
      },
    ],
  };

  it("keeps a well-formed record and drops a bad one on its own", () => {
    const text = [
      "evaluations:",
      "  - " + JSON.stringify(record),
      "  - time: 2026-12-10T10:00:00Z",
      "    score: 200", // out of 0..100: this record goes, the other stays
      "",
    ].join("\n");
    const evaluations = parseScoreboard(text);
    expect(evaluations).toHaveLength(1);
    expect(evaluations[0]).toMatchObject({ agentId: "default_agent", score: 65, version: 3 });
  });

  it("accepts a version label as written, and text that is not YAML as no evaluations", () => {
    const labelled = { ...record, version: "0.9.4" };
    expect(parseScoreboard(`evaluations: [${JSON.stringify(labelled)}]`)[0]?.version).toBe("0.9.4");
    expect(parseScoreboard(": not yaml : [")).toEqual([]);
  });
});
