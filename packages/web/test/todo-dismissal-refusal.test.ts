/**
 * Dismissing a to-do trail (`lib/todo-dismissals.ts`): the write is answered where the notice
 * stands rather than by a toast, and a refused attempt leaves the markers untouched for retry.
 *
 * The store is module-level and hydrates once per browser session, so the first case seeds it
 * through the real GET /api/me/prefs route and the second reads the map the first one left.
 */
import { afterEach, describe, expect, it } from "vitest";
import { dismissTodo, hydrateDismissals } from "../src/lib/todo-dismissals";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { apiError, json, stubFetch } from "./helpers/fetch";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("dismissTodo", () => {
  it("returns the localized refusal on a failed write, keeps the markers, and writes the merged map on retry", async () => {
    let fail = true;
    const fake = stubFetch((req) => {
      if (req.method === "GET" && req.path === "/api/me/prefs") {
        return json({
          prefs: { todoDismissed: { p1: { plugins: "old@1" }, p2: { errors: "e0" } } },
        });
      }
      if (req.method === "PUT" && req.path === "/api/me/prefs") {
        return fail
          ? apiError(500, "internal", "RAW ENGLISH SERVER MESSAGE")
          : json({ prefs: req.body });
      }
      return apiError(404, "not_found");
    });

    await hydrateDismissals();
    const refused = await dismissTodo("p1", "errors", "e1");
    expect(refused).toBe(S.common.refused(ZH.errors.byCode.internal ?? ""));
    expect(refused).not.toContain("RAW ENGLISH SERVER MESSAGE");
    expect(fake.requests.filter((r) => r.method === "PUT")).toHaveLength(1);

    // The failed attempt wrote nothing: the retry composes from the markers it read.
    fail = false;
    expect(await dismissTodo("p1", "errors", "e1")).toBeNull();
    const puts = fake.requests.filter((r) => r.method === "PUT");
    expect(puts).toHaveLength(2);
    expect(puts[1]?.body).toEqual({
      todoDismissed: { p1: { plugins: "old@1", errors: "e1" }, p2: { errors: "e0" } },
    });

    // Already stored: a second press is a no-op with no further request.
    expect(await dismissTodo("p1", "errors", "e1")).toBeNull();
    expect(fake.requests.filter((r) => r.method === "PUT")).toHaveLength(2);
  });

  it("speaks the active locale when the write is refused", async () => {
    setActiveStrings(EN);
    stubFetch(() => apiError(503, "internal", "RAW ENGLISH SERVER MESSAGE"));
    const refused = await dismissTodo("p2", "errors", "e-new");
    expect(refused).toBe(EN.common.refused(EN.errors.byCode.internal ?? ""));
    expect(refused).toBe("Refused: The server hit an internal error. Please try again shortly.");
  });
});
