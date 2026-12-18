/**
 * What a refused ssh host save says, and which field under the form it belongs to
 * (features/machines/ssh-host-dialog.tsx).
 *
 * The route answers 400 `ssh_host_invalid` with the server's own account of the offending field
 * and rule (`alias: required`, `port: must be an integer between 1 and 65535`, or the one-word
 * rule the token fields share), and 409 `ssh_host_exists` when the alias is already declared.
 * `apiErrorText` deliberately leaves `ssh_host_invalid` on the server's English sentence — it
 * names a field, and a single generic sentence would lose that — so this module splits the field
 * and the rule apart and gives the same words the form already uses for a bad value, under that
 * field. Anything else (a 500, a dropped connection) stays the shared `apiErrorText` sentence
 * under the alias field, as before.
 */
import { ApiError } from "../../api/client";
import { apiErrorText } from "../../lib/api-error";
import { S } from "../../lib/strings";

export type SshHostField = "alias" | "hostName" | "user" | "port" | "identityFile";

export interface SshHostRefusal {
  readonly field: SshHostField;
  readonly text: string;
}

const FIELDS: readonly string[] = ["alias", "hostName", "user", "port", "identityFile"];

/** The exact reasons `packages/server/src/machines/ssh-config.ts` and the route's reader spell. */
const REQUIRED = "required";
const PORT_RANGE = "must be an integer between 1 and 65535";
const ONE_WORD =
  "must be one word without invalid characters; aliases, host names, and users cannot start with a dash";

/** The reader's sentence for one field's rule, or null for a reason this build does not know. */
function ruleText(field: SshHostField, why: string): string | null {
  if (why === REQUIRED) return S.common.requiredField;
  const m = S.machines.host;
  if (field === "port") return why === PORT_RANGE ? m.portRange : null;
  if (why !== ONE_WORD) return null;
  switch (field) {
    case "alias":
      return m.invalidAlias;
    case "hostName":
      return m.invalidHostName;
    case "user":
      return m.invalidUser;
    case "identityFile":
      return m.invalidIdentityFile;
  }
}

/**
 * The field a refused save goes under and the words it gets. `ssh_host_exists` and
 * `ssh_host_invalid` are the two the ssh-host routes mint; every other refusal keeps the old
 * landing spot (the form's first field) and the shared code table's sentence.
 */
export function sshHostRefusal(err: unknown): SshHostRefusal {
  if (err instanceof ApiError) {
    if (err.code === "ssh_host_exists") {
      return { field: "alias", text: S.machines.host.exists };
    }
    if (err.code === "ssh_host_invalid") {
      const match = /^([A-Za-z]+):\s*(.*)$/.exec(err.message.trim());
      const field =
        match !== null && FIELDS.includes(match[1]!) ? (match[1]! as SshHostField) : null;
      const text = field === null ? null : ruleText(field, match![2]!);
      // An unrecognised field or reason keeps the server's own account rather than inventing one.
      if (field !== null && text !== null) return { field, text };
    }
  }
  return { field: "alias", text: apiErrorText(err) };
}
