/**
 * The `browser_scan` tool's host, built on the process's scanner.
 *
 * One Session's browser, seen the way the tool sees it: start/poll/close. What it adds to the
 * scanner is the conversation's half of the deal — every state change is announced on the
 * Session's channel, which is what opens the dialog the person scans from. The announcement is
 * made on CHANGE only: the tool polls every two seconds and the page redraws its code as it
 * expires, so announcing each poll would push a whole PNG each time for nothing.
 */
import type { BrowserScanHost, BrowserScanState } from "@adelie/core";
import type { BrowserScanResponse } from "../../api/types.js";
import type { ScanService, ScanStatus } from "./scan.js";
import { scanResponse } from "../../http/routes/browser-scan.js";

export interface ScanHostOptions {
  /** The process's scanner (runtime/browser/scan.ts). */
  scan: Pick<ScanService, "start" | "poll" | "close" | "available">;
  /** The Session this host signs in for: never any other. */
  sessionId: string;
  /** The last state this Session's dialog was told (per Session, owned by the caller). */
  told: Map<string, ScanStatus["state"]>;
  /** Sends one `browser_scan` server event on the Session's channel. */
  publish: (event: { type: "browser_scan"; scan: BrowserScanResponse }) => void;
}

/** The Session's sign-in, as `browser_scan` drives it. */
export function createScanHost(options: ScanHostOptions): BrowserScanHost {
  const { scan, sessionId, told, publish } = options;

  const announce = (status: ScanStatus): void => {
    if (told.get(sessionId) === status.state) return;
    told.set(sessionId, status.state);
    publish({ type: "browser_scan", scan: scanResponse(status, scan.available()) });
  };

  return {
    start: async (url: string): Promise<BrowserScanState> => {
      const status = await scan.start(sessionId, url);
      announce(status);
      return stateOf(status);
    },
    poll: async (): Promise<BrowserScanState> => {
      const status = await scan.poll(sessionId);
      announce(status);
      return stateOf(status);
    },
    close: async (): Promise<void> => {
      await scan.close(sessionId);
    },
  };
}

/** What the tool is told: where the sign-in is, without the picture (only a phone can use it). */
export function stateOf(status: ScanStatus): BrowserScanState {
  return {
    phase: status.state,
    url: status.url,
    ...(status.note !== null ? { note: status.note } : {}),
  };
}
