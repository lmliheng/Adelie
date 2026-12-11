/**
 * Signing in to a machine once with a password, so every later step can be a key.
 *
 * The Machines page's whole seam is ssh with `BatchMode=yes` (commands.ts): this server is a
 * process with no terminal, so an ssh that wanted a password would hang with nowhere to type.
 * That made "reach a fresh server" a manual job — write a host block, copy a key by hand, run
 * `ssh <alias>` once to accept the host key. This module does those three things from one
 * password, once:
 *
 *   1. Ask the machine for its host key, in-process (ssh2), and hand the fingerprint back so a
 *      person can check it against the server — the same "are you sure?" ssh itself asks.
 *   2. With the fingerprint confirmed, write a key pair made for this machine into `~/.ssh/`,
 *      sign in with the password again, and put the public key into `authorized_keys`.
 *   3. Record the host key in `known_hosts`, so the ssh binary every later step spawns already
 *      trusts it.
 *
 * The password is used twice and never written down. Everything after this is the ordinary
 * key path: `ssh <alias>` works, so install, connect and the config hand-over do.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import ssh2 from "ssh2";
import type { Client } from "ssh2";
import { renderHostBlock } from "./ssh-config.js";

// ssh2 is CommonJS, and Node's ESM loader does not expose all of its `module.exports` as named
// exports (`utils` is the one it misses), so the values come off the default export instead.
const { Client: SshClient, utils: ssh2Utils } = ssh2;

/** A target parsed out of an ssh command line or address. */
export interface PasswordTarget {
  host: string;
  port: number;
  /** Empty: ssh's own default (this account). */
  user: string;
}

const HOST_SHAPE = /^[A-Za-z0-9._-]+$/;
const USER_SHAPE = /^[A-Za-z0-9._-]+$/;

export type ParsedTarget = { ok: true; target: PasswordTarget } | { ok: false; why: string };

/**
 * The target a person pasted: `ssh root@203.0.113.5 -p 2222`, `root@203.0.113.5`, `ssh://…`,
 * or a bare host; `host:port` is accepted too, since that is how people write it. Anything
 * that would change what the command means and that this form cannot honour — a second
 * positional argument (a remote command), `-i`, `-J` — is refused rather than ignored.
 */
export function parseSshTarget(input: string): ParsedTarget {
  const text = input.trim();
  if (text === "") return { ok: false, why: "empty" };
  if (text.toLowerCase().startsWith("ssh://")) {
    try {
      const url = new URL(text);
      const host = url.hostname.replace(/^\[(.*)\]$/, "$1");
      const port = url.port === "" ? 22 : Number(url.port);
      const user = decodeURIComponent(url.username);
      return validTarget({ host, port, user });
    } catch {
      return { ok: false, why: "shape" };
    }
  }
  const words = text.split(/\s+/);
  if (words[0]?.toLowerCase() === "ssh") words.shift();
  let port = 22;
  let user = "";
  const rest: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (word === "-p" || word === "--port") {
      const value = words[++i];
      if (value === undefined || !/^\d+$/.test(value)) return { ok: false, why: "port" };
      port = Number(value);
      continue;
    }
    if (word.startsWith("-p") && /^-p\d+$/.test(word)) {
      port = Number(word.slice(2));
      continue;
    }
    if (word === "-l") {
      const value = words[++i];
      if (value === undefined) return { ok: false, why: "user" };
      user = value;
      continue;
    }
    if (word === "-4" || word === "-6" || word === "-q") continue;
    if (word.startsWith("-")) return { ok: false, why: word };
    rest.push(word);
  }
  if (rest.length === 0) return { ok: false, why: "empty" };
  if (rest.length > 1) return { ok: false, why: "command" };
  let address = rest[0]!;
  const at = address.lastIndexOf("@");
  if (at !== -1) {
    user = address.slice(0, at);
    address = address.slice(at + 1);
  }
  const bracketed = /^\[([^\]]+)\](?::(\d+))?$/.exec(address);
  const colon = bracketed === null ? /^([^:]+):(\d+)$/.exec(address) : null;
  if (bracketed !== null) {
    address = bracketed[1]!;
    if (bracketed[2] !== undefined) port = Number(bracketed[2]);
  } else if (colon !== null) {
    address = colon[1]!;
    port = Number(colon[2]);
  }
  return validTarget({ host: address, port, user });
}

function validTarget(target: PasswordTarget): ParsedTarget {
  if (!HOST_SHAPE.test(target.host)) return { ok: false, why: "host" };
  if (target.user !== "" && !USER_SHAPE.test(target.user)) return { ok: false, why: "user" };
  if (!Number.isInteger(target.port) || target.port < 1 || target.port > 65535) {
    return { ok: false, why: "port" };
  }
  return { ok: true, target };
}

