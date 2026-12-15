/**
 * The corner card that says how far a message has got on the wire.
 *
 * A send has always been silent: the composer disables itself while `POST /tasks` (or `/steer`) is
 * in flight, and the request body can be enormous — a message's attachments ride it **inline** as
 * base64 (see the server's attachment-limits.ts for why, and for the 200MB ceiling), so a 177MB
 * file is a ~236MB body and, on a slow link, minutes of a page that looks stuck. `fetch` reports
 * nothing about an upload, which is why this call's transport becomes XHR (api/xhr-upload.ts); what
 * is left to add is the reading, and it goes on the package's own long-operation card —
 * `startProgress`, the same one an Agent deletion follows — which stands in the corner and stays
 * there while the user moves to another page.
 *
 * Nothing is shown below {@link UPLOAD_PROGRESS_MIN_BYTES}: a card appears only once its operation
 * has run for 600ms, and a body that small is over well before that. A finished upload closes its
 * card rather than reporting success — the message landing in the conversation is the success — and
 * a failed one closes it too, because the composer says why above the very input card that retries
 * the send.
 */
import type {
  SteerFileAttachment,
  SteerImageAttachment,
  SteerRequest,
  TaskCreateRequest,
  TaskInputPart,
} from "@adelie/server/api";
import { startProgress } from "@adelie/ui";
import * as api from "../../api/endpoints";
import {
  dataUrlDecodedBytes,
  discardStagedUpload,
  stageImageDataUrl,
} from "../../api/upload-staging";
import type { StagedUpload } from "../../api/upload-staging";
import { formatBytes } from "../../lib/format";
import { machineForSession } from "../../lib/session-machines";
import { S } from "../../lib/strings";
import { mapWithLimit } from "./image-shrink";

/**
 * The body size below which a card would never be seen. The card's own reveal delay (600ms) is the
 * real threshold; this only keeps the machinery — the XHR transport included — out of the path of
 * the ordinary message, which is what nearly every send is.
 */
export const UPLOAD_PROGRESS_MIN_BYTES = 2 * 1024 * 1024;

/**
 * What the message's parts put on the wire. Counted from the strings the body is built out of
 * rather than by serializing it: the base64 attachments are what a big body is made of, and
 * `JSON.stringify`-ing a 236MB part list just to measure it would allocate a second copy of it.
 * Only ever compared against a threshold, so the JSON framing around the parts is noise.
 */
export function inputBytes(input: readonly TaskInputPart[]): number {
  let total = 0;
  for (const part of input) {
    switch (part.type) {
      case "text":
        total += part.text.length;
        break;
      case "image_url":
        total += part.imageUrl?.length ?? 0;
        break;
      case "video_url":
        total += part.videoUrl.length;
        break;
      case "file":
        // A `path`-shaped part carries no base64 at all (the file was uploaded separately), so it
        // contributes nothing to the body being measured.
        total += part.dataUrl?.length ?? 0;
        break;
    }
  }
  return total;
}

/** The same reading for a steering message, whose media are four separate lists. */
export function steerBytes(body: SteerRequest): number {
  let total = body.text.length;
  for (const image of body.images ?? []) total += typeof image === "string" ? image.length : 0;
  for (const url of body.videos ?? []) total += url.length;
  for (const file of body.files ?? []) total += file.dataUrl?.length ?? 0;
  return total;
}

/**
 * Runs `post` with the card following its upload. `post` is handed the progress callback — as
 * `undefined` below the threshold, which is also what leaves the request on its usual `fetch`
 * transport.
 */
async function withUploadProgress<T>(
  bytes: number,
  post: (onUploadProgress?: (sent: number, total: number) => void) => Promise<T>,
): Promise<T> {
  const card =
    bytes < UPLOAD_PROGRESS_MIN_BYTES ? null : startProgress({ title: S.chat.uploadingMessage });
  try {
    const result = await post(
      card === null
        ? undefined
        : (sent, total) =>
            card.update({
              value: sent,
              max: total,
              detail: S.chat.uploadProgressDetail(formatBytes(sent), formatBytes(total)),
            }),
    );
    card?.close();
    return result;
  } catch (err) {
    // Closed, not finished as failed: the reason this upload died is already said by whoever
    // catches it — the composer's refusal line above the input card (message-send-refusal.ts).
    card?.close();
    throw err;
  }
}

