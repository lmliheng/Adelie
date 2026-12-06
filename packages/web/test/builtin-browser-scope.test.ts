/**
 * The conversation the built-in browser acts in (features/builtin-browser/scope.ts): a real
 * Session id while a conversation is on screen, the default scope `""` for a draft, a parked
 * draft row, or a page with no docks. This is what keeps one conversation's browser out of
 * another's: the panel, the pages and every action read it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { memoryStorage } from "./helpers/storage";

let dock: typeof import("../src/features/dock/dock-state");
let browser: typeof import("../src/features/builtin-browser/scope");
let machines: typeof import("../src/lib/session-machines");

beforeAll(async () => {
  // The dock store reads localStorage at import time; install the storage first.
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: memoryStorage(),
  });
  dock = await import("../src/features/dock/dock-state");
  browser = await import("../src/features/builtin-browser/scope");
  machines = await import("../src/lib/session-machines");
});

describe("the browser's scope", () => {
  it("is the conversation on screen when one is", () => {
    const session = "session-2026-01-01-00-00-00-abcdef01";
    dock.setDockScope(session);
    expect(browser.browserScope()).toBe(session);
    expect(browser.browserScope()).toBe(dock.currentDockScope());
  });

  it("is a draft's own route id while drafting, and the default scope with no conversation", () => {
    // A draft keeps pages of its own so the first send can hand them to the Session it creates
    // (draft-view.tsx), instead of leaving them where the next draft would find them.
    dock.setDockScope("new");
    expect(browser.browserScope()).toBe("new");
    expect(browser.draftBrowserScope("new")).toBe("new");
    dock.setDockScope("draft-3");
    expect(browser.browserScope()).toBe("draft-3");
    expect(browser.draftBrowserScope("draft-3")).toBe("draft-3");
    // No conversation on screen at all (login, settings, the standalone terminal): the default
    // scope, which is also where a page used before conversations existed lives.
    dock.setDockScope(null);
    expect(browser.browserScope()).toBe("");
    expect(browser.draftBrowserScope("")).toBe("");
    // A real Session is not a draft, so nothing is handed over from it.
    expect(browser.draftBrowserScope("session-2026-01-01-00-00-00-abcdef01")).toBe("");
  });

  it("qualifies a conversation that lives on a machine, as the server does", () => {
    const session = "session-2026-01-01-00-00-00-abcdef01";
    dock.setDockScope(session);
    machines.rememberSessionMachine(session, "m1abc");
    try {
      expect(browser.browserScope()).toBe(`machine-m1abc-${session}`);
    } finally {
      machines.forgetSessionMachines();
    }
    // Back on this server, the scope is the plain conversation again.
    expect(browser.browserScope()).toBe(session);
  });

  it("folds what the partition alphabet cannot carry, never losing the session", () => {
    expect(browser.machineBrowserScope("m1", "session-a")).toBe("machine-m1-session-a");
    expect(browser.machineBrowserScope("ssh:nas", "session/a")).toBe("machine-ssh-nas-session-a");
    const long = browser.machineBrowserScope("m".repeat(120), "session-b");
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long.endsWith("session-b")).toBe(true);
  });
});
