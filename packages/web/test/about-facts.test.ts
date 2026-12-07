/**
 * about-facts.ts: the About page's spelling of a build's identity.
 *
 * The page exists because the version number alone cannot tell two builds apart — a release
 * and every source build made between two releases all read `0.9.3`. What has to survive is
 * therefore the describe line, the short commit with its branch and dirty mark, and the
 * difference between a release (a build date) and a source build (none) — pinned here, since
 * this package's vitest has no DOM to render the page in.
 */
import { describe, expect, it } from "vitest";
import type { VersionResponse } from "@adelie/server/api";
import { aboutFacts } from "../src/features/settings/about-facts";

const words = {
  channelRelease: "发布版",
  channelSource: "源码构建",
  channelBeta: "内测版",
  dirty: "有未提交改动",
  none: "—",
};

/** What the release workflow stamps: a version, a date and a commit, no branch position. */
const release: VersionResponse = {
  version: "0.9.3",
  describe: "v0.9.3",
  channel: "release",
  buildDate: "2026-12-03",
  commit: "4ae77db37c1d2e9a0f4b5c6d7e8f9012345678ab",
  branch: null,
  dirty: null,
  runtime: { node: "24.18.0", platform: "linux", arch: "x64" },
  harness: null,
};

/** A build made from a checkout: no date, a git position instead, a dirty tree, a push on top. */
const source: VersionResponse = {
  ...release,
  describe: "v0.9.3-33-g0b601aaab",
  channel: "source",
  buildDate: null,
  commit: "0b601aaab1234567890abcdef1234567890abcdef",
  branch: "main",
  dirty: true,
  harness: {
    source: { repo: "https://github.com/lmliheng/Adelie.git", revision: "v0.9.3-40-gdeadbee12" },
    pushedAt: "2026-12-06T01:00:00Z",
    bundles: { platform: "store/platform/abc.mjs", cli: "store/cli/def.mjs", web: null },
  },
};

describe("aboutFacts", () => {
  it("keeps the whole describe line — the one field that separates two builds at one version", () => {
    const facts = aboutFacts(source, words);
    expect(facts.version).toBe("v0.9.3");
    expect(facts.build).toBe("v0.9.3-33-g0b601aaab");
    // The release beside it carries the same version number and a different build line.
    expect(aboutFacts(release, words).version).toBe(facts.version);
    expect(aboutFacts(release, words).build).not.toBe(facts.build);
  });

  it("names the channel in the reader's words", () => {
    expect(aboutFacts(release, words).channel).toBe("发布版");
    // Commits past the tag are the beta builds the download page numbers: version alone
    // cannot say it, and a person reading the About page needs it to say the other one.
    expect(aboutFacts(source, words).channel).toBe("内测版");
    // An unstamped build at the tag itself (or a bare sha) is a plain source build.
    const atTag = { ...source, describe: "v0.9.3" };
    expect(aboutFacts(atTag, words).channel).toBe("源码构建");
    expect(aboutFacts({ ...source, describe: "0b601aaab" }, words).channel).toBe("源码构建");
  });

  it("shows the release's date and the placeholder where a source build has none", () => {
    expect(aboutFacts(release, words).builtAt).toBe("2026-12-03");
    expect(aboutFacts(source, words).builtAt).toBe("—");
  });

  it("cuts the commit to its short form and carries the branch and dirty mark", () => {
    expect(aboutFacts(release, words).commit).toBe("4ae77db");
    expect(aboutFacts(source, words).commit).toBe("0b601aa · main · 有未提交改动");
  });

  it("reports the pushed build only when the root has one", () => {
    expect(aboutFacts(release, words).harness).toBe(null);
    expect(aboutFacts(source, words).harness).toBe("v0.9.3-40-gdeadbee12");
  });

  it("falls back to the placeholder when a push recorded no provenance", () => {
    const pushed = { ...source, harness: { ...source.harness!, source: null } };
    expect(aboutFacts(pushed, words).harness).toBe("—");
  });
});
