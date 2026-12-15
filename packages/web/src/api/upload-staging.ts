/**
 * The composer's upload staging (`POST /api/me/uploads`): an image goes up on its own as raw bytes
 * before the message that names it by `uploadId`, so the message body stays a few hundred bytes
 * instead of a batch of base64 data URLs (services/upload-staging.ts on the server says why and
 * how long the staged copy is kept).
 *
 * The bytes are already in the page as a base64 `data:` URL (the composer's image state holds the
 * shrunken copies), so the work here is decoding that string back into a `Blob` and sending it
 * with the media type the data URL carries. A value that is not a base64 data URL — an http(s)
 * image reference, say — answers `null`: the caller keeps it inline exactly as before.
 *
 * A server from before staging existed answers 404/405: that is not a failure to show the user,
 * it is this browser talking to an older machine, so it also answers `null` and the message goes
 * out with its inline image as it always did. Every other refusal propagates, so the composer
 * names it above the card and keeps the draft.
 */
import { ApiError, apiFetch } from "./client";

/** What a successful staging upload answers. */
export interface StagedUpload {
  uploadId: string;
  size: number;
}

/** Media types every browser can encode into a `Blob`, and the file extension each is named under. */
const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/bmp": "bmp",
};

/** The name a staged image is filed under; the server validates it like any attachment name. */
export function stagedImageName(mime: string): string {
  const normalized = mime.trim().toLowerCase().split(";")[0] ?? "";
  return `image.${EXTENSIONS[normalized] ?? "bin"}`;
}

/**
 * A base64 `data:` URL decoded into its `Blob`, or null when the string is not one (an http(s)
 * URL, a malformed header, a body `atob` refuses). Never throws: an undecodable image simply
 * stays inline for the server's own validation to answer.
 */
export function dataUrlToBlob(dataUrl: string): Blob | null {
  if (!dataUrl.startsWith("data:")) return null;
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return null;
  const header = dataUrl.slice(5, comma);
  if (!/;base64$/i.test(header)) return null;
  const mime =
    header.slice(0, -";base64".length).split(";")[0]?.trim() || "application/octet-stream";
  let binary: string;
  try {
    binary = atob(dataUrl.slice(comma + 1).replace(/\s+/g, ""));
  } catch {
    return null;
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** The decoded byte size a base64 data URL carries (display only, for the staging progress card). */
export function dataUrlDecodedBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (!dataUrl.startsWith("data:") || comma < 0) return 0;
  const body = dataUrl.slice(comma + 1).replace(/[=\s]+/g, "");
  return Math.floor((body.length * 3) / 4);
}

export interface StageImageOptions {
  /** The machine that will receive the message (`null` = this server). */
  server: string | null;
  /** Bytes sent out of `total` so far, for the corner card. */
  onUploadProgress?: (sent: number, total: number) => void;
}

/**
 * Upload one image data URL to the staging of `server`, answering its `uploadId` — or `null` when
 * the string is not a base64 data URL, or the server has no staging route (an older machine):
 * either way the caller keeps the image inline.
 */
export async function stageImageDataUrl(
  dataUrl: string,
  options: StageImageOptions,
): Promise<StagedUpload | null> {
  const blob = dataUrlToBlob(dataUrl);
  if (blob === null) return null;
  const mime = blob.type || "image/png";
  try {
    return await apiFetch<StagedUpload>("/api/me/uploads", {
      method: "POST",
      server: options.server,
      query: { kind: "image", name: stagedImageName(mime), type: mime },
      rawBody: blob,
      ...(options.onUploadProgress !== undefined
        ? { onUploadProgress: options.onUploadProgress }
        : {}),
    });
  } catch (err) {
    // No staging route on this server (an older machine): send the bytes inline as before.
    if (err instanceof ApiError && (err.status === 404 || err.status === 405)) return null;
    throw err;
  }
}

/** Drops a staged upload a send consumed or gave up on. Best effort: the server sweeps the rest. */
export function discardStagedUpload(uploadId: string, server: string | null): void {
  void apiFetch(`/api/me/uploads/${encodeURIComponent(uploadId)}`, {
    method: "DELETE",
    server,
  }).catch(() => {});
}
