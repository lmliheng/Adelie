/**
 * The App Center's three refused writes (features/apps/apps-page.tsx): moving a tile or folder
 * in the grid, hiding a tile from the App Center, and showing a hidden one again.
 *
 * The screen keeps showing what the server holds — a refused arrangement is reloaded back to
 * the stored order, and hide / show only reload the lists after the write succeeds — so the old
 * toast walked away after six seconds while the page still looked exactly as before (7.19's
 * rule: the sentence stays where the attempt was made). One page-level notice carries all three,
 * because a drag-and-drop rearrangement has no dialog of its own; the sentence names the tile
 * and the ask that failed so two attempts in a row cannot be confused.
 *
 * The reason goes through `refusalText`: a server answer is read through its code's localized
 * sentence, and a condition this codebase raised itself is shown as it wrote it.
 */
import { refusalText } from "../../lib/api-error";
import { S } from "../../lib/strings";

/** Which App Center write was refused: the arrangement, or hiding / restoring one tile. */
export type AppsWrite =
  { readonly kind: "arrange" } | { readonly kind: "hide" | "restore"; readonly title: string };

/** The sentence the notice shows for one refused App Center write. */
export function appsWriteRefused(write: AppsWrite, error: unknown): string {
  const reason = refusalText(error);
  switch (write.kind) {
    case "arrange":
      return S.apps.arrangeRefused(reason);
    case "hide":
      return S.apps.hideRefused(write.title, reason);
    case "restore":
      return S.apps.restoreRefused(write.title, reason);
  }
}
