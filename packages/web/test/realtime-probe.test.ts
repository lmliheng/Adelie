/**
 * What a connectivity check that answered `ok: false` says (`realtimeProbeFailureText`): a
 * failure this product named carries a code and is answered from the dictionary in the reader's
 * language; the provider's own refusal (`realtime_upstream`) has no entry and keeps its own
 * sentence; a response without a code (an older server) falls back to the message.
 */
import { afterEach, describe, expect, it } from "vitest";
import { setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { realtimeProbeFailureText } from "../src/features/settings/realtime-probe";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("realtimeProbeFailureText", () => {
  it("says a named failure in the interface language instead of the English sentence", () => {
    setActiveStrings(ZH);
    expect(
      realtimeProbeFailureText({
        code: "realtime_credential_refused",
        message: "The speech service refused the credential (HTTP 401).",
      }),
    ).toBe(ZH.errors.byCode.realtime_credential_refused as string);

    setActiveStrings(EN);
    expect(
      realtimeProbeFailureText({
        code: "realtime_unreachable",
        message: "Could not reach the speech service.",
      }),
    ).toBe(EN.errors.byCode.realtime_unreachable as string);
  });

  it("keeps the provider's own refusal as it came", () => {
    setActiveStrings(ZH);
    const message = "The voice is not available.";
    expect(realtimeProbeFailureText({ code: "realtime_upstream", message })).toBe(message);
    // No code at all (a server before the field existed) behaves the same.
    expect(realtimeProbeFailureText({ message })).toBe(message);
  });

  it("keeps the message for a code the dictionary does not know", () => {
    setActiveStrings(ZH);
    expect(
      realtimeProbeFailureText({ code: "some_code_from_the_future", message: "raw message" }),
    ).toBe("raw message");
  });
});
