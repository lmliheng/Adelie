/**
 * Preparing picked or pasted images for the composer: a photo straight from a phone is often
 * 4000×3000 and several megabytes, and a batch of them used to reach the tab as full-size base64
 * strings, decode at full size for every thumbnail, and ride the request 33% heavier than the
 * files themselves — the tab freezing before the send was even possible.
 *
 * So a batch is re-encoded before it is staged: each bitmap is decoded off the main thread
 * (`createImageBitmap`), scaled so its long edge is at most {@link MAX_EDGE}, and written back as
 * WebP at {@link QUALITY}. The encode runs in an OffscreenCanvas, so no frame is blocked by the
 * pixels, and at most {@link STAGE_CONCURRENCY} images are in flight at once — the browser's own
 * decoders stall under a dozen simultaneous large decodes, which is the freeze.
 *
 * Nothing here loses a picture: an image whose re-encode would be larger (already small, or a
 * format the browser cannot draw) keeps the bytes it came with, and a read that fails is dropped
 * rather than failing the batch. GIF (its animation) and SVG (vectors) are never re-encoded.
 */
import { readDataUrl } from "./image-read";

/** The long edge an image is scaled down to before it is staged. */
export const MAX_EDGE = 2048;
/** WebP quality for a re-encoded image: visually lossless at the sizes a conversation shows. */
export const QUALITY = 0.9;
/** How many images are decoded and encoded at once; the browser stalls above a handful of large ones. */
export const STAGE_CONCURRENCY = 2;
/**
 * Below this size a file is staged as it is: decoding it would cost more than it saves. Low on
 * purpose — a 4K screenshot is often only a few hundred kilobytes, and its 12 megapixels are what
 * a batch of them stalls the tab on.
 */
export const MIN_BYTES_TO_REENCODE = 128 * 1024;

/** A decoded image this small in pixels and in bytes keeps the bytes it came with. */
const STAGE_AS_IS_EDGE = 1024;
const STAGE_AS_IS_BYTES = 512 * 1024;

/** What to do with one file, decided from its type and size alone — so the rule can be tested. */
export type ShrinkPlan = { kind: "keep" } | { kind: "reencode" };

/**
 * Re-encode a bitmap at or above {@link MIN_BYTES_TO_REENCODE}. GIF keeps its animation, SVG is
 * already vector, and formats a canvas cannot reliably write (AVIF, TIFF, HEIC from a camera)
 * keep their bytes rather than risk a blank picture.
 */
export function shrinkPlan(file: Pick<File, "type" | "size">): ShrinkPlan {
  if (!file.type.startsWith("image/")) return { kind: "keep" };
  if (file.type === "image/gif" || file.type === "image/svg+xml") return { kind: "keep" };
  if (file.type !== "image/jpeg" && file.type !== "image/png" && file.type !== "image/webp") {
    return { kind: "keep" };
  }
  return file.size >= MIN_BYTES_TO_REENCODE ? { kind: "reencode" } : { kind: "keep" };
}

/** The size an image is drawn at: its own, scaled so the long edge fits `maxEdge`. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number = MAX_EDGE,
): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= maxEdge || long === 0) return { width, height };
  const scale = maxEdge / long;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Runs `fn` over `items` with at most `limit` in flight, answering results in input order (so a
 * batch stages in the order it was picked, whatever finishes first).
 */
export async function mapWithLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const lanes = Math.max(1, Math.min(limit, items.length));
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (;;) {
        const index = next++;
        if (index >= items.length) return;
        out[index] = await fn(items[index]!);
      }
    }),
  );
  return out;
}

/**
 * One image ready for the composer, as a data URL. The re-encode is skipped (or its result
 * discarded) whenever it would not pay: a kept image answers the very bytes that came in.
 */
export async function prepareImage(file: File): Promise<string | null> {
  const fallback = readDataUrl;
  if (shrinkPlan(file).kind === "keep") return fallback(file);
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    if (
      Math.max(bitmap.width, bitmap.height) <= STAGE_AS_IS_EDGE &&
      file.size <= STAGE_AS_IS_BYTES
    ) {
      // Already small in both pixels and bytes: a re-encode would only lose quality.
      bitmap.close();
      return fallback(file);
    }
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (ctx === null) {
      bitmap.close();
      return fallback(file);
    }
    const scaled = width !== bitmap.width || height !== bitmap.height;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await canvas.convertToBlob({ type: "image/webp", quality: QUALITY });
    // A re-encode that grew is dropped when nothing was scaled — unless the pixels themselves were
    // cut, in which case the smaller picture is kept whatever its bytes: a 12-megapixel screenshot
    // costs 48 MB to decode, and a batch of those is what froze the tab.
    if (!scaled && blob.size >= file.size) return fallback(file);
    return await readDataUrl(blob);
  } catch {
    // A format this browser cannot decode, an exhausted canvas — the picked bytes still work.
    return fallback(file);
  }
}

/** Prepares a whole gesture's images, in picking order, {@link STAGE_CONCURRENCY} at a time. */
export async function prepareImages(files: readonly File[]): Promise<Array<string | null>> {
  return mapWithLimit(files, STAGE_CONCURRENCY, prepareImage);
}
