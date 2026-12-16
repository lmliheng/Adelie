/**
 * A refused password sign-in or key install, in two parts: the lead in the reader's language, and
 * the server's own line as a note when it carries something the lead cannot say.
 *
 * `POST /ssh-hosts/password/probe` and `/password` (http/routes/machines.ts) answer five codes:
 * `ssh_target_invalid` (the command cannot be parsed), `ssh_login_failed` (ssh could not sign in),
 * `ssh_host_key_changed` (the host key differs from the one just checked, or known_hosts already
 * holds another), `ssh_key_install_failed` (installing or proving the new key failed) and
 * `ssh_host_write_failed` (appending the Host block to ~/.ssh/config failed). The dialog shows the
 * refusal through `apiErrorText`; without a dictionary line a Chinese dialog printed the server's
 * English sentence.
 *
 * Four of the five server sentences carry the concrete cause — ssh's stderr ("Permission denied
 * (publickey,password)"), the known_hosts reason, or the filesystem's error — which the lead cannot
 * state because it is the only place the cause appears. So the lead is ours and the server's line
 * rides under it as a note, the same split as the device bridge's `adbMissingDetail`. The fifth,
 * `ssh_target_invalid`, puts an internal token in parentheses (`shape` / `port` / `user` and the
 * like), which says nothing to a reader; its lead already spells out the accepted form, so it gets
 * no note. The Host-block failure prefixes its detail with one fixed English clause; that clause is
 * stripped so the note is only the filesystem's words.
 */
import { ApiError } from "../../api/client";
import { apiErrorText } from "../../lib/api-error";
import { S } from "../../lib/strings";

export interface BootstrapRefusal {
  /** The sentence in the reader's language. */
  lead: string;
  /** The server's own detail under the lead, labeled; null when it would add nothing. */
  note: string | null;
}

/** Codes whose server message is the concrete cause and should be kept as a note. */
const NOTE_CODES = new Set([
  "ssh_login_failed",
  "ssh_host_key_changed",
  "ssh_key_install_failed",
  "ssh_host_write_failed",
]);

/** The fixed clause `passwordFailure` puts before the filesystem's reason for a config write failure. */
const HOST_WRITE_PREFIX = "The host block could not be written to ~/.ssh/config: ";

/** The two parts the password bootstrap dialog draws when a step is refused. */
export function passwordBootstrapRefusal(err: unknown): BootstrapRefusal {
  const lead = apiErrorText(err);
  if (!(err instanceof ApiError) || !NOTE_CODES.has(err.code)) return { lead, note: null };
  let said = err.message.trim();
  if (err.code === "ssh_host_write_failed" && said.startsWith(HOST_WRITE_PREFIX)) {
    said = said.slice(HOST_WRITE_PREFIX.length).trim();
  }
  return {
    lead,
    note: said === "" ? null : S.machines.bootstrap.detailNote(said),
  };
}