/** `SHA256:…`, the form `ssh-keygen -l` prints and a person can compare with the server's. */
export function fingerprintOf(keyBlob: Buffer): string {
  return `SHA256:${createHash("sha256").update(keyBlob).digest("base64").replace(/=+$/, "")}`;
}

/** The key type a host-key blob declares (`ssh-ed25519`, `ecdsa-…`, `ssh-rsa`). */
export function keyTypeOf(keyBlob: Buffer): string {
  if (keyBlob.length < 4) return "";
  const length = keyBlob.readUInt32BE(0);
  return keyBlob.subarray(4, 4 + length).toString("utf8");
}

/** The name a `known_hosts` line starts with: the host, or `[host]:port` off port 22. */
export function knownHostsName(target: PasswordTarget): string {
  return target.port === 22 ? target.host : `[${target.host}]:${target.port}`;
}

/** The `known_hosts` line that makes the ssh binary trust this host on this port. */
export function knownHostsLine(target: PasswordTarget, keyBlob: Buffer): string {
  return `${knownHostsName(target)} ${keyTypeOf(keyBlob)} ${keyBlob.toString("base64")}`;
}

/** What a `known_hosts` file already says about this host: the key blobs, plain or hashed. */
export function knownKeysFor(text: string, target: PasswordTarget): Buffer[] {
  const name = knownHostsName(target);
  const bare = target.host;
  const out: Buffer[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    if (line.startsWith("|1|")) continue; // a hashed name cannot be matched without the salt hash
    const [first, type, blob] = line.split(/\s+/);
    if (first === undefined || type === undefined || blob === undefined) continue;
    if (first !== name && !(target.port === 22 && first === bare)) continue;
    try {
      out.push(Buffer.from(blob, "base64"));
    } catch {
      // A line this app cannot read is not a key it can compare.
    }
  }
  return out;
}

/** True when a known key for this host differs from the one the machine just presented. */
export function hostKeyChanged(text: string, target: PasswordTarget, keyBlob: Buffer): boolean {
  const known = knownKeysFor(text, target);
  return known.length > 0 && !known.some((k) => k.equals(keyBlob));
}

/** Appends a line unless the file already holds exactly it. */
export function appendKnownHosts(text: string, line: string): string {
  if (text.split("\n").some((l) => l.trim() === line)) return text;
  const lead = text === "" || text.endsWith("\n") ? "" : "\n";
  return `${text}${lead}${line}\n`;
}

/** `~/.ssh`, where ssh itself looks. */
export function sshDir(): string {
  return path.join(os.homedir(), ".ssh");
}

/** Where this machine's own key lives, written for ssh's `IdentityFile`. */
export function keyFileFor(alias: string): string {
  return `~/.ssh/adelie-${alias}.key`;
}

/** The key file on disk, expanded. */
export function keyPathFor(alias: string): string {
  return path.join(sshDir(), `adelie-${alias}.key`);
}

export interface MachineKey {
  privateKey: string;
  /** The one line that goes into `authorized_keys`. */
  publicKey: string;
}

/**
 * A fresh ed25519 pair, in the OpenSSH format both ssh2 and the ssh binary read.
 *
 * ssh2 1.17.0 — the latest release — builds that wire form by dropping every leading zero byte
 * of the DER public key (`keygen.js`, "Remove leading zero bytes"). The byte it means to drop is
 * the DER BitString's own "unused bits" count, but the 32-byte key may itself begin with a zero:
 * about one pair in 286 then comes back one byte short, and both ssh2 and the ssh binary refuse
 * it ("Malformed OpenSSH public key"). A key that cannot sign in is worse than one made twice,
 * and the malformation is cheap to spot, so generate again rather than hand out a key that only
 * fails later, at the login this flow exists to prove.
 *
 * `make` is the seam the unit tests take over to feed a malformed pair deterministically.
 */
export function generateEd25519Pair(
  make: () => { private: string; public: string } = () => ssh2Utils.generateKeyPairSync("ed25519"),
): { private: string; public: string } {
  for (let attempt = 0; attempt < 8; attempt++) {
    const pair = make();
    if (!(ssh2Utils.parseKey(pair.public) instanceof Error)) return pair;
  }
  throw new Error("could not generate an ed25519 key pair ssh accepts");
}

/** A fresh ed25519 pair, in the OpenSSH format both ssh2 and the ssh binary read. */
export function generateMachineKey(comment: string): MachineKey {
  const pair = generateEd25519Pair();
  return { privateKey: pair.private, publicKey: `${pair.public} ${comment}`.trim() };
}

