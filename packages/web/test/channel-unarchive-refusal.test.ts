/**
 * The un-archive refusal sentence (src/features/company/channel-archive-refusal.ts): the line
 * a channel's header keeps under it when un-archiving the channel was refused, and whose words
 * it uses.
 *
 * The menu row closed on the click while the archived channel stayed on screen — which is why
 * the sentence stays under the header (7.19's rule) and not in a six-second toast.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { unarchiveRefused } from "../src/features/company/channel-archive-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("unarchiveRefused", () => {
  it("reads a server answer through its code's own localized sentence", () => {
    const refused = new ApiError(500, "internal", "raw internal error");
    const line = unarchiveRefused(refused);
    expect(line).toBe(S.company.channels.unarchiveRefused(S.errors.byCode["internal"] as string));
    expect(line).not.toContain("raw internal error");
    expect(line.startsWith("这个频道没能取消归档：")).toBe(true);
  });

  it("shows a value this codebase raised itself as it wrote it", () => {
    const raised = new Error("网络连接被断开");
    expect(unarchiveRefused(raised)).toBe(S.company.channels.unarchiveRefused("网络连接被断开"));
  });

  it("falls back to the generic sentence for a value with nothing to say", () => {
    expect(unarchiveRefused(undefined)).toBe(
      S.company.channels.unarchiveRefused(S.common.unknownError),
    );
  });

  it("follows the active language", () => {
    setActiveStrings(EN);
    const refused = new ApiError(500, "internal", "RAW ENGLISH");
    expect(unarchiveRefused(refused)).toBe(
      "The channel could not be unarchived: The server hit an internal error. Please try again shortly.",
    );
  });
});