/**
 * Runs `run` with the corner card following the staged uploads, when their bytes would be worth
 * a card; `run` is handed the progress callback (undefined below the threshold, which also keeps
 * the uploads on the plain `fetch` transport).
 *
 * This is the image half of a send: each image data URL is uploaded to the staging on its own,
 * and the message names the staged copies by `uploadId` instead of carrying their base64. The
 * card is closed before the message itself goes out, so a body that is still large (a video, an
 * inline file) starts its own card from zero.
 */
async function withStagingCard<T>(
  bytes: number,
  run: (onProgress?: (sent: number, total: number) => void) => Promise<T>,
): Promise<T> {
  const card =
    bytes < UPLOAD_PROGRESS_MIN_BYTES ? null : startProgress({ title: S.chat.uploadingMessage });
  try {
    return await run(
      card === null
        ? undefined
        : (sent, total) =>
            card.update({
              value: sent,
              max: total,
              detail: S.chat.uploadProgressDetail(formatBytes(sent), formatBytes(total)),
            }),
    );
  } finally {
    card?.close();
  }
}

const STAGE_CONCURRENCY = 2;

/** How many bytes of image data URLs in `urls` would be staged (0 for any non-data URL). */
export function stageBytesOf(urls: readonly string[]): number {
  let total = 0;
  for (const url of urls) if (url.startsWith("data:")) total += dataUrlDecodedBytes(url);
  return total;
}

/**
 * Uploads each base64 image data URL to the staging of `server`, answering what each one became:
 * a staged `uploadId`, or null when it stays inline (a non-data URL, or a server with no staging
 * route). At most two uploads run at once, and results keep the input order. A failure drops what
 * was already staged (best effort) before propagating, so a refused send leaves no extra copies
 * for the retry to pile up behind.
 */
async function stageDataUrls(
  urls: readonly string[],
  server: string | null,
  onProgress?: (sent: number, total: number) => void,
): Promise<Array<StagedUpload | null>> {
  const sizes = urls.map(dataUrlDecodedBytes);
  const total = sizes.reduce((a, b) => a + b, 0);
  const sent = new Array<number>(urls.length).fill(0);
  const report = () =>
    onProgress?.(
      sent.reduce((a, b) => a + b, 0),
      total,
    );
  const staged: string[] = [];
  try {
    return await mapWithLimit(
      urls.map((url, index) => ({ url, index })),
      STAGE_CONCURRENCY,
      async ({ url, index }) => {
        const result = await stageImageDataUrl(url, {
          server,
          ...(onProgress !== undefined
            ? {
                onUploadProgress: (loaded: number) => {
                  sent[index] = loaded;
                  report();
                },
              }
            : {}),
        });
        if (result !== null) staged.push(result.uploadId);
        sent[index] = result?.size ?? sizes[index]!;
        report();
        return result;
      },
    );
  } catch (err) {
    for (const id of staged) discardStagedUpload(id, server);
    throw err;
  }
}

/**
 * Stages the data-URL images of a task input. Non-image parts, image URLs that are not base64
 * data URLs, and anything already staged pass through untouched; when there is nothing to stage
 * the very same array comes back and no request is made.
 */
export async function stageTaskInputImages(
  input: readonly TaskInputPart[],
  server: string | null,
  onProgress?: (sent: number, total: number) => void,
): Promise<TaskInputPart[]> {
  const indices: number[] = [];
  for (const [i, part] of input.entries()) {
    if (
      part.type === "image_url" &&
      typeof part.imageUrl === "string" &&
      part.imageUrl.startsWith("data:")
    ) {
      indices.push(i);
    }
  }
  if (indices.length === 0) return input as TaskInputPart[];
  const results = await stageDataUrls(
    indices.map((i) => (input[i] as { type: "image_url"; imageUrl: string }).imageUrl),
    server,
    onProgress,
  );
  const out: TaskInputPart[] = [...input];
  for (const [k, i] of indices.entries()) {
    const result = results[k];
    if (result !== null && result !== undefined) {
      out[i] = { type: "image_url", uploadId: result.uploadId };
    }
  }
  return out;
}

