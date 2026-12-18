/**
 * API error → display text: the server's `{error:{code,message}}` message is
 * **English-only**, but the UI language may be Chinese — so for any error the
 * user might actually hit, we derive localized text from the **code** (the two
 * context-dependent cases below, then the S.errors.byCode table); the raw
 * server message is only a fallback for codes we haven't mapped yet.
 */
import { ApiError } from "../api/client";
import { S } from "./strings";

/**
 * Refusals whose server message names a concrete cause the localized lead cannot state (which
 * Model or Workspace is missing, which Trace record is damaged, why the picked reply is not a
 * fork point, which part of an imported Trace file is wrong). They keep that cause after the lead
 * as `errors.detailNote` instead of dropping it.
 */
const DETAIL_CODES = new Set([
  "session_create_failed",
  "session_unrecoverable",
  "invalid_fork_position",
  "invalid_trace",
]);

/**
 * ctx supplies context needed for localized text (e.g. the model id for a
 * missing key — the error body only has the code; the model id is filled in
 * by the caller: the model used by the current session/draft when sending).
 */
export function apiErrorText(err: unknown, ctx?: { modelId?: string }): string {
  if (!(err instanceof ApiError)) return S.common.unknownError;
  // These need context the error body doesn't carry (the model id) / their own phrasing.
  if (err.code === "model_credential_missing") {
    return ctx?.modelId ? S.errors.modelCredentialMissing(ctx.modelId) : err.message;
  }
  if (err.code === "no_default_model") return S.errors.noDefaultModel;
  // Code → localized text; the map is a plain object, indexed by the runtime code string.
  const byCode = S.errors.byCode as Record<string, string | undefined>;
  const lead = byCode[err.code];
  if (lead !== undefined && DETAIL_CODES.has(err.code)) {
    const said = err.message.trim();
    return said === "" ? lead : `${lead} ${S.errors.detailNote(said)}`;
  }
  return lead ?? err.message;
}

/**
 * The sentence a dialog puts in its `refusal` slot when the write it asked about failed.
 *
 * `apiErrorText` is right for anything the server answered, but it reads every other value as
 * `S.common.unknownError` — and a dialog can stop before the request is even sent (the fork's
 * position could not be located, say), which is a condition that codebase raises itself with
 * its own localized sentence. Those are `Error`s whose message is already meant for the user,
 * so they are shown as they are; only a value with nothing to say falls back to the generic
 * text. Which words appear is decided in one place because every refusal slot wants the same
 * rule (7.19's rule, app-wide).
 */
export function refusalText(err: unknown): string {
  if (err instanceof ApiError) return apiErrorText(err);
  if (err instanceof Error && err.message.trim() !== "") return err.message;
  return S.common.unknownError;
}
