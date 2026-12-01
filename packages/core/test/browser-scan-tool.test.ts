/**
 * `browser_scan` as a tool: the host contract it drives. A fake host stands in for the server's
 * browser, so what is checked here is the tool's half of the deal — the states it streams, when
 * it gives up, that it closes the browser on every path that abandons a sign-in, and that a host
 * without a browser is told so instead of hanging. The server side (a real Chromium, the QR
 * extraction) is covered by the browser module's own tests.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  BrowserScanHost,
  BrowserScanState,
  ToolDefinitionConfig,
} from "../src/interfaces/index.js";
import type { BuiltinTool, ToolResult } from "../src/environment/tools/types.js";
import { BROWSER_SCAN_NAME, createBrowserScanTool } from "../src/environment/tools/browser-scan.js";
import type { OmniMessage } from "../src/omnimessage/index.js";

const def: ToolDefinitionConfig = {
  name: BROWSER_SCAN_NAME,
  description: "test",
  permission: "rw",
};

/** A host that answers from a script and records what the tool did to it. */
function fakeHost(
  states: BrowserScanState[],
  started?: BrowserScanState,
  onPoll?: () => void,
): BrowserScanHost & { calls: string[] } {
  const calls: string[] = [];
  let i = 0;
  return {
    calls,
    start: async (url: string): Promise<BrowserScanState> => {
      calls.push(`start:${url}`);
      return started ?? states[i++] ?? states[states.length - 1]!;
    },
    poll: async (): Promise<BrowserScanState> => {
      calls.push("poll");
      onPoll?.();
      return states[i++] ?? states[states.length - 1]!;
    },
    close: async (): Promise<void> => {
      calls.push("close");
    },
  };
}

/** Drives one execution under fake timers: until the generator settles, the clock is pushed
 * past a poll interval at a time, so a two-minute wait costs nothing. */
async function run(
  tool: BuiltinTool,
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<{ result: ToolResult | void; text: string }> {
  const gen = tool.execute(args, {
    workspaceDir: "/tmp",
    toolCallId: "c1",
    ...(signal ? { signal } : {}),
  });
  const messages: unknown[] = [];
  for (;;) {
    let settled = false;
    const pending = gen.next().then((res) => {
      settled = true;
      return res;
    });
    // The tool waits between polls; the clock has to move for it to make progress. 200 rounds
    // is well past the tool's own two-minute deadline, so a stuck run fails instead of hanging.
    for (let round = 0; round < 200 && !settled; round += 1) {
      await vi.advanceTimersByTimeAsync(2_000);
    }
    const res = await pending;
    if (res.done) {
      return {
        result: res.value,
        text: messages
          .map((m) => (m as { payload: { output?: string } }).payload.output ?? "")
          .join(""),
      };
    }
    messages.push(res.value);
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("browser_scan", () => {
  it("says the host has no browser when the service is absent", async () => {
    const tool = createBrowserScanTool(def, {});
    const { result, text } = await run(tool, { url: "https://example.com" });
    expect(result).toEqual({ stopReason: "fatal" });
    expect(text).toContain("no browser");
  });

  it("refuses a call without a url", async () => {
    const host = fakeHost([]);
    const tool = createBrowserScanTool(def, { browserScan: host });
    const { result, text } = await run(tool, {});
    expect(result).toEqual({ stopReason: "fatal" });
    expect(text).toContain("url");
    expect(host.calls).toEqual([]);
  });

  it("streams qr → scanned → signed in and completes", async () => {
    const host = fakeHost(
      [
        { phase: "scanned", url: "https://mp.weixin.qq.com/" },
        { phase: "signed_in", url: "https://mp.weixin.qq.com/home" },
      ],
      { phase: "qr", url: "https://mp.weixin.qq.com/", note: "二维码 366px" },
    );
    const tool = createBrowserScanTool(def, { browserScan: host });
    const { result, text } = await run(tool, { url: "https://mp.weixin.qq.com/" });
    expect(result).toEqual({ stopReason: "completed" });
    expect(text).toContain("二维码已显示给用户");
    expect(text).toContain("正在等他手机上确认");
    expect(text).toContain("登录完成");
    // The browser stays up: the sign-in lives in it.
    expect(host.calls).not.toContain("close");
  });

  it("closes the browser and fails when the page has no code", async () => {
    const host = fakeHost([], { phase: "no_qr", url: "https://example.com/", note: "没有二维码" });
    const tool = createBrowserScanTool(def, { browserScan: host });
    const { result, text } = await run(tool, { url: "https://example.com/" });
    expect(result).toEqual({ stopReason: "fatal", note: "[no_qr]" });
    expect(text).toContain("没有二维码");
    expect(host.calls).toEqual(["start:https://example.com/", "close"]);
  });

  it("reports a dialog closed mid-way", async () => {
    const host = fakeHost([{ phase: "none", url: "" }], {
      phase: "qr",
      url: "https://example.com/",
    });
    const tool = createBrowserScanTool(def, { browserScan: host });
    const { result, text } = await run(tool, { url: "https://example.com/" });
    expect(result).toEqual({ stopReason: "fatal", note: "[closed]" });
    expect(text).toContain("窗口被关掉");
  });

  it("closes the browser when the call is interrupted", async () => {
    const controller = new AbortController();
    const host = fakeHost(
      [{ phase: "qr", url: "https://example.com/" }],
      { phase: "qr", url: "https://example.com/" },
      // The person hits stop while the code is on screen.
      () => controller.abort(),
    );
    const tool = createBrowserScanTool(def, { browserScan: host });
    const { result } = await run(tool, { url: "https://example.com/" }, controller.signal);
    expect(result).toEqual({ stopReason: "aborted" });
    expect(host.calls).toContain("close");
  });

  it("gives up after two-odd minutes of nobody scanning", async () => {
    const host = fakeHost([{ phase: "qr", url: "https://example.com/" }], {
      phase: "qr",
      url: "https://example.com/",
    });
    const tool = createBrowserScanTool(def, { browserScan: host });
    const { result, text } = await run(tool, { url: "https://example.com/" });
    expect(result).toEqual({ stopReason: "fatal", note: "[timeout]" });
    expect(text).toContain("都没扫");
    expect(host.calls).toContain("close");
  });
});