/**
 * Stages the data-URL images of a steering message (`images` may also hold http(s) URLs, and
 * already-staged `{uploadId}` entries, which pass through untouched).
 */
export async function stageSteerImages(
  images: readonly SteerImageAttachment[],
  server: string | null,
  onProgress?: (sent: number, total: number) => void,
): Promise<SteerImageAttachment[]> {
  const indices: number[] = [];
  for (const [i, image] of images.entries()) {
    if (typeof image === "string" && image.startsWith("data:")) indices.push(i);
  }
  if (indices.length === 0) return images as SteerImageAttachment[];
  const results = await stageDataUrls(
    indices.map((i) => images[i] as string),
    server,
    onProgress,
  );
  const out: SteerImageAttachment[] = [...images];
  for (const [k, i] of indices.entries()) {
    const result = results[k];
    if (result !== null && result !== undefined) out[i] = { uploadId: result.uploadId };
  }
  return out;
}

/** {@link api.postTask}, with the image staging and the corner card following the bytes out. */
export function postTaskWithUploadProgress(
  sessionId: string,
  body: TaskCreateRequest,
): Promise<Awaited<ReturnType<typeof api.postTask>>> {
  const dataUrls = body.input.flatMap((part) =>
    part.type === "image_url" &&
    typeof part.imageUrl === "string" &&
    part.imageUrl.startsWith("data:")
      ? [part.imageUrl]
      : [],
  );
  // Nothing to stage (the ordinary text / video / file message): stay synchronous so the request
  // — and its XHR, when the body is big — goes out in the same turn as before.
  if (dataUrls.length === 0) {
    return withUploadProgress(inputBytes(body.input), (onUploadProgress) =>
      api.postTask(sessionId, body, onUploadProgress),
    );
  }
  return stageTaskThenPost(sessionId, body, dataUrls, machineForSession(sessionId));
}

async function stageTaskThenPost(
  sessionId: string,
  body: TaskCreateRequest,
  dataUrls: readonly string[],
  server: string | null,
): Promise<Awaited<ReturnType<typeof api.postTask>>> {
  const input = await withStagingCard(stageBytesOf(dataUrls), (onProgress) =>
    stageTaskInputImages(body.input, server, onProgress),
  );
  const stagedBody = input === body.input ? body : { ...body, input };
  return withUploadProgress(inputBytes(stagedBody.input), (onUploadProgress) =>
    api.postTask(sessionId, stagedBody, onUploadProgress),
  );
}

/** {@link api.postSteer}, with the same staging and card. */
export function postSteerWithUploadProgress(sessionId: string, body: SteerRequest): Promise<void> {
  const current = body.images;
  const dataUrls = (current ?? []).flatMap((image) =>
    typeof image === "string" && image.startsWith("data:") ? [image] : [],
  );
  if (current === undefined || dataUrls.length === 0) {
    return withUploadProgress(steerBytes(body), (onUploadProgress) =>
      api.postSteer(sessionId, body, onUploadProgress),
    );
  }
  return stageSteerThenPost(sessionId, body, current, dataUrls, machineForSession(sessionId));
}

async function stageSteerThenPost(
  sessionId: string,
  body: SteerRequest,
  current: readonly SteerImageAttachment[],
  dataUrls: readonly string[],
  server: string | null,
): Promise<void> {
  const images = await withStagingCard(stageBytesOf(dataUrls), (onProgress) =>
    stageSteerImages(current, server, onProgress),
  );
  const stagedBody: SteerRequest = { ...body, images };
  return withUploadProgress(steerBytes(stagedBody), (onUploadProgress) =>
    api.postSteer(sessionId, stagedBody, onUploadProgress),
  );
}

