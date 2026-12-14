/**
 * The "recently used" list behind the App Center's recent row (features/apps/apps-recent.ts):
 * the tiles this viewer opened last, keyed per Project in localStorage. The list logic is a
 * pure function so the order rule can be tested without a browser.
 */
import { describe, expect, it } from "vitest";
import { pushRecent, recentKey } from "../src/features/apps/apps-recent";

describe("recentKey", () => {
  it("is one list per Project, so switching Projects does not mix their tiles", () => {
    expect(recentKey("alpha")).not.toBe(recentKey("beta"));
    expect(recentKey("alpha")).toContain("alpha");
  });
});

describe("pushRecent", () => {
  it("puts the key first and moves a re-opened tile up instead of adding it twice", () => {
    expect(pushRecent([], "a/x")).toEqual(["a/x"]);
    expect(pushRecent(["a/x", "a/y"], "a/y")).toEqual(["a/y", "a/x"]);
    expect(pushRecent(["a/x", "a/y", "a/z"], "a/x")).toEqual(["a/x", "a/y", "a/z"]);
  });

  it("keeps at most the limit, dropping the oldest", () => {
    expect(pushRecent(["b", "c", "d"], "a", 3)).toEqual(["a", "b", "c"]);
    expect(pushRecent(["x"], "y", 1)).toEqual(["y"]);
  });
});
