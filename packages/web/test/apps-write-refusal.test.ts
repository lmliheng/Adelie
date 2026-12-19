/**
 * The App Center's refused writes (`features/apps/apps-write-refusal.ts`): arranging the grid,
 * hiding a tile and showing a hidden one again.
 *
 * Each write keeps showing the stored state, so a refusal has to name both the ask that failed
 * and the tile it was about, and say why in the reader's language — the server's code through
 * `refusalText`, never its English-only message.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { appsWriteRefused } from "../src/features/apps/apps-write-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("appsWriteRefused", () => {
  it("says the arrangement was not saved in the app's words, keeping the server's message out", () => {
    const line = appsWriteRefused(
      { kind: "arrange" },
      new ApiError(500, "internal", "RAW ENGLISH SERVER MESSAGE"),
    );
    expect(line).toBe(S.apps.arrangeRefused(ZH.errors.byCode["internal"] as string));
    expect(line).not.toContain("RAW ENGLISH SERVER MESSAGE");
  });

  it("names the tile when hiding was refused, and says it is still listed", () => {
    const line = appsWriteRefused(
      { kind: "hide", title: "看板" },
      new ApiError(500, "internal", "RAW ENGLISH SERVER MESSAGE"),
    );
    expect(line).toBe(S.apps.hideRefused("看板", ZH.errors.byCode["internal"] as string));
    expect(line).toContain("看板");
    expect(line).not.toContain("RAW ENGLISH SERVER MESSAGE");
  });

  it("names the tile when showing again was refused, and says it is still hidden", () => {
    const line = appsWriteRefused(
      { kind: "restore", title: "看板" },
      new ApiError(500, "internal", "RAW ENGLISH SERVER MESSAGE"),
    );
    expect(line).toBe(S.apps.restoreRefused("看板", ZH.errors.byCode["internal"] as string));
    expect(line).toContain("看板");
    expect(line).not.toBe(
      appsWriteRefused({ kind: "hide", title: "看板" }, new ApiError(500, "internal", "x")),
    );
  });

  it("keeps a sentence the interface raised itself", () => {
    expect(appsWriteRefused({ kind: "arrange" }, new Error("位置没有找到"))).toBe(
      S.apps.arrangeRefused("位置没有找到"),
    );
  });

  it("falls back to the generic text when the value has nothing to say", () => {
    expect(appsWriteRefused({ kind: "arrange" }, undefined)).toBe(
      S.apps.arrangeRefused(S.common.unknownError),
    );
  });

  it("speaks the interface's own language in English too", () => {
    setActiveStrings(EN);
    const line = appsWriteRefused(
      { kind: "hide", title: "Board" },
      new ApiError(500, "internal", "RAW ENGLISH SERVER MESSAGE"),
    );
    expect(line).toBe(EN.apps.hideRefused("Board", EN.errors.byCode["internal"] as string));
    expect(line).toBe(
      "Could not hide “Board” from the App Center; it is still listed: The server hit an internal error. Please try again shortly.",
    );
  });
});
