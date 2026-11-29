/**
 * Exporting the network record as JSON — from the panel's toolbar and from Settings › Network
 * record. Both paths write the same document and mask it again on the way out (the design's
 * "导出前强制再脱敏"), so a file that leaves this page can never carry a raw secret even though
 * the in-memory record keeps the raw value for an on-screen reveal.
 *
 * The record never leaves memory on its own; a file is written only here, on an explicit click.
 */
import { maskBody, maskHeaders, maskUrlQuery } from "../../api/net-log";
import type { NetRequest } from "../../api/net-log";

/** One entry as it is written out: masked headers, URL and bodies. */
function exportable(entry: NetRequest): Record<string, unknown> {
  return {
    id: entry.id,
    kind: entry.kind,
    method: entry.method,
    path: entry.path,
    url: maskUrlQuery(entry.url),
    model: entry.model,
    clientType: entry.clientType,
    sessionId: entry.sessionId,
    turn: entry.turn,
    requestId: entry.requestId,
    startedAt: new Date(entry.startedAt).toISOString(),
    durationMs: entry.durationMs,
    status: entry.status,
    resolution: entry.resolution,
    error: entry.error,
    attempts: entry.attempts,
    headers: maskHeaders(entry.headers).map(([name, value]) => ({ name, value })),
    requestBody: maskBody(entry.requestBody),
    requestTruncated: entry.requestTruncated,
    responseHeaders: maskHeaders(entry.responseHeaders).map(([name, value]) => ({ name, value })),
    responseBody: maskBody(entry.responseBody),
    responseTruncated: entry.responseTruncated,
    responseBytes: entry.responseBytes,
    frameCount: entry.frameCount,
  };
}

/** The whole record as a JSON document (masked). */
export function netLogJson(
  entries: readonly NetRequest[],
  exportedAt: number = Date.now(),
): string {
  return JSON.stringify(
    {
      exportedAt: new Date(exportedAt).toISOString(),
      note: "Adelie network record — masked on export; it lives in the page's memory only.",
      entries: entries.map(exportable),
    },
    null,
    2,
  );
}

/** Writes the record out as a downloaded `adelie-network-*.json`. */
export function exportNetLogJson(entries: readonly NetRequest[]): void {
  const url = URL.createObjectURL(new Blob([netLogJson(entries)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `adelie-network-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Which half of a row a body belongs to; the downloaded file names say it. */
export type BodySide = "request" | "response";

/** Everything outside `[A-Za-z0-9._-]` folded to one dash, so a row's handle is a safe name. */
function fileSafePart(value: string): string {
  const folded = value.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return folded === "" ? "x" : folded;
}

/**
 * A body's download name without its extension: kind, side, turn and the row's own handle, so
 * two bodies saved from the same panel never overwrite each other. `requestId` is already
 * `<id>-<seq>`; the fold keeps it (and anything else) filesystem-safe.
 */
export function bodyFileBase(
  entry: Pick<NetRequest, "kind" | "requestId" | "turn">,
  side: BodySide,
): string {
  const handle = fileSafePart(entry.requestId);
  return `adelie-network-${fileSafePart(entry.kind)}-t${entry.turn}-${handle}-${side}`;
}

/** Whether a body is JSON — what decides the downloaded file's extension and MIME type. */
export function bodyLooksLikeJson(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return false;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

/**
 * Downloads one body next to the whole-record export: `.json` when it parses as JSON, `.txt`
 * otherwise. The text handed in is what the panel shows — masked unless the reader revealed it —
 * so a downloaded body obeys the same rule as the screen.
 */
export function downloadBody(text: string, base: string): void {
  const json = bodyLooksLikeJson(text);
  const url = URL.createObjectURL(
    new Blob([text], { type: json ? "application/json" : "text/plain;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${base}.${json ? "json" : "txt"}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
