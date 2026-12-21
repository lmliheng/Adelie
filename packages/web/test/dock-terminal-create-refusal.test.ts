/**
 * Creating a shell from the dock's surfaces (features/dock/dock-terminal.ts).
 *
 * The dock that asked is where a failed create's sentence stays: under the empty picker's
 * terminal row, or above the tabs when the dock already holds one (dock-panel draws it) —
 * the click left that surface exactly as it was, so the reason belongs there instead of in
 * a notice that dismisses itself six seconds after a click that seemed to do nothing. Only a
 * caller with NO dock on screen (the toggle with the dock hidden) has no such surface and
 * still gets the toast; the sentence goes away the moment a later attempt lands.
 *
 * What is pinned here is the module store: which attempt writes a sentence for which dock,
 * which attempt does not, and that the toast keeps the case the docks cannot carry.
 */
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { toastStore } from "@adelie/ui";
import { memoryStorage } from "./helpers/storage";
import { apiError, json, stubFetch } from "./helpers/fetch";

let dock: typeof import("../src/features/dock/dock-state");
let terminal: typeof import("../src/features/dock/dock-terminal");

beforeAll(async () => {
  // Not vi.stubGlobal: the package config unstubs globals before every test, and the dock
  // store (imported here, which reads it at import time) has to keep this one for the file.
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: memoryStorage(),
  });
  dock = await import("../src/features/dock/dock-state");
  terminal = await import("../src/features/dock/dock-terminal");
});

let scopeSeq = 0;
/** A fresh conversation scope per test — scopes are the isolation boundary. */
beforeEach(() => {
  scopeSeq += 1;
  dock.setDockScope(`test-create-refusal-${scopeSeq}`);
  // The stack is a module store and outlives a test: an earlier test's toasts are not this
  // one's evidence.
  toastStore.setState({ items: [] });
});

/** What the Chinese UI says for that refusal code (the server's own sentence is English-only). */
const SPAWN_REFUSED =
  "服务器没能启动 shell。若反复出现，请检查服务器上的终端依赖（node-pty 与它的 spawn-helper）是否完整可用。";

/** The server's refusal as a failed spawn arrives: a 500 whose body names the reason. */
function spawnFailure(): Response {
  return apiError(
    500,
    "terminal_spawn_failed",
    "Could not start a shell: posix_spawn failed (mock)",
  );
}

