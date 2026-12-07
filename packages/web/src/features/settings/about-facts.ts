/**
 * The About page's rows, as values rather than as JSX.
 *
 * The page has one job: make two installs at the same version number distinguishable. That
 * lives in how the report's fields are spelled — the describe line kept whole, the commit cut
 * to its short form with the branch and the dirty mark beside it, a release's date where a
 * source build has none — and this package's vitest runs without a DOM, so the spelling is
 * pinned here and the component only draws the result.
 */
import type { VersionResponse } from "@adelie/server/api";

/** The words a rendering supplies; everything else in these rows is the report's own facts. */
export interface AboutWords {
  channelRelease: string;
  channelSource: string;
  /** A source build carrying commits past its tag: what the download page calls 内测版 N. */
  channelBeta: string;
  /** Appended to the commit of a build made over uncommitted changes. */
  dirty: string;
  /** What stands where the report has nothing to say. */
  none: string;
}

export interface AboutFacts {
  /** `v`-prefixed release number, the same line the user menu shows. */
  version: string;
  /** The full describe line: `v0.9.3` for a release, `v0.9.3-33-g0b601aaab` for a source build. */
  build: string;
  channel: string;
  /** The release's build date, or the placeholder for a source build (which has none). */
  builtAt: string;
  /** Short sha, then the branch and the dirty mark when the build recorded them. */
  commit: string;
  /** Node and the platform the process is on. */
  runtime: string;
  /** The version a hot update pushed to this root, or null when nothing was ever pushed. */
  harness: string | null;
}

export function aboutFacts(report: VersionResponse, words: AboutWords): AboutFacts {
  const commit =
    report.commit === null
      ? words.none
      : [
          report.commit.slice(0, 7),
          ...(report.branch === null ? [] : [report.branch]),
          ...(report.dirty === true ? [words.dirty] : []),
        ].join(" · ");
  return {
    version: `v${report.version}`,
    build: report.describe,
    channel:
      report.channel === "release"
        ? words.channelRelease
        : BETA_DESCRIBE.test(report.describe)
          ? words.channelBeta
          : words.channelSource,
    builtAt: report.buildDate ?? words.none,
    commit,
    runtime: `node ${report.runtime.node} · ${report.runtime.platform}-${report.runtime.arch}`,
    harness: report.harness === null ? null : (report.harness.source?.revision ?? words.none),
  };
}

/**
 * `git describe`'s "commits past the tag" form: `v0.9.4-24-g4c71f8bc6`, with git's own
 * `-dirty` suffix when the tree had uncommitted changes. That position is what makes a build
 * between two releases a BETA rather than the release it still calls itself by number — the
 * download page numbers those builds (内测版 3), and this is the line they are matched on.
 * An exact tag (`v0.9.4`) or a bare sha stays a source build: there is no beta to name.
 */
const BETA_DESCRIBE = /^v\d+\.\d+\.\d+-\d+-g[0-9a-f]+(?:-dirty)?$/;
