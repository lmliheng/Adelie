/**
 * browser_scan — sign into a site by QR code through the host's browser, with the person at
 * the keyboard doing the scanning.
 *
 * The flow is one call: load the address, let the host put the code in front of the person
 * (a hosting server shows a dialog; the code itself never reaches the tool, because only a
 * phone can use it), then watch the page until the sign-in completes, the page turns out to
 * have no code, the person closes the dialog, or the call runs out of time. Progress streams
 * out as deltas so the card says "waiting to be scanned" instead of going quiet for two
 * minutes.
 *
 * Why a tool and not a script: what the call is FOR is the sign-in staying in that browser,
 * so the Session can then do whatever needed it. The tool only reports the outcome; the
 * browser belongs to the host.
 *
 * A host without a browser (the SDK, the CLI) does not inject the service, and the call ends
 * with an explanation rather than a silent failure. Interruption (a stop button) closes the
 * browser, since nothing is watching the code any more.
 * Docs: /docs/tools § "Browser tools".
 */
import { partialToolCallOutput } from "../../omnimessage/index.js";
import type { OmniMessage } from "../../omnimessage/index.js";
import type {
  BrowserScanHost,
  BrowserScanState,
  EnvironmentServices,
  ToolDefinitionConfig,
} from "../../interfaces/index.js";
import type { BuiltinTool, ToolExecutionContext, ToolResult } from "./types.js";
import { describeArgumentError } from "./tool-arguments.js";

export const BROWSER_SCAN_NAME = "browser_scan";

/** How often the page is asked where the sign-in has got to. */
const POLL_MS = 2_000;
/** How long a code is waited on: codes expire long before this, and a person may step away. */
const WAIT_MS = 180_000;

export function createBrowserScanTool(
  definition: ToolDefinitionConfig,
  services?: EnvironmentServices,
): BuiltinTool {
  const host: BrowserScanHost | undefined = services?.browserScan;
  return {
    name: BROWSER_SCAN_NAME,
    definition,
    async *execute(
      args: Record<string, unknown>,
      ctx: ToolExecutionContext,
    ): AsyncGenerator<OmniMessage, ToolResult | void> {
      const delta = (output: string): OmniMessage =>
        partialToolCallOutput({ eventType: "delta", output, toolCallId: ctx.toolCallId });

      if (host === undefined) {
        yield delta(
          "[browser_scan unavailable: this host has no browser to sign in with — the Web app on a server does]",
        );
        return { stopReason: "fatal" };
      }
      const url = args["url"];
      if (typeof url !== "string" || url.trim() === "") {
        yield delta(describeArgumentError(definition, args, { argument: "url", kind: "missing" }));
        return { stopReason: "fatal" };
      }

      let state: BrowserScanState;
      try {
        state = await host.start(url.trim());
      } catch (err) {
        yield delta(`打不开这个地址：${err instanceof Error ? err.message : String(err)}`);
        return { stopReason: "fatal" };
      }
      yield delta(statusLine(state));
      if (state.phase === "no_qr") {
        await host.close().catch(() => undefined);
        return { stopReason: "fatal", note: "[no_qr]" };
      }

      const deadline = Date.now() + WAIT_MS;
      let waited = false;
      while (Date.now() < deadline) {
        if (ctx.signal?.aborted === true) {
          await host.close().catch(() => undefined);
          return { stopReason: "aborted" };
        }
        await new Promise((r) => setTimeout(r, POLL_MS));
        state = await host.poll().catch(() => state);
        if (state.phase === "signed_in") {
          yield delta(statusLine(state));
          return { stopReason: "completed" };
        }
        if (state.phase === "none") {
          yield delta("扫码窗口被关掉了，登录没有完成。");
          return { stopReason: "fatal", note: "[closed]" };
        }
        if (state.phase === "qr" && waited) {
          // The page went back to showing a code (a code can expire and be redrawn): say so
          // once per transition rather than every poll.
          waited = false;
          yield delta(statusLine(state));
          continue;
        }
        if (state.phase === "scanned" && !waited) {
          waited = true;
          yield delta(statusLine(state));
        }
      }
      await host.close().catch(() => undefined);
      yield delta("等了两分多钟都没扫，这次登录先到这里；要再试一次就重新调用。");
      return { stopReason: "fatal", note: "[timeout]" };
    },
  };
}

/** One line for the tool card: what the page shows right now. */
function statusLine(state: BrowserScanState): string {
  switch (state.phase) {
    case "qr":
      return `二维码已显示给用户，等他用手机扫。${state.note !== undefined ? `（${state.note}）` : ""}`;
    case "scanned":
      return "用户扫过了，正在等他手机上确认。";
    case "signed_in":
      return `登录完成，登录态留在这台机器的浏览器里${state.url !== "" ? `：${state.url}` : ""}。`;
    case "no_qr":
      return `页面上没找到登录二维码。${state.note !== undefined ? state.note : ""}`;
    default:
      return "扫码窗口已经关掉。";
  }
}
