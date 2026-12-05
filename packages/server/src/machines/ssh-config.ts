/**
 * `~/.ssh/config` as this app touches it: reading it for its host aliases, and appending a
 * host block a person composed in the Machines page. We never keep a host list of our own
 * and never resolve an alias: what it means (user, host, port, key, jump host) is ssh's
 * business, applied by ssh itself every time it is handed the alias, so nothing here can go
 * stale against a config a person edits by hand. The one write is an append of a block in
 * ssh's own syntax — the same lines the person would have typed — so the file stays theirs.
 *
 * `parseHostAliases` scans the config text for candidate aliases, following `Include`
 * through a caller-supplied reader. It exists only because OpenSSH has no "list hosts"
 * command and the UI needs something to show. Pattern entries (`*`, `?`, `!`) are skipped:
 * they configure other hosts rather than name one. Pure, so it unit-tests without a
 * filesystem.
 */

/** Config keywords that introduce host blocks; matched case-insensitively, as ssh does. */
const HOST_KEYWORD = /^host\s+(.*)$/i;
const INCLUDE_KEYWORD = /^include\s+(.*)$/i;

/** A pattern entry configures other hosts instead of naming one, so it is not a target. */
const isPattern = (alias: string) => /[*?!]/.test(alias);

/**
 * Host aliases declared in a config, in file order and de-duplicated. `readInclude` resolves
 * an `Include` argument to the included files' text (empty array when it matches nothing);
 * it is a parameter so this stays pure — the caller owns glob expansion, `~` resolution and
 * the "an unreadable include is not an error" policy.
 *
 * Depth is bounded: OpenSSH allows nested includes, and a config that includes itself would
 * otherwise spin forever.
 */
export function parseHostAliases(
  text: string,
  readInclude: (pattern: string) => string[],
  depth = 0,
): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const include = INCLUDE_KEYWORD.exec(line);
    if (include && depth < 8) {
      for (const included of readInclude(include[1]!.trim())) {
        out.push(...parseHostAliases(included, readInclude, depth + 1));
      }
      continue;
    }
    const host = HOST_KEYWORD.exec(line);
    if (!host) continue;
    // `Host a b c` declares several aliases for one block.
    for (const alias of host[1]!.split(/\s+/)) {
      if (alias !== "" && !isPattern(alias)) out.push(alias);
    }
  }
  return [...new Set(out)];
}

/**
 * A remote target's stable name: the SSH identity, `<user>@<alias>`. The Linux account is
 * part of it because each account has its own `~/.adelie` — hence its own server, its own
 * accounts — so `deploy@build-box` and `root@build-box` are two machines as far as anything
 * downstream is concerned.
 * The ALIAS is used rather than the resolved hostname: it is what the user chose, it is
 * what survives a DNS or jump-host change, and two aliases for one host are two targets
 * only if the user wrote them that way.
 */
export function machineIdentity(alias: string, user: string): string {
  return user === "" ? alias : `${user}@${alias}`;
}

/** A host block as the Machines page composes it: the alias, and what ssh needs to reach it. */
export interface SshHostEntry {
  alias: string;
  hostName: string;
  user?: string;
  port?: number;
  identityFile?: string;
}

/** Which field of an entry cannot be written, and why. */
export interface SshHostProblem {
  field: keyof SshHostEntry;
  why: "required" | "invalid";
}

