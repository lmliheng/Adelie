/**
 * The page-wide "the machine running the bridge has no adb" notice, in two parts.
 *
 * The bridge reports what it found (`AdbStatus`) and, when it found nothing, its own sentence
 * saying so — but that sentence is written in English on the bridge's machine, and gluing it
 * onto a Chinese sentence made the notice read half in each language. So the notice is split:
 * the lead says, in the reader's language, what to install and where to point it; the bridge's
 * own line rides under it as a note, because it is the only place a concrete cause appears (the
 * path ADELIE_ADB_PATH names, say) and dropping it would hide what went wrong.
 *
 * Null when there is nothing to say: no bridge has reported yet (`null`) or adb was found.
 */
import type { AdbStatus } from "@adelie/server/api";
import { S } from "../../lib/strings";

export interface AdbNotice {
  /** The sentence in the reader's language. */
  lead: string;
  /** The bridge's own line, when it said something; null when it did not. */
  note: string | null;
}

export function adbNotice(adb: AdbStatus | null): AdbNotice | null {
  if (adb === null || adb.found) return null;
  const said = adb.message?.trim();
  return {
    lead: S.devices.adbMissing,
    note: said === undefined || said === "" ? null : S.devices.adbMissingDetail(said),
  };
}
