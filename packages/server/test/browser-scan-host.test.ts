/**
 * The `browser_scan` host: how a sign-in reaches the conversation. A stand-in scanner answers
 * from a script; what is checked is the announcement rule — one `browser_scan` event per state
 * CHANGE, carrying the code, and nothing repeated while the state stands still (the tool polls
 * every two seconds, and a PNG per poll would be pure noise).
 */
import { describe, expect, it } from "vitest";
import type { BrowserScanResponse } from "../src/api/types.js";
import { createScanHost } from "../src/runtime/browser/host.js";
import type { ScanStatus } from "../src/runtime/browser/scan.js";

const PNG = "data:image/png;base64,AAAA";

function status(state: ScanStatus["state"], extra: Partial<ScanStatus> = {}): ScanStatus {
  return {
    state,
    url: "https://mp.weixin.qq.com/",
    requestedUrl: "https://mp.weixin.qq.com/",
    image: state === "qr" ? PNG : null,
    note: null,
    ...extra,
  };
}

/** A scanner whose answers are the given script, recorded for the assertions. */
function fakeScan(script: ScanStatus[], available = true) {
  const calls: string[] = [];
  let i = 0;
  const next = (): ScanStatus => script[Math.min(i++, script.length - 1)]!;
  return {
    calls,
    available: () => available,
    start: async (sessionId: string, url: string): Promise<ScanStatus> => {
      calls.push(`start:${sessionId}:${url}`);
      return next();
    },
    poll: async (sessionId: string): Promise<ScanStatus> => {
      calls.push(`poll:${sessionId}`);
      return next();
    },
    close: async (sessionId: string): Promise<void> => {
      calls.push(`close:${sessionId}`);
    },
  };
}

describe("createScanHost", () => {
  it("announces the code when a sign-in starts, and hands the phase to the tool", async () => {
    const scan = fakeScan([status("qr", { note: "二维码 366px" })]);
    const events: BrowserScanResponse[] = [];
    const host = createScanHost({
      scan,
      sessionId: "s1",
      told: new Map(),
      publish: (event) => events.push(event.scan),
    });

    const state = await host.start("https://mp.weixin.qq.com/");

    expect(scan.calls).toEqual(["start:s1:https://mp.weixin.qq.com/"]);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ state: "qr", image: PNG, available: true });
    // The tool gets the phase, never the picture: only a phone can use a code.
    expect(state).toEqual({ phase: "qr", url: "https://mp.weixin.qq.com/", note: "二维码 366px" });
  });

  it("announces each state change once and stays quiet while nothing moves", async () => {
    const scan = fakeScan([
      status("qr"),
      status("qr"),
      status("scanned", { image: null, note: "已扫码，等手机确认" }),
      status("scanned", { image: null, note: "已扫码，等手机确认" }),
      status("signed_in", { image: null, url: "https://mp.weixin.qq.com/home" }),
    ]);
    const events: BrowserScanResponse[] = [];
    const host = createScanHost({
      scan,
      sessionId: "s1",
      told: new Map(),
      publish: (event) => events.push(event.scan),
    });

    for (let i = 0; i < 5; i += 1) await host.poll();

    expect(events.map((e) => e.state)).toEqual(["qr", "scanned", "signed_in"]);
  });

  it("gives each Session its own answer", async () => {
    const scan = fakeScan([status("qr"), status("scanned", { image: null })]);
    const events: { session: string; state: string }[] = [];
    const told = new Map<string, ScanStatus["state"]>();
    const host = (sessionId: string) =>
      createScanHost({
        scan,
        sessionId,
        told,
        publish: (event) => events.push({ session: sessionId, state: event.scan.state }),
      });

    await host("s1").poll();
    await host("s2").poll();
    // s2's own first answer is "scanned", which s1 never saw: it is a change for s2.
    expect(events).toEqual([
      { session: "s1", state: "qr" },
      { session: "s2", state: "scanned" },
    ]);
    expect(scan.calls).toEqual(["poll:s1", "poll:s2"]);
  });

  it("closes the Session's browser without announcing anything", async () => {
    const scan = fakeScan([status("qr")]);
    const events: BrowserScanResponse[] = [];
    const host = createScanHost({
      scan,
      sessionId: "s1",
      told: new Map(),
      publish: (event) => events.push(event.scan),
    });

    await host.close();

    expect(scan.calls).toEqual(["close:s1"]);
    expect(events).toEqual([]);
  });
});
