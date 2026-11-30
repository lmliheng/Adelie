/**
 * The page-wide "no adb" notice (src/features/devices/adb-notice.ts), in two parts.
 *
 * The bridge reports what it found; when it found nothing, its own sentence is the only place
 * the concrete cause appears (the path ADELIE_ADB_PATH names, say) — but it is written in
 * English. So the notice keeps it as a note under a lead that says, in the reader's language,
 * what to install and where to point it.
 *
 * - No bridge has reported yet, or adb was found: nothing to say.
 * - Missing adb with the bridge's sentence: the lead is the dictionary's, the note is the
 *   bridge's, word for word.
 * - Missing adb the bridge explains with nothing (or blanks): the lead stands alone.
 * - Each language writes its own lead and its own note label.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { AdbStatus } from "@adelie/server/api";
import { adbNotice } from "../src/features/devices/adb-notice";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";

/** What the bridge actually sends when it finds no adb (packages/device-adb/src/adb-discovery.ts). */
const BRIDGE_SAID =
  "No adb found. Install Android platform-tools (or Android Studio), put adb on PATH, or set ADELIE_ADB_PATH.";

const missing = (message?: string): AdbStatus => ({
  found: false,
  path: null,
  version: null,
  source: "missing",
  ...(message === undefined ? {} : { message }),
});

afterEach(() => {
  setActiveStrings(ZH);
});

describe("adbNotice", () => {
  it("says nothing while no bridge has reported, or when adb was found", () => {
    expect(adbNotice(null)).toBeNull();
    expect(
      adbNotice({ found: true, path: "/usr/bin/adb", version: "35.0.2", source: "path" }),
    ).toBeNull();
  });

  it("keeps the bridge's own sentence as a note under the lead", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const notice = adbNotice(missing(BRIDGE_SAID));
      expect(notice?.lead).toBe(dict.devices.adbMissing);
      // The lead is written by us: the English sentence never gets glued into it.
      expect(notice?.lead).not.toContain("No adb found");
      // The note is the bridge's line, untouched, so the path it names is still readable.
      expect(notice?.note).toBe(dict.devices.adbMissingDetail(BRIDGE_SAID));
      expect(notice?.note).toContain(BRIDGE_SAID);
    }
  });

  it("stands on the lead alone when the bridge said nothing", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      expect(adbNotice(missing())).toEqual({ lead: dict.devices.adbMissing, note: null });
      expect(adbNotice(missing("   "))?.note).toBeNull();
    }
  });

  it("writes the lead in the reader's language", () => {
    setActiveStrings(ZH);
    expect(S.devices.adbMissing).toMatch(/[一-鿿]/);
    setActiveStrings(EN);
    expect(S.devices.adbMissing).not.toMatch(/[一-鿿]/);
    expect(S.devices.adbMissing).toContain("ADELIE_ADB_PATH");
  });
});
