/**
 * The composer's pre-flight refusal: the sentence a pick, a paste or a drop leaves above the card
 * when a file came in over its ceiling, and why it is drawn there instead of arriving as a toast.
 *
 * The refusal is silent by construction — the file is turned away before it is read, so no chip
 * appears and nothing was ever added to the message. What the reader is left with is a list of
 * chips that does not contain the file they just chose, and a notification that dismissed itself
 * after six seconds: nothing on screen says which file was turned away or what the ceiling was.
 * The line now stays above the card until the next intake starts (7.19's rule: the sentence belongs
 * where the attempt was made, and here the picker is one click from the same list again).
 *
 * The ceilings are not one number: an inline image (INLINE_IMAGE_MAX_MB) is capped well below a
 * clip, and a file attachment rides the admin-settable per-file limit. One pick can therefore
 * refuse two files against two different numbers, so the sentence is built per ceiling and the
 * files it refused are named under it — a reader who dropped `a.png` and `b.mp4` has to learn
 * which of the two was over what.
 *
 * Names are the `File.name`s the reader saw in the picker, joined by the sentence's own dictionary
 * (Chinese 、, English ", ") — the same convention as every other list the app writes out.
 *
 * The second refusal here is the press that finds one of those staged tiles in its error state:
 * nothing is posted while a failed upload is still staged, and the tile and its retry button stay
 * exactly as they were, so the reason stays above the card until that upload succeeds or the tile
 * is removed. It used to be a toast, which left the Send button looking like it had not
 * registered after six seconds.
 */
import { S } from "../../lib/strings";

/** One file the intake turned away, with the ceiling it was measured against (whole MB). */
export interface RefusedFileTooLarge {
  name: string;
  limitMb: number;
}

/** An image the intake turned away because the message already holds the per-message maximum. */
export interface RefusedImageCount {
  name: string;
  imageMaxCount: number;
}

/** A batch the intake cut at the per-message image count, with how many it dropped. */
export interface RefusedOverCount {
  kind: "image";
  max: number;
  dropped: number;
}

/** One thing an intake refused: over a file's byte ceiling, or past a per-message count. */
export type RefusedFile = RefusedFileTooLarge | RefusedImageCount | RefusedOverCount;

/**
 * The line the composer draws, or null when this intake refused nothing (which also clears the
 * previous one: the slot is set on every intake, never left to a timer).
 *
 * Ceilings are grouped in first-seen order, so the picker's own order survives; sentences are
 * joined by a space because each already ends in a full stop of its own.
 */
export function attachmentRefusalLine(rejected: readonly RefusedFile[]): string | null {
  if (rejected.length === 0) return null;
  const byLimit = new Map<number, string[]>();
  const tooMany: string[] = [];
  let imageMaxCount = 0;
  let overImage: { max: number; dropped: number } | null = null;
  for (const file of rejected) {
    if ("dropped" in file) {
      overImage = { max: file.max, dropped: file.dropped };
      continue;
    }
    if ("imageMaxCount" in file) {
      tooMany.push(file.name);
      imageMaxCount = file.imageMaxCount;
      continue;
    }
    const names = byLimit.get(file.limitMb);
    if (names === undefined) byLimit.set(file.limitMb, [file.name]);
    else names.push(file.name);
  }
  const lines = [...byLimit].map(([limitMb, names]) => S.chat.attachmentTooLarge(names, limitMb));
  if (overImage !== null) lines.push(S.chat.tooManyImages(overImage.max, overImage.dropped));
  else if (tooMany.length > 0) lines.push(S.chat.tooManyImages(imageMaxCount, tooMany.length));
  return lines.join(" ");
}

/**
 * The line the composer draws when Send is pressed while `failed` staged uploads are still in
 * their error state, or null when there are none (the caller clears the slot with this too).
 */
export function failedUploadRefusal(failed: number): string | null {
  return failed > 0 ? S.chat.attachmentsFailed : null;
}
