/**
 * Signing in with a password once and leaving a key behind (machines/password-bootstrap.ts).
 *
 * A real ssh2 server stands in for a fresh Linux machine: password auth, and the commands the
 * bootstrap runs are executed against a temporary HOME. What a person's ssh binary would then
 * find is asserted as files: the key in `authorized_keys`, the host key in `known_hosts`, and
 * the host block appended to `~/.ssh/config`.
 *
 * Scenarios:
 * - The address forms a person pastes are read the way ssh reads them; a remote command or an
 *   option this form cannot honour is refused rather than dropped.
 * - The probe reports the host key's SHA256 fingerprint, the form `ssh-keygen -l` prints.
 * - With the fingerprint confirmed, a key is made and installed, ssh accepts it, and the host
 *   key and host block are recorded.
 * - A fingerprint that changed, or a different key already in known_hosts, is refused, and no
 *   key or block is left behind.
 * - A wrong password says so without echoing it.
 */
import { exec } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Server, utils } from "ssh2";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import * as bootstrap from "../src/machines/password-bootstrap.js";

// ssh2 1.17.0's ed25519 generator returns a malformed key about once in 286 (see
// generateEd25519Pair's comment), which would make this whole file flaky; take the module's own
// retrying generator, the same one the flow uses.
const HOST_KEY = bootstrap.generateEd25519Pair();

/** The wire form of a public key: what a host key blob is. */
function publicBlobOf(publicKey: string): Buffer {
  const parsed = utils.parseKey(publicKey);
  if (parsed instanceof Error) throw parsed;
  return Buffer.from(parsed.getPublicSSH());
}

const HOST_BLOB = publicBlobOf(HOST_KEY.public);

let home: string;
let port: number;
let server: Server;
let password = "s3cret-pw";
let authRounds: string[] = [];
/** The commands the bootstrap ran on the far side. */
let commands: string[] = [];
/** Set to make password auth fail, as a wrong password does. */
let refusePasswords = false;
/** Set to accept any public key (the one the bootstrap installed). */
let acceptPublicKey = true;
let savedHome: string | undefined;

/** A machine: password auth, then a shell that runs commands under the temporary HOME. */
async function startMachine(): Promise<void> {
  server = new Server({ hostKeys: [HOST_KEY.private] }, (client) => {
    client.on("authentication", (ctx) => {
      if (ctx.method === "password" && !refusePasswords && ctx.password === password) {
        authRounds.push("password");
        ctx.accept();
        return;
      }
      if (ctx.method === "publickey" && acceptPublicKey) {
        authRounds.push("publickey");
        ctx.accept();
        return;
      }
      ctx.reject(["password", "publickey"]);
    });
    client.on("ready", () => {
      client.on("session", (accept) => {
        const session = accept();
        session.on("exec", (acceptExec, _rejectExec, info) => {
          commands.push(info.command);
          const stream = acceptExec();
          exec(
            info.command,
            { env: { ...process.env, HOME: home, PATH: process.env.PATH ?? "" } },
            (err, stdout, stderr) => {
              stream.write(stdout ?? "");
              stream.stderr.write(stderr ?? "");
              stream.exit(err === null ? 0 : 1);
              stream.end();
            },
          );
        });
      });
    });
  });
  port = await new Promise<number>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve(typeof address === "object" && address !== null ? address.port : 0);
    });
  });
}

beforeEach(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), "adelie-bootstrap-"));
  savedHome = process.env.HOME;
  process.env.HOME = home;
  authRounds = [];
  commands = [];
  refusePasswords = false;
  acceptPublicKey = true;
  await startMachine();
});

afterEach(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  if (savedHome === undefined) delete process.env.HOME;
  else process.env.HOME = savedHome;
  fs.rmSync(home, { recursive: true, force: true });
});

const target = () => ({ host: "127.0.0.1", port, user: "deploy" });
const command = () => `ssh deploy@127.0.0.1 -p ${port}`;

