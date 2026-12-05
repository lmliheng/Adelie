/**
 * The host block the Machines page appends to `~/.ssh/config`: what is refused before any
 * write, and the exact lines that are written. Strictness is the point — the block joins a
 * file a person edits by hand, so a glob in the alias or a `#` in a value would quietly
 * change what ssh reads.
 */
import { describe, expect, it } from "vitest";
import { scpArgs, sessionArgs, sshArgs } from "../src/machines/commands.js";
import {
  findHostBlock,
  renderHostBlock,
  replaceHostBlock,
  validateHostEntry,
} from "../src/machines/ssh-config.js";

const AT = new Date("2026-09-05T12:00:00.000Z");

describe("validateHostEntry", () => {
  it("wants an alias and an address", () => {
    expect(validateHostEntry({ alias: "", hostName: "10.0.0.2" })).toEqual({
      field: "alias",
      why: "required",
    });
    expect(validateHostEntry({ alias: "nas", hostName: " " })).toEqual({
      field: "hostName",
      why: "required",
    });
  });

  it("refuses an alias that would be a pattern or would not survive as one word", () => {
    expect(validateHostEntry({ alias: "gpu-*", hostName: "h" })).toEqual({
      field: "alias",
      why: "invalid",
    });
    expect(validateHostEntry({ alias: "build box", hostName: "h" })).toEqual({
      field: "alias",
      why: "invalid",
    });
    expect(validateHostEntry({ alias: "nas#1", hostName: "h" })).toEqual({
      field: "alias",
      why: "invalid",
    });
  });

  it("checks the optional fields only when given", () => {
    expect(
      validateHostEntry({ alias: "nas", hostName: "h", user: "", identityFile: "" }),
    ).toBeNull();
    expect(validateHostEntry({ alias: "nas", hostName: "h", user: "a b" })).toEqual({
      field: "user",
      why: "invalid",
    });
    expect(validateHostEntry({ alias: "nas", hostName: "h", port: 0 })).toEqual({
      field: "port",
      why: "invalid",
    });
    expect(validateHostEntry({ alias: "nas", hostName: "h", port: 22.5 })).toEqual({
      field: "port",
      why: "invalid",
    });
    expect(validateHostEntry({ alias: "nas", hostName: "h", port: 65535 })).toBeNull();
    expect(validateHostEntry({ alias: "nas", hostName: "h", identityFile: "~/my key" })).toEqual({
      field: "identityFile",
      why: "invalid",
    });
  });
});

describe("renderHostBlock", () => {
  it("writes the lines ssh reads, led by who wrote them and when, and nothing blank", () => {
    expect(renderHostBlock({ alias: "nas", hostName: "10.0.0.2" }, AT)).toBe(
      ["# Added by Adelie on 2026-09-05T12:00:00.000Z", "Host nas", "  HostName 10.0.0.2", ""].join(
        "\n",
      ),
    );
  });

  it("carries every option that was given, trimmed", () => {
    expect(
      renderHostBlock(
        {
          alias: " build-box ",
          hostName: "box.example.net",
          user: "deploy",
          port: 2222,
          identityFile: "~/.ssh/id_ed25519",
        },
        AT,
      ),
    ).toBe(
      [
        "# Added by Adelie on 2026-09-05T12:00:00.000Z",
        "Host build-box",
        "  HostName box.example.net",
        "  User deploy",
        "  Port 2222",
        "  IdentityFile ~/.ssh/id_ed25519",
        "",
      ].join("\n"),
    );
  });
});

const CONFIG = [
  "Host *",
  "  ServerAliveInterval 30",
  "",
  "Host nas gpu-1",
  "  HostName 10.0.0.2",
  "",
  "# Added by Adelie on 2026-09-05T12:00:00.000Z",
  "Host orchid-2",
  "  HostName 10.0.0.9",
  "  User k",
  "  Port 2222",
  "",
  "",
  "Host lab",
  "  HostName lab.example.net",
  "  ProxyJump bastion",
].join("\n");

