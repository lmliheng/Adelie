/**
 * The App Center's arrangement (features/apps/apps-arrangement.ts): the viewer's stored
 * layout applied to the tiles there are. A layout names apps by `<agentId>/<workflowId>` and
 * may group them in folders; what has gone is dropped, a folder of one is that one app, and
 * a tile the layout does not name (added since) follows the arranged ones.
 */
import { describe, expect, it } from "vitest";
import type { AppCenterResponse, AppCenterShortcut } from "@adelie/server/api";
import {
  appKey,
  arrangementOf,
  layoutOf,
  shortcutsByKey,
} from "../src/features/apps/apps-arrangement";

const tile = (agentId: string, workflowId: string): AppCenterShortcut => ({
  agentId,
  workflowId,
  title: workflowId,
  path: `/app/p/${agentId}/${workflowId}`,
  build: "ready",
});

const listing = (
  shortcuts: AppCenterShortcut[],
  layout: AppCenterResponse["layout"] = null,
): AppCenterResponse => ({ shortcuts, unavailable: { agents: [] }, layout });

describe("arrangementOf", () => {
  it("keeps the server's order when the viewer has no layout", () => {
    const views = arrangementOf(listing([tile("a", "board"), tile("a", "demo")]));
    expect(views).toEqual([
      { type: "app", app: "a/board" },
      { type: "app", app: "a/demo" },
    ]);
  });

  it("applies the layout's order, folders and names, dropping what is gone", () => {
    const views = arrangementOf(
      listing([tile("a", "board"), tile("a", "demo"), tile("b", "stats")], {
        v: 1,
        items: [
          { type: "folder", id: "f1", name: "Work", apps: ["b/stats", "gone/one", "a/demo"] },
          { type: "app", app: "a/board" },
          { type: "app", app: "gone/two" },
        ],
      }),
    );
    expect(views).toEqual([
      { type: "folder", id: "f1", name: "Work", apps: ["b/stats", "a/demo"] },
      { type: "app", app: "a/board" },
    ]);
  });

  it("puts a tile the layout does not name after the arranged ones, and a folder of one is that app", () => {
    const views = arrangementOf(
      listing([tile("a", "old"), tile("a", "new"), tile("b", "one")], {
        v: 1,
        items: [
          { type: "folder", id: "f1", name: "Kept", apps: ["b/one", "gone/x"] },
          { type: "app", app: "a/old" },
        ],
      }),
    );
    expect(views).toEqual([
      { type: "app", app: "b/one" },
      { type: "app", app: "a/old" },
      { type: "app", app: "a/new" },
    ]);
  });

  it("never draws an app twice, whatever the stored layout says", () => {
    const views = arrangementOf(
      listing([tile("a", "x"), tile("a", "y")], {
        v: 1,
        items: [
          { type: "app", app: "a/x" },
          { type: "folder", id: "f1", name: "Again", apps: ["a/x", "a/y"] },
        ],
      }),
    );
    expect(views).toEqual([
      { type: "app", app: "a/x" },
      { type: "app", app: "a/y" },
    ]);
  });
});

describe("layoutOf", () => {
  it("round-trips the arrangement, folders keeping their names", () => {
    const views = arrangementOf(
      listing([tile("a", "x"), tile("a", "y")], {
        v: 1,
        items: [{ type: "folder", id: "f1", name: "Group", apps: ["a/x", "a/y"] }],
      }),
    );
    expect(layoutOf(views)).toEqual({
      v: 1,
      items: [{ type: "folder", id: "f1", name: "Group", apps: ["a/x", "a/y"] }],
    });
  });
});

describe("shortcutsByKey", () => {
  it("keys each tile by the app key a layout names", () => {
    const map = shortcutsByKey(listing([tile("a", "x")]));
    expect(map.get(appKey(tile("a", "x")))?.workflowId).toBe("x");
  });
});
