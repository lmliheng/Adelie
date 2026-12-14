/**
 * What a connectivity check that answered `ok: false` says (`speechProbeFailureText`): a failure
 * this product named carries a code and is answered from the dictionary in the reader's
 * language; the provider's own refusal (`asr_upstream`) has no entry and keeps its own sentence;
 * a response without a code (an older server) falls back to the message.
 */
import { afterEach, describe, expect, it } from "vitest";
import { setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { speechProbeFailureText } from "../src/features/settings/asr-probe";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("speechProbeFailureText", () => {
  it("says a named failure in the interface language instead of the English sentence", () => {
    setActiveStrings(ZH);
    expect(
      speechProbeFailureText({
        code: "asr_credential_refused",
        message: "The speech service refused the credential (HTTP 401).",
      }),
    ).toBe(ZH.errors.byCode.asr_credential_refused as string);

    setActiveStrings(EN);
    expect(
      speechProbeFailureText({
        code: "asr_unreachable",
        message: "Could not reach the speech service.",
      }),
    ).toBe(EN.errors.byCode.asr_unreachable as string);
  });

  it("keeps the provider's own refusal as it came", () => {
    setActiveStrings(ZH);
    const message = "Access denied, please make sure your account is in good standing.";
    expect(speechProbeFailureText({ code: "asr_upstream", message })).toBe(message);
    // No code at all (a server before the field existed) behaves the same.
    expect(speechProbeFailureText({ message })).toBe(message);
  });

  it("keeps the message for a code the dictionary does not know", () => {
    setActiveStrings(ZH);
    expect(
      speechProbeFailureText({ code: "some_code_from_the_future", message: "raw message" }),
    ).toBe("raw message");
  });
});