/** SSH config tokens cannot contain whitespace, controls, comments, or quotes. */
const isToken = (value: string) => value !== "" && !/[\s\x00-\x1f\x7f#"']/.test(value);
/** A `Host` name: one name, never a pattern, never a value scp would split at `:` . */
const isAlias = (value: string) =>
  value !== "." &&
  value !== ".." &&
  /^(?:[\p{L}\p{N}]\p{M}*|[._+])(?:[\p{L}\p{N}]\p{M}*|[._+-])*$/u.test(value);
// OpenSSH expands percent tokens in HostName, so literal percent signs are disallowed here.
const isHostName = (value: string) => /^[A-Za-z0-9:][A-Za-z0-9._:-]*$/.test(value);
const isUser = (value: string) =>
  !value.endsWith("\\") && /^[A-Za-z0-9._][A-Za-z0-9._@\\-]*$/.test(value);

/**
 * The first thing wrong with an entry, or null. An alias cannot be a pattern or contain
 * a colon, which scp treats as a host:path separator. Host and user tokens cannot start
 * with a dash, and no value may carry quotes, controls or `#` — this block joins a file a
 * person edits by hand, and the same fields are handed to ssh as separate arguments, so a
 * value that could be read as an option is refused here rather than quoted later.
 */
export function validateHostEntry(entry: SshHostEntry): SshHostProblem | null {
  if (entry.alias.trim() === "") return { field: "alias", why: "required" };
  if (!isAlias(entry.alias)) return { field: "alias", why: "invalid" };
  if (entry.hostName.trim() === "") return { field: "hostName", why: "required" };
  if (!isHostName(entry.hostName)) return { field: "hostName", why: "invalid" };
  if (entry.user !== undefined && entry.user !== "" && !isUser(entry.user)) {
    return { field: "user", why: "invalid" };
  }
  if (
    entry.port !== undefined &&
    (!Number.isInteger(entry.port) || entry.port < 1 || entry.port > 65535)
  ) {
    return { field: "port", why: "invalid" };
  }
  if (
    entry.identityFile !== undefined &&
    entry.identityFile !== "" &&
    (!isToken(entry.identityFile) || entry.identityFile.startsWith("="))
  ) {
    return { field: "identityFile", why: "invalid" };
  }
  return null;
}

/**
 * The block as ssh reads it, led by a comment naming who wrote it and when — so a person
 * reading their config later knows the lines are not theirs and may edit or drop them.
 * Options ssh would ignore for being empty are left out rather than written blank.
 */
export function renderHostBlock(entry: SshHostEntry, at: Date): string {
  const lines = [
    `# Added by Adelie on ${at.toISOString()}`,
    `Host ${entry.alias.trim()}`,
    `  HostName ${entry.hostName.trim()}`,
  ];
  if (entry.user !== undefined && entry.user !== "") lines.push(`  User ${entry.user.trim()}`);
  if (entry.port !== undefined) lines.push(`  Port ${entry.port}`);
  if (entry.identityFile !== undefined && entry.identityFile !== "") {
    lines.push(`  IdentityFile ${entry.identityFile.trim()}`);
  }
  return lines.join("\n") + "\n";
}

/** The comment `renderHostBlock` leads with; a block that carries it is one this app wrote. */
const MARKER = /^# Added by Adelie on /;
const OPTION = /^(\S+)\s+(.*)$/;

/** A host block found in a config: its lines (`start` to `end`, exclusive), what it says, and whether this app wrote it. */
export interface HostBlockFound {
  start: number;
  end: number;
  entry: SshHostEntry;
  ours: boolean;
}

/**
 * The block declaring exactly `alias` — a `Host` line naming that one alias and nothing
 * else — with the options this app knows read back out of it. The block runs to the next
 * `Host` or `Match` line or the end of the file, less any trailing blank lines, and takes in
 * the marker comment above it when there is one, so replacing the block replaces the
 * comment too. A `Host a b` line is not a match: it configures two aliases at once, and
 * rewriting it as one would drop the other.
 */
export function findHostBlock(text: string, alias: string): HostBlockFound | null {
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const host = HOST_KEYWORD.exec(lines[i]!.trim());
    if (!host) continue;
    const aliases = host[1]!.split(/\s+/).filter((entry) => entry !== "");
    if (aliases.length !== 1 || aliases[0] !== alias) continue;
    let end = i + 1;
    while (end < lines.length && !/^(host|match)\s/i.test(lines[end]!.trim())) end++;
    while (end > i + 1 && lines[end - 1]!.trim() === "") end--;
    const ours = i > 0 && MARKER.test(lines[i - 1]!.trim());
    const entry: SshHostEntry = { alias, hostName: "" };
    for (const raw of lines.slice(i + 1, end)) {
      const line = raw.trim();
      if (line === "" || line.startsWith("#")) continue;
      const option = OPTION.exec(line);
      if (!option) continue;
      const key = option[1]!.toLowerCase();
      const value = option[2]!.trim();
      if (key === "hostname") entry.hostName = value;
      else if (key === "user") entry.user = value;
      else if (key === "port") {
        const port = Number(value);
        if (Number.isInteger(port)) entry.port = port;
      } else if (key === "identityfile") entry.identityFile = value;
    }
    return { start: ours ? i - 1 : i, end, entry, ours };
  }
  return null;
}

/** The config with `found`'s lines replaced by a freshly rendered block. */
export function replaceHostBlock(text: string, found: HostBlockFound, block: string): string {
  const lines = text.split("\n");
  lines.splice(found.start, found.end - found.start, ...block.replace(/\n$/, "").split("\n"));
  return lines.join("\n");
}
