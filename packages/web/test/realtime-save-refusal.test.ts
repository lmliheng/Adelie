/**
 * Where a refused save or check of the real-time voice settings is drawn
 * (src/features/settings/realtime-save-refusal.ts): under the input the server named, or in the
 * section for the form as a whole.
 *
 * The four fields are one PUT and one POST, so a failure can be about any of them or about the
 * form. Getting the slot right is the whole point — a sentence under the wrong box sends the
 * reader to edit something the server never complained about — and the words are the app's own
 * for the code the server sent (7.19's rule), not the wire message. A failure that never reached
 * the route keeps what it knows.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { realtimeRefusal } from "../src/features/settings/realtime-save-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("realtimeRefusal", () => {
  it("puts each field's own rejection under that field, in the interface language", () => {
    const baseUrl = realtimeRefusal(
      new ApiError(400, "invalid_realtime_base_url", "baseUrl must be an absolute http(s) URL."),
    );
    const model = realtimeRefusal(
      new ApiError(400, "invalid_realtime_model", "model must be a model id."),
    );
    const voice = realtimeRefusal(
      new ApiError(400, "invalid_realtime_voice", "voice must be a voice name."),
    );
    const apiKey = realtimeRefusal(
      new ApiError(400, "invalid_realtime_api_key", "apiKey must be a non-empty string."),
    );

    expect(baseUrl.slot).toBe("baseUrl");
    expect(model.slot).toBe("model");
    expect(voice.slot).toBe("voice");
    expect(apiKey.slot).toBe("apiKey");
    // The code's own sentence, not the English the wire carried.
    expect(model.text).toBe(S.errors.byCode.invalid_realtime_model as string);
    expect(model.text).not.toContain("model must be a model id");
    expect(voice.text).toBe(S.errors.byCode.invalid_realtime_voice as string);
  });

  it("sends a code it has no field for to the section", () => {
    const refusal = realtimeRefusal(
      new ApiError(400, "realtime_not_configured", "No real-time voice model is configured."),
    );
    expect(refusal.slot).toBe("section");
    expect(refusal.text).toBe(S.errors.byCode.realtime_not_configured as string);
  });

  it("keeps what a failure that never reached the route has to say", () => {
    expect(realtimeRefusal(new Error("Failed to fetch"))).toEqual({
      slot: "section",
      text: "Failed to fetch",
    });
  });

  it("falls back to the generic text when the value has nothing to say", () => {
    expect(realtimeRefusal(undefined)).toEqual({ slot: "section", text: S.common.unknownError });
  });

  it("says a form-wide failure in the language the page is reading", () => {
    const refusal = realtimeRefusal(new ApiError(500, "internal", "Internal server error"));
    setActiveStrings(EN);
    expect(realtimeRefusal(new ApiError(500, "internal", "Internal server error")).text).toBe(
      EN.errors.byCode.internal as string,
    );
    // The field's own sentence follows the same dictionary, not just the form-wide one.
    expect(realtimeRefusal(new ApiError(400, "invalid_realtime_voice", "x")).text).toBe(
      EN.errors.byCode.invalid_realtime_voice as string,
    );
    expect(refusal.text).toBe(ZH.errors.byCode.internal as string);
  });
});
