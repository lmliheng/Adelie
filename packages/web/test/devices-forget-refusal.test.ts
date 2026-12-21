/**
 * The Devices page's forget confirmation branch (src/features/devices/forget-refusal.ts): the
 * sentence the card draws when the server refused to forget the phone, and whose words it uses.
 *
 * The confirmation closes only once the DELETE lands, so a refusal leaves the card standing with
 * the phone still listed — the reason has to stay in the card (7.19's rule), next to the button
 * that retries it, rather than on the page-level error strip behind the card's scrim (which the
 * next list poll also clears).
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { forgetDeviceRefused } from "../src/features/devices/forget-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("forgetDeviceRefused", () => {
  it("reads a server answer through its code's own localized sentence", () => {
    const refused = new ApiError(500, "internal", "device registry is locked");
    const line = forgetDeviceRefused(refused);
    expect(line).toBe(S.devices.forgetRefused(S.errors.byCode["internal"] as string));
    expect(line).not.toContain("device registry is locked");
    expect(line.startsWith("没能移除这台设备，它仍在列表里：")).toBe(true);
  });

  it("shows a value this codebase raised itself as it wrote it", () => {
    const raised = new Error("这台设备不属于当前 Project");
    expect(forgetDeviceRefused(raised)).toBe(S.devices.forgetRefused("这台设备不属于当前 Project"));
  });

  it("falls back to the generic sentence for a value with nothing to say", () => {
    expect(forgetDeviceRefused(undefined)).toBe(S.devices.forgetRefused(S.common.unknownError));
  });

  it("follows the active language", () => {
    setActiveStrings(EN);
    const refused = new ApiError(500, "internal", "device registry is locked");
    expect(
      forgetDeviceRefused(refused).startsWith(
        "Could not forget this device — it is still listed: ",
      ),
    ).toBe(true);
  });
});
