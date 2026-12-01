/**
 * The process's scanner, as the Sessions runtime finds it.
 *
 * The browser belongs to the platform tree (runtime/browser/module.ts): it owns the Chromium
 * processes, the per-Session profiles and the routes the Web app reads. The Sessions runtime
 * needs the very same object, because `browser_scan` reaches its host through the Agent's
 * Environment — and Environment is built inside core, which takes plain services, not DI.
 *
 * So the two meet here: the module installs what it built when its generation starts and takes
 * it back down when it stops (a hot swap hands over cleanly, with no browser outliving the tree
 * that owns it). While nothing is installed — a test without the module, a process that never
 * built it — the tool reports that this host cannot scan, rather than failing somewhere deeper.
 */
import type { BrowserScanHost } from "@adelie/core";

/** One host per Session: the tool only ever signs in on the Session's own coordinates. */
export interface SessionScans {
  hostFor(sessionId: string): BrowserScanHost | null;
}

let installed: SessionScans | null = null;

/** Installs the generation's scanner (called by the browser module's setup). */
export function setSessionScans(scans: SessionScans | null): void {
  installed = scans;
}

/** The scanner this process runs, or null when none is installed. */
export function sessionScans(): SessionScans | null {
  return installed;
}
