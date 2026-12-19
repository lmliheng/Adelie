/**
 * The reconnect hint's cause (`S.chat.reconnect`): `request_end.error_code` carries the
 * classified failure, and a provider 429 now arrives as `rate_limited` (5.42) instead of
 * `network`. The hint already named timeout / malformed / network — without a branch for
 * `rate_limited` both languages fell through to the generic "request failed".
 */
import { afterEach, describe, expect, it } from "vitest";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";

afterEach(() => setActiveStrings(ZH));

describe("S.chat.reconnect", () => {
  it("names a rate-limited request in both languages", () => {
    setActiveStrings(ZH);
    const zh = S.chat.reconnect("retryable", "waiting", 1, 5, undefined, "rate_limited");
    expect(zh).toContain("模型服务限流或配额用尽");
    expect(zh).not.toContain("请求失败");

    setActiveStrings(EN);
    const en = S.chat.reconnect("retryable", "waiting", 1, 5, undefined, "rate_limited");
    expect(en).toContain("rate-limited");
    expect(en).not.toContain("The request failed");
  });

  it("keeps the existing causes distinct", () => {
    setActiveStrings(ZH);
    const causes = ["timeout", "malformed", "network"].map((code) =>
      S.chat.reconnect("retryable", "waiting", 1, 5, undefined, code),
    );
    expect(new Set(causes).size).toBe(causes.length);
    expect(causes.every((line) => line !== S.chat.reconnect("retryable", "waiting", 1, 5))).toBe(
      true,
    );
  });
});