describe("generating the key a machine will accept", () => {
  // A pair ssh2 1.17.0 actually returned: its DER public key began with a zero byte, its
  // "remove leading zero bytes" step ate that byte too, and the wire form came out one byte
  // short. Both ssh2 and ssh refuse it with "Malformed OpenSSH public key".
  const MALFORMED =
    "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAH8cNcGe+Xmb6PcRJAm6Hkx1g08eyskXCsirIYJfFOcQ=";

  it("regenerates instead of handing out a pair ssh cannot read", () => {
    const good = bootstrap.generateEd25519Pair();
    let calls = 0;
    const pair = bootstrap.generateEd25519Pair(() => {
      calls += 1;
      return calls === 1 ? { private: "unused", public: MALFORMED } : good;
    });
    expect(pair).toBe(good);
    expect(calls).toBe(2);
  });

  it("gives up rather than write a malformed key, even when every attempt is malformed", () => {
    expect(() =>
      bootstrap.generateEd25519Pair(() => ({ private: "unused", public: MALFORMED })),
    ).toThrow(/could not generate an ed25519/);
  });

  it("hands back a machine key ssh2 can read, however many tries it took", () => {
    const key = bootstrap.generateMachineKey("adelie@test");
    expect(utils.parseKey(key.publicKey) instanceof Error).toBe(false);
    expect(key.publicKey.endsWith(" adelie@test")).toBe(true);
  });
});

describe("reading the command a person pasted", () => {
  it("takes the forms people write, and reads the port, user and host ssh would", () => {
    const cases: Array<[string, { host: string; port: number; user: string }]> = [
      ["ssh deploy@10.0.0.5 -p 2222", { host: "10.0.0.5", port: 2222, user: "deploy" }],
      ["deploy@10.0.0.5", { host: "10.0.0.5", port: 22, user: "deploy" }],
      ["ssh -p 2200 root@build-box", { host: "build-box", port: 2200, user: "root" }],
      ["ssh -l deploy 10.0.0.5", { host: "10.0.0.5", port: 22, user: "deploy" }],
      ["10.0.0.5:2022", { host: "10.0.0.5", port: 2022, user: "" }],
      ["ssh://deploy@10.0.0.5:2022", { host: "10.0.0.5", port: 2022, user: "deploy" }],
      ["  10.0.0.5 ", { host: "10.0.0.5", port: 22, user: "" }],
    ];
    for (const [input, expected] of cases) {
      const parsed = bootstrap.parseSshTarget(input);
      expect(parsed.ok, input).toBe(true);
      if (parsed.ok) expect(parsed.target).toEqual(expected);
    }
  });

  it("refuses what it cannot honour instead of dropping it", () => {
    for (const input of [
      "",
      "ssh -i key 10.0.0.5",
      "ssh -J jump 10.0.0.5",
      "ssh 10.0.0.5 uptime",
    ]) {
      expect(bootstrap.parseSshTarget(input).ok, input).toBe(false);
    }
    expect(bootstrap.parseSshTarget("ssh -p 0 10.0.0.5").ok).toBe(false);
    expect(bootstrap.parseSshTarget("ssh -p 70000 10.0.0.5").ok).toBe(false);
  });
});

// The stand-in machine below runs the bootstrap's commands with the local shell. On Windows that
// is cmd.exe, which cannot run the POSIX lines the bootstrap sends a real machine (`mkdir -p`,
// `chmod`, a `grep … || printf …` chain), so the install step would fail there for a reason the
// product never meets. What that leaves unmeasured on Windows is listed in ci.yml's test-windows
// note; reading a pasted command still runs everywhere.
const posixMachine = process.platform === "win32" ? describe.skip : describe;

