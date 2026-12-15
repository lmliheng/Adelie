/**
 * The storage ledger's per-entry reasons (`storageItemReason`): the server's `reason` on a failed
 * apply row or a skipped restore item is either one of its own identifiers or the operating
 * system's error text. Identifiers read in the reader's language (the trash's two lines, or the
 * coded sentence `path_not_allowed` already has); OS text stays verbatim, since it is what tells
 * two failures on the same path apart.
 */
import { afterEach, describe, expect, it } from "vitest";
import { setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { storageItemReason } from "../src/features/settings/storage-item-reason";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("storageItemReason", () => {
  it("says the two restore skips in the interface language", () => {
    expect(storageItemReason("not_in_trash")).toBe(ZH.settings.storageSkipReasons.not_in_trash);
    expect(storageItemReason("target_exists")).toBe(ZH.settings.storageSkipReasons.target_exists);
    setActiveStrings(EN);
    expect(storageItemReason("not_in_trash")).toBe(EN.settings.storageSkipReasons.not_in_trash);
    expect(storageItemReason("target_exists")).toBe(EN.settings.storageSkipReasons.target_exists);
    expect(ZH.settings.storageSkipReasons.not_in_trash).toMatch(/[一-鿿]/);
  });

  it("reuses the coded sentence for path_not_allowed from an apply failure", () => {
    expect(storageItemReason("path_not_allowed")).toBe(ZH.errors.byCode.path_not_allowed);
    expect(storageItemReason("path_not_allowed")).not.toBe("path_not_allowed");
    setActiveStrings(EN);
    expect(storageItemReason("path_not_allowed")).toBe(EN.errors.byCode.path_not_allowed);
  });

  it("keeps an OS error text exactly as it came", () => {
    const said = "ENOENT: no such file or directory, rename '/a' -> '/b'";
    expect(storageItemReason(said)).toBe(said);
    setActiveStrings(EN);
    expect(storageItemReason(said)).toBe(said);
  });

  it("keeps an identifier with no sentence of its own", () => {
    expect(storageItemReason("some_future_reason")).toBe("some_future_reason");
  });
});
