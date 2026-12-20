/**
 * The built-in browser's refused tab-open sentence
 * (src/features/builtin-browser/open-refusal.ts): the sentence the panel draws when opening a
 * tab failed, and whose words it uses.
 *
 * The strip, the toolbar and the page already there stay exactly as they were on a refusal,
 * which is why the sentence has to stay on the panel — a toast would be gone after six seconds
 * while the button sits there looking as though it had not been pressed.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { openTabRefused } from "../src/features/builtin-browser/open-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("openTabRefused", () => {
  it("reads a server answer through its code's own localized sentence", () => {
    const refused = new ApiError(503, "shell_unreachable", "desktop shell is not connected");
    const line = openTabRefused(refused);
    expect(line).toBe(S.builtinBrowser.openFailed(S.errors.byCode["shell_unreachable"] as string));
    expect(line).not.toContain("not connected");
    expect(line.startsWith("无法打开标签页：")).toBe(true);
  });

  it("shows a value this codebase raised itself as it wrote it", () => {
    const raised = new Error("浏览器正在关闭");
    expect(openTabRefused(raised)).toBe(S.builtinBrowser.openFailed("浏览器正在关闭"));
  });

  it("falls back to the generic sentence for a value with nothing to say", () => {
    expect(openTabRefused(undefined)).toBe(S.builtinBrowser.openFailed(S.common.unknownError));
  });

  it("follows the active language", () => {
    setActiveStrings(EN);
    const refused = new ApiError(503, "shell_unreachable", "RAW ENGLISH");
    expect(
      openTabRefused(refused).startsWith(
        "Could not open a tab: The desktop app could not be reached.",
      ),
    ).toBe(true);
  });
});