describe("a shell create the server refused", () => {
  it("keeps its sentence under the empty dock's picker and draws no toast", async () => {
    // The picker is what an open, empty dock shows — and what the terminal row is pressed in.
    dock.toggleDock("bottom");
    expect(dock.dockViews().some((view) => view.tabs.length === 0)).toBe(true);
    const fake = stubFetch((request) =>
      request.method === "POST" ? spawnFailure() : json({ terminals: [] }),
    );

    await terminal.createShellInDock("bottom");

    // The sentence the panel draws: ours, with the reader's sentence for the refusal code —
    // the body's English `error.message` never reaches the Chinese UI.
    expect(terminal.readTerminalCreateRefusal()).toBe(`无法打开终端：${SPAWN_REFUSED}`);
    // No tab was created, so the picker is still what the reader faces.
    expect(dock.dockTabs("bottom")).toHaveLength(0);
    // ... and the reason is not ALSO a notice that would dismiss itself.
    expect(toastStore.getState().items).toEqual([]);
    expect(fake.requests.filter((r) => r.method === "POST").map((r) => r.path)).toEqual([
      "/api/terminals",
    ]);
  });

  it("a new attempt replaces the sentence, and a create that lands clears it", async () => {
    dock.toggleDock("bottom");
    stubFetch((request) => (request.method === "POST" ? spawnFailure() : json({ terminals: [] })));
    await terminal.createShellInDock("bottom");
    expect(terminal.readTerminalCreateRefusal()).not.toBeNull();

    // The server recovers: the next create starts a real shell and the old sentence goes.
    stubFetch((request) =>
      request.method === "POST"
        ? json({ id: "term-recovered", name: "shell", cwd: "/root", alive: true })
        : json({ terminals: [] }),
    );
    await terminal.createShellInDock("bottom");

    expect(terminal.readTerminalCreateRefusal()).toBeNull();
    expect(dock.dockTabs("bottom").map(dock.tabKey)).toEqual(["terminal:term-recovered"]);
  });

  it("keeps the sentence in the dock when a tab is already there — the dock is the surface that asked", async () => {
    // A "+" over a running tab: the dock stays exactly as it was (same tab, same terminal),
    // so the sentence stays above its tabs (dock-panel) and draws no toast.
    dock.addTerminalTab("term-live");
    expect(dock.dockViews().every((view) => view.tabs.length > 0)).toBe(true);
    stubFetch((request) =>
      request.method === "POST" ? spawnFailure() : json({ terminals: liveShells() }),
    );

    await terminal.createShellInDock("bottom");

    expect(terminal.readTerminalCreateRefusal()).toBe(`无法打开终端：${SPAWN_REFUSED}`);
    expect(terminal.readTerminalCreateRefusalAt("bottom")).toBe(`无法打开终端：${SPAWN_REFUSED}`);
    expect(terminal.readTerminalCreateRefusalAt("right")).toBeNull();
    expect(toastStore.getState().items).toEqual([]);
  });

  it("keeps a refusal for the dock that asked, not the other open dock's picker", async () => {
    // The bottom dock holds a tab while the right dock shows its empty picker: a "+" pressed
    // in the bottom dock is bottom's to answer, and the picker's own sentence is not touched.
    dock.addTerminalTab("term-live");
    dock.toggleDock("right");
    expect(
      dock.dockViews().some((view) => view.position === "right" && view.tabs.length === 0),
    ).toBe(true);
    stubFetch((request) =>
      request.method === "POST" ? spawnFailure() : json({ terminals: liveShells() }),
    );

    await terminal.createShellInDock("bottom");

    expect(terminal.readTerminalCreateRefusalAt("bottom")).toBe(`无法打开终端：${SPAWN_REFUSED}`);
    expect(terminal.readTerminalCreateRefusalAt("right")).toBeNull();
    expect(toastStore.getState().items).toEqual([]);
  });

  it("still goes to the toast when no dock is on screen — there is no surface to keep it", async () => {
    // The toggle with the dock hidden (or a route without docks): nothing on screen was
    // pressed, so the notice stays the only report, using the same localized sentence.
    expect(dock.dockViews()).toHaveLength(0);
    stubFetch((request) => (request.method === "POST" ? spawnFailure() : json({ terminals: [] })));

    await terminal.createShellInDock("bottom");

    expect(terminal.readTerminalCreateRefusal()).toBeNull();
    const toasts = toastStore.getState().items.map((item) => item.text);
    expect(toasts).toEqual([`无法打开终端：${SPAWN_REFUSED}`]);
  });
});

/** The shell the dock's existing tab belongs to — alive, so the tab survives the refresh. */
function liveShells(): unknown[] {
  return [{ id: "term-live", name: "shell", cwd: "/root", alive: true }];
}

describe("the words of a refused create", () => {
  it("says a mapped refusal code in the reader's language, not the server's message", () => {
    expect(
      terminal.terminalCreateRefused(
        'POST /api/terminals → 500 {"error":{"code":"terminal_spawn_failed","message":"Could not start a shell: posix_spawn failed (mock)"}}',
      ),
    ).toBe(`无法打开终端：${SPAWN_REFUSED}`);
    // The flat shape a reverse proxy or an older route may answer with, with the code mapped too.
    expect(
      terminal.terminalCreateRefused(
        'POST /api/terminals → 429 {"code":"terminal_limit_reached","message":"Too many."}',
      ),
    ).toBe("无法打开终端：同时打开的终端已经到了上限，先关掉一个再开新的。");
  });

  it("falls back to the server's own message when the code has no sentence", () => {
    expect(
      terminal.terminalCreateRefused(
        'POST /api/terminals → 500 {"error":{"code":"some_code_from_the_future","message":"server words"}}',
      ),
    ).toBe("无法打开终端：server words");
    // The flat shape with no code at all.
    expect(terminal.terminalCreateRefused('POST /api/terminals → 400 {"message":"bad cwd"}')).toBe(
      "无法打开终端：bad cwd",
    );
  });

  it("keeps the whole detail when the body is not that shape", () => {
    // A dropped connection: no body at all, and the words are the app's own.
    expect(terminal.terminalCreateRefused("Failed to fetch")).toBe("无法打开终端：Failed to fetch");
    // An HTML error page: `{` is there but what follows is not JSON.
    expect(
      terminal.terminalCreateRefused("GET /api/terminals → 502 <html>bad gateway</html>"),
    ).toBe("无法打开终端：GET /api/terminals → 502 <html>bad gateway</html>");
    // JSON without a message worth showing: the wire line stays, it is all there is.
    expect(terminal.terminalCreateRefused('POST /api/terminals → 500 {"code":"x"}')).toBe(
      '无法打开终端：POST /api/terminals → 500 {"code":"x"}',
    );
  });
});
