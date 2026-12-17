/**
 * What a translation connectivity check that answered `ok: false` says
 * (`translationProbeFailureText`): a failure this product named carries a code and is answered
 * from the dictionary in the reader's language; the provider's own refusal
 * (`translation_upstream`) has no entry and keeps its own sentence; a response without a code
 * (an older server) falls back to the message.
 */
import { afterEach, describe, expect, it } from "vitest";
import { setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { translationProbeFailureText } from "../src/features/settings/translation-probe";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("translationProbeFailureText", () => {
  it("says a named failure in the interface language instead of the English sentence", () => {
    setActiveStrings(ZH);
    expect(
      translationProbeFailureText({
        code: "translation_credential_refused",
        message: "The translation service refused the credential (HTTP 401).",
      }),
    ).toBe(ZH.errors.byCode.translation_credential_refused as string);

    setActiveStrings(EN);
    expect(
      translationProbeFailureText({
        code: "translation_unreachable",
        message: "Could not reach the translation service.",
      }),
    ).toBe(EN.errors.byCode.translation_unreachable as string);
  });

  it("keeps the provider's own refusal as it came", () => {
    setActiveStrings(ZH);
    const message = "Model Not Exist";
    expect(translationProbeFailureText({ code: "translation_upstream", message })).toBe(message);
    expect(translationProbeFailureText({ message })).toBe(message);
  });

  it("keeps the message for a code the dictionary does not know", () => {
    setActiveStrings(ZH);
    expect(
      translationProbeFailureText({ code: "some_code_from_the_future", message: "raw message" }),
    ).toBe("raw message");
  });
});
