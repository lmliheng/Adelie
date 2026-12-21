/**
 * The post-batch list-reload refusal sentence (src/lib/bulk-reload-refusal.ts): the line the
 * Agents and Plugins pages draw above the list when the Agent list could not be re-read after
 * a bulk update's writes settled, and whose words it uses.
 *
 * The writes may all have landed while the list on screen still describes the state from
 * before the press — which is why the sentence stays on the page (7.19's rule) and not in a
 * six-second toast.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { bulkReloadRefused } from "../src/lib/bulk-reload-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("bulkReloadRefused", () => {
  it("reads a server answer through its code's own localized sentence", () => {
    const refused = new ApiError(500, "internal", "raw internal error");
    const line = bulkReloadRefused(refused);
    expect(line).toBe(S.todo.listRefreshFailed(S.errors.byCode["internal"] as string));
    expect(line).not.toContain("raw internal error");
    expect(line.startsWith("批量更新之后，Agent 列表没能刷新，页面上仍是更新前的列表：")).toBe(
      true,
    );
  });

  it("shows a value this codebase raised itself as it wrote it", () => {
    const raised = new Error("网络连接被断开");
    expect(bulkReloadRefused(raised)).toBe(S.todo.listRefreshFailed("网络连接被断开"));
  });

  it("falls back to the generic sentence for a value with nothing to say", () => {
    expect(bulkReloadRefused(undefined)).toBe(S.todo.listRefreshFailed(S.common.unknownError));
  });

  it("follows the active language", () => {
    setActiveStrings(EN);
    const refused = new ApiError(500, "internal", "RAW ENGLISH");
    expect(bulkReloadRefused(refused)).toBe(
      "After the batch update, the Agent list could not be refreshed; the page still shows the list from before: The server hit an internal error. Please try again shortly.",
    );
  });
});
