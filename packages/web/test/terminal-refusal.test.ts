/**
 * Terminal refusals in the reader's language (features/terminal/terminal-refusal.ts).
 *
 * Terminal calls do not go through `apiFetch`: their non-ok answers become HttpStatusError
 * messages of the shape `METHOD /path → status <body>`. The server's message inside that
 * body is English-only, so the helper reads the JSON back out and prefers the localized
 * sentence for a mapped code, falling back to the server's message and then to the detail.
 */
import { afterEach, describe, expect, it } from "vitest";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { terminalRefusalReason } from "../src/features/terminal/terminal-refusal";

const RAW = "RAW ENGLISH SERVER MESSAGE";
const wire = (code: string, message = RAW): string =>
  `POST /api/terminals → 500 ${JSON.stringify({ error: { code, message } })}`;

afterEach(() => setActiveStrings(ZH));

describe("terminalRefusalReason", () => {
  it("localizes a mapped code in both locales instead of showing the server's message", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = terminalRefusalReason(wire("terminal_spawn_failed"));
      expect(text).toBe(S.errors.byCode.terminal_spawn_failed);
      expect(text).not.toContain(RAW);
    }
    setActiveStrings(ZH);
    expect(terminalRefusalReason(wire("terminal_spawn_failed"))).toMatch(/[一-鿿]/);
  });

  it("reads the flat body shape a proxy or older route may answer with", () => {
    setActiveStrings(ZH);
    expect(
      terminalRefusalReason(
        `POST /api/terminals → 429 ${JSON.stringify({ code: "terminal_limit_reached", message: RAW })}`,
      ),
    ).toBe(S.errors.byCode.terminal_limit_reached);
  });

  it("prefers the code's sentence over the server's own words", () => {
    setActiveStrings(ZH);
    // Both are in the body; the code is what the dictionary localizes.
    expect(terminalRefusalReason(wire("cwd_not_a_dir"))).toBe(S.errors.byCode.cwd_not_a_dir);
  });

  it("falls back to the server's message for a code nobody mapped", () => {
    setActiveStrings(ZH);
    expect(terminalRefusalReason(wire("some_code_from_the_future"))).toBe(RAW);
  });

  it("keeps the detail as it came when the body is not a refusal shape", () => {
    setActiveStrings(ZH);
    expect(terminalRefusalReason("Failed to fetch")).toBe("Failed to fetch");
    expect(terminalRefusalReason("GET /api/terminals → 502 <html>bad gateway</html>")).toBe(
      "GET /api/terminals → 502 <html>bad gateway</html>",
    );
    expect(terminalRefusalReason('POST /api/terminals → 500 {"code":"x"}')).toBe(
      'POST /api/terminals → 500 {"code":"x"}',
    );
  });
});