/** Writes the key with the modes ssh insists on; on Windows also drops other accounts' access. */
export async function writeMachineKey(alias: string, key: MachineKey): Promise<string> {
  const dir = sshDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = keyPathFor(alias);
  fs.writeFileSync(file, key.privateKey.endsWith("\n") ? key.privateKey : `${key.privateKey}\n`, {
    mode: 0o600,
  });
  if (process.platform === "win32") {
    // Windows OpenSSH refuses a private key other accounts can read. The file inherits the
    // profile's ACL, which usually is right, but say so explicitly rather than hope.
    const who = os.userInfo().username;
    await new Promise<void>((resolve) => {
      execFile("icacls", [file, "/inheritance:r", "/grant:r", `${who}:R`], () => resolve());
    });
  }
  return file;
}

/** The ssh binary's own `known_hosts`, beside its config. */
export function knownHostsPath(): string {
  return path.join(sshDir(), "known_hosts");
}

export function readKnownHosts(): string {
  try {
    return fs.readFileSync(knownHostsPath(), "utf8");
  } catch {
    return "";
  }
}

export function writeKnownHosts(text: string): void {
  const dir = sshDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(knownHostsPath(), text, { mode: 0o600 });
}

/** One ssh2 connection's lifetimes are short here: connect, ask, close. */
const READY_TIMEOUT_MS = 20_000;

export interface ProbeResult {
  fingerprint: string;
  keyType: string;
  /** The host key as the machine sent it; kept in memory only for the next step. */
  keyBlob: Buffer;
}

/** Signs in with a password and reads the host key it presents. */
export function probeHost(target: PasswordTarget, password: string): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    let keyBlob: Buffer | null = null;
    const client = new SshClient();
    const done = (err?: Error) => {
      client.end();
      if (err) reject(err);
      else if (keyBlob === null) reject(new Error("the machine presented no host key"));
      else resolve({ fingerprint: fingerprintOf(keyBlob), keyType: keyTypeOf(keyBlob), keyBlob });
    };
    client.on("keyboard-interactive", (_n, _i, _l, prompts, finish) => {
      finish(prompts.map(() => password));
    });
    client.on("ready", () => done());
    client.on("error", (err) => done(err instanceof Error ? err : new Error(String(err))));
    client.connect({
      host: target.host,
      port: target.port,
      username: userOf(target),
      password,
      tryKeyboard: true,
      readyTimeout: READY_TIMEOUT_MS,
      hostVerifier: (key: Buffer) => {
        keyBlob = key;
        return true; // the person checks the fingerprint; this step only reads it
      },
    });
  });
}

/** Signs in with a password and puts `publicKey` into `authorized_keys`. */
export function installPublicKey(
  target: PasswordTarget,
  password: string,
  expectedFingerprint: string,
  publicKey: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const client = new SshClient();
    let settled = false;
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      client.end();
      reject(err);
    };
    client.on("keyboard-interactive", (_n, _i, _l, prompts, finish) => {
      finish(prompts.map(() => password));
    });
    client.on("error", (err) => fail(err instanceof Error ? err : new Error(String(err))));
    client.on("ready", () => {
      if (settled) return;
      settled = true;
      runOnce(client, authorizedKeysCommand(publicKey)).then(
        () => {
          client.end();
          resolve();
        },
        (err: Error) => {
          client.end();
          reject(err);
        },
      );
    });
    client.connect({
      host: target.host,
      port: target.port,
      username: userOf(target),
      password,
      tryKeyboard: true,
      readyTimeout: READY_TIMEOUT_MS,
      hostVerifier: (key: Buffer) => {
        const ok = fingerprintOf(key) === expectedFingerprint;
        if (!ok) fail(new Error("the machine's host key changed since it was checked"));
        return ok;
      },
    });
  });
}

/** Proves the key works before anything is written: signs in with it and runs `true`. */
export function verifyKeyLogin(target: PasswordTarget, privateKey: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const client = new SshClient();
    let settled = false;
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      client.end();
      reject(err);
    };
    client.on("error", (err) => fail(err instanceof Error ? err : new Error(String(err))));
    client.on("ready", () => {
      if (settled) return;
      settled = true;
      runOnce(client, "true").then(
        () => {
          client.end();
          resolve();
        },
        (err: Error) => {
          client.end();
          reject(err);
        },
      );
    });
    client.connect({
      host: target.host,
      port: target.port,
      username: userOf(target),
      privateKey,
      readyTimeout: READY_TIMEOUT_MS,
      hostVerifier: () => true, // checked against known_hosts by the ssh binary from now on
    });
  });
}

