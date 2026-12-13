/**
 * `@adelie/core/benchmark-format`: the on-disk format of a Benchmark, with no host behind it —
 * the manifest `benchmark_config.toml` (types, parse, check, write) and the evaluation records
 * `scoreboard.yaml` (types, parse), plus the dated versions a Benchmark's revisions carry.
 *
 * The format is PenguinHarness 0.2.22's `@penguinharness/rsi-workbench/format`, adopted unchanged
 * so a Benchmark package (manifest, cases, scoreboard) moves between the two products as it is:
 * the server reads and writes it, and the evaluation Skills write the scoreboard by its contract.
 */
export {
  BENCHMARK_MANIFEST,
  BenchmarkManifestError,
  checkBenchmarkManifest,
  parseBenchmarkManifest,
  readBenchmarkManifest,
  serializeBenchmarkManifest,
  writeBenchmarkManifest,
} from "./manifest.js";
export type {
  BenchmarkManifest,
  BenchmarkOrigin,
  BenchmarkOriginKind,
  BenchmarkStatus,
} from "./manifest.js";
export {
  SCOREBOARD_FILE,
  emptyScoreboard,
  parseEvaluation,
  parseScoreboard,
} from "./scoreboard.js";
export type { BenchmarkCaseScore, BenchmarkEvaluation, BenchmarkRunScore } from "./scoreboard.js";
export {
  DATE_VERSION_PATTERN,
  compareDateVersions,
  formatLocalDate,
  nextDateVersion,
  parseDateVersion,
} from "./dates.js";