/**
 * One file attachment staged in the composer, before anything has been sent.
 *
 * The three shapes differ only in *where the bytes are*, and that is exactly what decides how the
 * file reaches the model's scratchpad:
 *
 * - `inline` — read into a base64 `data:` URL and sent inside the task/steer body, precisely as
 *   attachments have always travelled. The small-file path.
 * - `direct` — held as the picked `File` itself, to be uploaded on its own (`POST …/attachments`)
 *   when the send reaches a Session. The large-file path: a 177MB attachment as base64 is a ~236MB
 *   request body, and building one is what kills the tab (see lib/upload-limits
 *   DIRECT_UPLOAD_MIN_BYTES).
 * - `uploaded` — already on the Session scratchpad, so it carries a `path` instead of a `File`.
 *   This is what a recall of a `direct` attachment hands back (the server leaves the file in place
 *   rather than re-encoding it — see the server's readRecalledFiles), and it needs no upload.
 */
export interface InlineComposerFile {
  kind: "inline";
  name: string;
  size: number;
  dataUrl: string;
}

export interface DirectComposerFile {
  kind: "direct";
  name: string;
  size: number;
  file: File;
}

export interface UploadedComposerFile {
  kind: "uploaded";
  name: string;
  size: number;
  path: string;
}

export type ComposerFile = InlineComposerFile | DirectComposerFile | UploadedComposerFile;

/** A {@link ComposerFile} whose bytes are known to be within the Session scratchpad (or in hand as base64) — every `direct` one uploaded on the way here. */
export type ResolvedComposerFile = InlineComposerFile | UploadedComposerFile;

/**
 * Get a draft's file attachments into the Session's scratchpad and report where each one landed.
 * The `direct` ones are the whole job: each goes out over its own request — raw bytes, following a
 * card of its own — and comes back as an `uploaded` entry naming the path it got. `inline` and
 * already-`uploaded` entries pass through untouched.
 *
 * Sequential rather than in parallel: the cards then read one at a time instead of a stack of
 * identical ones, and the files keep the order they were picked in, which is the order their
 * `[attached file: …]` lines will appear in. A failure stops the batch and propagates — the caller
 * is a send that then fails too, keeping the draft (the `File` is still in the chip, so a retry
 * simply re-uploads). The card is closed either way, because the composer's refusal line is what
 * explains a failure, not the card.
 */
export async function resolveComposerFiles(
  sessionId: string,
  files: readonly ComposerFile[],
): Promise<ResolvedComposerFile[]> {
  const resolved: ResolvedComposerFile[] = [];
  for (const file of files) {
    if (file.kind !== "direct") {
      resolved.push(file);
      continue;
    }
    const card = startProgress({ title: S.chat.uploadingAttachment(file.name) });
    try {
      const answer = await api.uploadSessionAttachment(
        sessionId,
        file.file,
        file.name,
        (sent, total) =>
          card.update({
            value: sent,
            max: total,
            detail: S.chat.uploadProgressDetail(formatBytes(sent), formatBytes(total)),
          }),
      );
      card.close();
      resolved.push({
        kind: "uploaded",
        name: answer.fileName,
        size: answer.bytes,
        path: answer.path,
      });
    } catch (err) {
      card.close();
      throw err;
    }
  }
  return resolved;
}

/**
 * The `{type:"file"}` parts a resolved draft contributes, in draft order. Built here rather than by
 * each host so a task and a steer cannot disagree on the inline/`path` shape (see TaskInputPart).
 */
export function filePartsOf(files: readonly ResolvedComposerFile[]): TaskInputPart[] {
  return files.map((file) =>
    file.kind === "inline"
      ? { type: "file", fileName: file.name, dataUrl: file.dataUrl }
      : { type: "file", fileName: file.name, path: file.path },
  );
}

/** The same attachments in the shape a steer request's `files` list takes (see SteerFileAttachment). */
export function steerFileAttachmentsOf(
  files: readonly ResolvedComposerFile[],
): SteerFileAttachment[] {
  return files.map((file) =>
    file.kind === "inline"
      ? { fileName: file.name, dataUrl: file.dataUrl }
      : { fileName: file.name, path: file.path },
  );
}
