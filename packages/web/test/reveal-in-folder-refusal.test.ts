/**
 * The Files panel's "Show in folder" branch (src/features/chat/reveal-in-folder-refusal.ts):
 * the sentence the panel draws when the machine's file manager could not be opened, and whose
 * words it uses.
 *
 * The action runs in the desktop shell's own window only, and nothing on screen changes on a
 * refusal: the preview and the header's button stay where they were, which is why the sentence
 * has to stay on the panel — a toast would be gone after six seconds while the button sits there
 * looking as though it had not been pressed.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { revealInFolderRefused } from "../src/features/chat/reveal-in-folder-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("revealInFolderRefused", () => {
  it("reads a server answer through its code's own localized sentence", () => {
    const refused = new ApiError(502, "reveal_failed", "spawn xdg-open ENOENT");
    const line = revealInFolderRefused(refused);
    expect(line).toBe(S.files.revealRefused(S.errors.byCode["reveal_failed"] as string));
    expect(line).not.toContain("ENOENT");
    expect(line.startsWith("没能用系统的文件管理器显示它所在的文件夹：")).toBe(true);
  });

  it("shows a value this codebase raised itself as it wrote it", () => {
    const raised = new Error("没有可用的文件管理器");
    expect(revealInFolderRefused(raised)).toBe(S.files.revealRefused("没有可用的文件管理器"));
  });

  it("falls back to the generic sentence for a value with nothing to say", () => {
    expect(revealInFolderRefused(undefined)).toBe(S.files.revealRefused(S.common.unknownError));
  });

  it("follows the active language", () => {
    setActiveStrings(EN);
    const refused = new ApiError(502, "reveal_failed", "RAW ENGLISH");
    expect(
      revealInFolderRefused(refused).startsWith(
        "Could not show its folder in the system file manager: ",
      ),
    ).toBe(true);
  });
});