/** The account ssh would use: the one named, else this process's own user, as ssh does. */
function userOf(target: PasswordTarget): string {
  return target.user === "" ? os.userInfo().username : target.user;
}

/** Idempotent, POSIX only (the Machines page's connect path is POSIX only too). */
export function authorizedKeysCommand(publicKey: string): string {
  const quoted = `'${publicKey.replaceAll("'", `'\\''`)}'`;
  return [
    "mkdir -p ~/.ssh",
    "chmod 700 ~/.ssh",
    "touch ~/.ssh/authorized_keys",
    "chmod 600 ~/.ssh/authorized_keys",
    `grep -qxF -e ${quoted} ~/.ssh/authorized_keys || printf '%s\\n' ${quoted} >> ~/.ssh/authorized_keys`,
  ].join(" && ");
}

/** One command over an open ssh2 connection, answered whole. */
function runOnce(client: Client, command: string): Promise<void> {
  return new Promise((resolve, reject) => {
    client.exec(command, (err, stream) => {
      if (err) {
        reject(err);
        return;
      }
      let stderr = "";
      stream.on("data", () => undefined);
      stream.stderr.on("data", (chunk: Buffer) => {
        stderr += chunk.toString("utf8");
      });
      stream.on("close", (code: number | null) => {
        if (code === 0) resolve();
        else reject(new Error(stderr.trim() === "" ? `it exited ${code ?? "?"}` : stderr.trim()));
      });
    });
  });
}

/** Why a bootstrap did not finish, in words the page can show. */
export type BootstrapFailure =
  | { ok: false; why: "invalid"; detail: string }
  | { ok: false; why: "unreachable"; detail: string }
  | { ok: false; why: "fingerprint"; detail: string }
  | { ok: false; why: "key"; detail: string }
  | { ok: false; why: "config"; detail: string };

/**
 * The whole bootstrap after the password has been typed: confirm the host key is the one the
 * person saw, make and install a key for this machine, prove it works, record the host key and
 * append the host block. `appendHost` renders the block itself (the caller owns the config
 * file); nothing here knows about the Machines service.
 */
export async function bootstrapPasswordHost(opts: {
  command: string;
  password: string;
  fingerprint: string;
  alias: string;
  appendHost: (block: string) => void;
  at: Date;
}): Promise<{ ok: true; alias: string } | BootstrapFailure> {
  const parsed = parseSshTarget(opts.command);
  if (!parsed.ok) return { ok: false, why: "invalid", detail: parsed.why };
  const target = parsed.target;
  const known = readKnownHosts();
  let keyBlob: Buffer;
  try {
    const probe = await probeHost(target, opts.password);
    if (probe.fingerprint !== opts.fingerprint) {
      return {
        ok: false,
        why: "fingerprint",
        detail: "the machine's host key changed since it was checked",
      };
    }
    if (hostKeyChanged(known, target, probe.keyBlob)) {
      return {
        ok: false,
        why: "fingerprint",
        detail: "known_hosts already holds a different key for this host",
      };
    }
    keyBlob = probe.keyBlob;
  } catch (err) {
    return { ok: false, why: "unreachable", detail: reasonOf(err) };
  }
  const key = generateMachineKey(`adelie@${os.hostname()}`);
  try {
    await writeMachineKey(opts.alias, key);
    await installPublicKey(target, opts.password, opts.fingerprint, key.publicKey);
    await verifyKeyLogin(target, key.privateKey);
  } catch (err) {
    fs.rmSync(keyPathFor(opts.alias), { force: true });
    const said = reasonOf(err);
    return {
      ok: false,
      why: said.includes("host key changed") ? "fingerprint" : "key",
      detail: said,
    };
  }
  writeKnownHosts(appendKnownHosts(known, knownHostsLine(target, keyBlob)));
  try {
    opts.appendHost(
      renderHostBlock(
        {
          alias: opts.alias,
          hostName: target.host,
          ...(target.user === "" ? {} : { user: target.user }),
          ...(target.port === 22 ? {} : { port: target.port }),
          identityFile: keyFileFor(opts.alias),
        },
        opts.at,
      ),
    );
  } catch (err) {
    return { ok: false, why: "config", detail: reasonOf(err) };
  }
  return { ok: true, alias: opts.alias };
}

function reasonOf(err: unknown): string {
  const said = err instanceof Error ? err.message : String(err);
  return said.trim() === "" ? "the machine did not answer" : said.trim();
}

/** The alias a new host is filed under: the host itself, made one word, then numbered if taken. */
export function aliasFor(host: string, taken: readonly string[]): string {
  let base = host.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  if (base === "") base = "machine";
  if (!taken.includes(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.includes(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}