posixMachine("the bootstrap", () => {
  it("reports the fingerprint and then leaves a working key, known_hosts and a host block", async () => {
    const probe = await bootstrap.probeHost(target(), password);
    expect(probe.fingerprint).toBe(bootstrap.fingerprintOf(HOST_BLOB));
    expect(probe.fingerprint.startsWith("SHA256:")).toBe(true);
    expect(probe.keyType).toBe("ssh-ed25519");

    const blocks: string[] = [];
    const added = await bootstrap.bootstrapPasswordHost({
      command: command(),
      password,
      fingerprint: probe.fingerprint,
      alias: "build-box",
      appendHost: (block) => blocks.push(block),
      at: new Date("2026-12-06T12:00:00Z"),
    });
    expect(added).toEqual({ ok: true, alias: "build-box" });

    // The key that went over: one public line in authorized_keys, installed once.
    const keys = fs.readFileSync(path.join(home, ".ssh", "authorized_keys"), "utf8");
    const keyLine = keys.trim().split("\n");
    expect(keyLine).toHaveLength(1);
    expect(keyLine[0]!.startsWith("ssh-ed25519 ")).toBe(true);
    expect(fs.statSync(path.join(home, ".ssh", "adelie-build-box.key")).mode & 0o777).toBe(0o600);

    // The ssh binary every later step spawns now trusts the host on that port.
    const known = fs.readFileSync(path.join(home, ".ssh", "known_hosts"), "utf8");
    expect(known.trim()).toBe(bootstrap.knownHostsLine(target(), HOST_BLOB));

    // And the host block names the key and what ssh needs to reach it.
    expect(blocks).toHaveLength(1);
    const block = blocks[0]!;
    expect(block).toContain("Host build-box");
    expect(block).toContain("HostName 127.0.0.1");
    expect(block).toContain(`Port ${port}`);
    expect(block).toContain("User deploy");
    expect(block).toContain("IdentityFile ~/.ssh/adelie-build-box.key");

    // The new key really signed in: one query told the client to sign, and one login answered.
    expect(authRounds).toContain("publickey");
    expect(commands.some((c) => c.includes("authorized_keys"))).toBe(true);
  });

  it("refuses a host key that is not the one the person confirmed, and writes nothing", async () => {
    const blocks: string[] = [];
    const added = await bootstrap.bootstrapPasswordHost({
      command: command(),
      password,
      fingerprint: "SHA256:not-the-one",
      alias: "build-box",
      appendHost: (block) => blocks.push(block),
      at: new Date(),
    });
    expect(added).toEqual({
      ok: false,
      why: "fingerprint",
      detail: "the machine's host key changed since it was checked",
    });
    expect(blocks).toEqual([]);
    expect(fs.existsSync(path.join(home, ".ssh", "adelie-build-box.key"))).toBe(false);
    expect(fs.existsSync(path.join(home, ".ssh", "authorized_keys"))).toBe(false);
    expect(fs.existsSync(path.join(home, ".ssh", "known_hosts"))).toBe(false);
  });

  it("refuses when known_hosts already holds a different key for that host", async () => {
    const other = bootstrap.generateEd25519Pair();
    fs.mkdirSync(path.join(home, ".ssh"), { recursive: true, mode: 0o700 });
    const otherBlob = publicBlobOf(other.public);
    fs.writeFileSync(
      path.join(home, ".ssh", "known_hosts"),
      `${bootstrap.knownHostsLine(target(), otherBlob)}\n`,
      { mode: 0o600 },
    );
    const probe = await bootstrap.probeHost(target(), password);
    const blocks: string[] = [];
    const added = await bootstrap.bootstrapPasswordHost({
      command: command(),
      password,
      fingerprint: probe.fingerprint,
      alias: "build-box",
      appendHost: (block) => blocks.push(block),
      at: new Date(),
    });
    expect(added).toEqual({
      ok: false,
      why: "fingerprint",
      detail: "known_hosts already holds a different key for this host",
    });
    expect(blocks).toEqual([]);
    // The old line is the only one; nothing was appended beside it.
    expect(commands).toEqual([]);
  });

  it("says a wrong password, without echoing it", async () => {
    refusePasswords = true;
    let said = "";
    try {
      await bootstrap.probeHost(target(), "wrong-one");
    } catch (err) {
      said = err instanceof Error ? err.message : String(err);
    }
    expect(said).not.toBe("");
    expect(said).not.toContain("wrong-one");
  });

  it("keeps a key it cannot make work out of the ssh directory", async () => {
    acceptPublicKey = false; // the machine never accepts the key that was installed
    const probe = await bootstrap.probeHost(target(), password);
    const blocks: string[] = [];
    const added = await bootstrap.bootstrapPasswordHost({
      command: command(),
      password,
      fingerprint: probe.fingerprint,
      alias: "build-box",
      appendHost: (block) => blocks.push(block),
      at: new Date(),
    });
    expect(added.ok).toBe(false);
    if (!added.ok) expect(added.why).toBe("key");
    expect(blocks).toEqual([]);
    expect(fs.existsSync(path.join(home, ".ssh", "adelie-build-box.key"))).toBe(false);
  });
});