describe("findHostBlock", () => {
  it("reads back a block this app wrote, marker included, trailing blanks excluded", () => {
    expect(findHostBlock(CONFIG, "orchid-2")).toEqual({
      start: 6,
      end: 11,
      ours: true,
      entry: { alias: "orchid-2", hostName: "10.0.0.9", user: "k", port: 2222 },
    });
  });

  it("finds a hand-written block but says it is not ours", () => {
    expect(findHostBlock(CONFIG, "lab")).toEqual({
      start: 13,
      end: 16,
      ours: false,
      entry: { alias: "lab", hostName: "lab.example.net" },
    });
  });

  it("does not match a line declaring several aliases, or an alias that is not there", () => {
    expect(findHostBlock(CONFIG, "nas")).toBeNull();
    expect(findHostBlock(CONFIG, "nope")).toBeNull();
  });
});

describe("replaceHostBlock", () => {
  it("swaps the block's lines for the new ones and leaves the rest of the file alone", () => {
    const found = findHostBlock(CONFIG, "orchid-2")!;
    const block = renderHostBlock(
      { alias: "orchid-2", hostName: "10.0.0.10", port: 22 },
      new Date("2026-09-06T00:00:00.000Z"),
    );
    const next = replaceHostBlock(CONFIG, found, block);
    expect(next.split("\n").slice(6, 11)).toEqual([
      "# Added by Adelie on 2026-09-06T00:00:00.000Z",
      "Host orchid-2",
      "  HostName 10.0.0.10",
      "  Port 22",
      "",
    ]);
    expect(next.split("\n").slice(0, 6)).toEqual(CONFIG.split("\n").slice(0, 6));
    expect(next.endsWith("  ProxyJump bastion")).toBe(true);
    expect(findHostBlock(next, "orchid-2")?.entry).toEqual({
      alias: "orchid-2",
      hostName: "10.0.0.10",
      port: 22,
    });
  });
});

describe("validateHostEntry: values ssh would read as an option or split", () => {
  const host = { alias: "build-box", hostName: "build-box.example.net", user: "build-user" };

  it("accepts what ssh itself accepts: plus signs, non-ASCII, IPv6, domain users, expandable paths", () => {
    for (const override of [
      { alias: "build+lab" },
      { alias: "café" },
      { alias: "cafe\u0301" },
      { alias: "किरण" },
      { hostName: "::1" },
      { hostName: "2001:db8::1" },
      { user: "team@build-box" },
      { user: "DOMAIN\\alice" },
      { identityFile: "~/.ssh/id_ed25519" },
      { identityFile: "${HOME}/.ssh/id_ed25519" },
      { identityFile: "C:\\Users\\alice\\.ssh\\id_ed25519" },
    ]) {
      expect(validateHostEntry({ ...host, ...override }), JSON.stringify(override)).toBeNull();
    }
  });

  it("refuses leading dashes, percent expansion, colons in aliases, and shell metacharacters", () => {
    const cases: Array<[keyof typeof host | "identityFile", string[]]> = [
      ["alias", ["=", "team@build-box", "foo/bar", "build:box", "-dash"]],
      [
        "hostName",
        [
          "*",
          "{a,b}",
          "fe80::1%eth0",
          "host%h",
          "host%%",
          "-dash",
          "build\\box",
          'a"b',
          "a;b",
          "a$b",
        ],
      ],
      ["user", ["*", "{a,b}", "-dash", "-oProxyCommand=id", "alice;id", "\\alice", "a'b", "a`b"]],
      [
        "identityFile",
        ["=key", "key file", "key\nfile", "key\0file", "key#file", 'key"file', "key'file"],
      ],
    ];
    for (const [field, values] of cases) {
      for (const value of values) {
        expect(
          validateHostEntry({ ...host, [field]: value }),
          `${field}=${JSON.stringify(value)}`,
        ).toEqual({ field, why: "invalid" });
      }
    }
  });
});

describe("ssh/scp/session arguments", () => {
  it("ends option parsing with -- before the destination", () => {
    const target = { alias: "build-box", user: "build-user" };
    expect(sshArgs(target, "true").slice(-3)).toEqual(["--", "build-box", "true"]);
    expect(scpArgs(target, ["/tmp/local"], "/tmp/remote").slice(-3)).toEqual([
      "--",
      "/tmp/local",
      "build-box:/tmp/remote",
    ]);
    expect(sessionArgs(target, 49152).slice(-3)).toEqual(["--", "build-box", "sh"]);
  });
});
