/**
 * The reason an apply result names for one entry that did not move, or a restore skipped — in
 * the reader's language when this product named it.
 *
 * The server's per-entry `reason` is either one of its own identifiers (`path_not_allowed` from
 * the move, `not_in_trash` / `target_exists` from a restore) or the operating system's error text
 * (a rename refused, say). The identifiers are the app's words, so they read from the same table
 * the HTTP codes do (`errors.byCode`) or the trash's own two lines; the OS text stays exactly as
 * it came, because that is the one detail that tells two failures on the same path apart.
 */
import { S } from "../../lib/strings";

export function storageItemReason(reason: string): string {
  if (reason === "not_in_trash") return S.settings.storageSkipReasons.not_in_trash;
  if (reason === "target_exists") return S.settings.storageSkipReasons.target_exists;
  const byCode = S.errors.byCode as Record<string, string | undefined>;
  return byCode[reason] ?? reason;
}
