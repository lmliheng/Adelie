/**
 * What a connectivity check that answered `ok: false` says to the reader.
 *
 * The probe's `message` is the provider's own sentence when the service refused the session —
 * only the provider can describe that refusal, so it is shown as it came. Failures this product
 * named itself (unreachable, refused credential, timeout) carry a `code` beside it, and the
 * dictionary already says those in the active language; showing the English sentence there put a
 * second language under a Chinese settings page for a reason the app knows how to phrase. A code
 * the dictionary has no entry for (and a response from a server that predates `code`) still shows
 * the message.
 */
import type { RealtimeTestResponse } from "@adelie/server/api";
import { S } from "../../lib/strings";

export function realtimeProbeFailureText(
  check: Pick<RealtimeTestResponse, "message"> & { code?: string },
): string {
  if (check.code !== undefined) {
    const byCode = S.errors.byCode as Record<string, string | undefined>;
    const text = byCode[check.code];
    if (text !== undefined) return text;
  }
  return check.message;
}
