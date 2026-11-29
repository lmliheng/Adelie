/**
 * The local channel, end to end: a fake bridge connects to the address the hub reports — a
 * Unix socket under the data root, the Windows named pipe elsewhere — reports itself and a
 * device, and then takes a command the service issued and answers it. Also pins what a
 * protocol mismatch and a disconnect do, and that a second connection under the same id
 * takes over the first without reading as a drop.
 */
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import {
  FrameReader,
  DEVICE_PROTOCOL_VERSION,
  encodeFrame,
  type AnyFrame,
  type BridgeDescriptor,
} from "@adelie/device";
import { openDatabase } from "../src/db/database.js";
import { DevicesRepo } from "../src/db/repos/devices.js";
import { BridgeHub } from "../src/devices/bridges.js";
import { DeviceAudit } from "../src/devices/audit.js";
import { DevicesService } from "../src/devices/service.js";
import { SnapshotStore } from "../src/devices/snapshot-store.js";

async function waitFor(check: () => boolean, what: string): Promise<void> {
  const deadline = Date.now() + 2000;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

class FakeBridge {
  readonly frames: AnyFrame[] = [];
  /** True once the socket is gone — the server destroys a replaced connection, this bird tells. */
  closed = false;
  private readonly reader = new FrameReader();
  private readonly socket: net.Socket;

  constructor(endpoint: string) {
    this.socket = net.connect(endpoint);
    this.socket.on("data", (chunk) => this.frames.push(...this.reader.push(chunk)));
    this.socket.on("close", () => {
      this.closed = true;
    });
  }

  send(frame: AnyFrame): void {
    this.socket.write(encodeFrame(frame));
  }

  /** Bytes the protocol cannot read — what a broken third-party adapter would send. */
  raw(text: string): void {
    this.socket.write(text);
  }

  close(): void {
    this.socket.destroy();
  }
}

const descriptor: BridgeDescriptor = {
  id: "bridge-test",
  name: "Test computer",
  kind: "desktop",
  version: "0.8.7",
  protocol: DEVICE_PROTOCOL_VERSION,
  capabilities: ["info:read", "apps:read", "shell:exec"],
  adapter: { id: "dev.adelie.adb", version: "0.8.7" },
};

describe("the local bridge channel", () => {
  let root: string;
  let db: DatabaseSync;
  let repo: DevicesRepo;
  let service: DevicesService;
  let hub: BridgeHub;
  let endpoint: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "adelie-bridge-"));
    db = openDatabase(path.join(root, "web.db"));
    repo = new DevicesRepo(db);
    service = new DevicesService(repo, new SnapshotStore(root), new DeviceAudit(repo), () => {});
    // No endpoint override: the hub is asked where it listens, so the test travels the same
    // rule every real bridge does — a Unix socket under the root, a named pipe on Windows
    // (a plain path there fails `net.listen` with EACCES).
    hub = new BridgeHub(repo, service, { root, installId: "test", log: () => {} });
    endpoint = hub.address();
    service.attachDispatcher(hub);
    hub.start();
  });

  afterEach(() => {
    hub.dispose();
    db.close();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("registers a bridge, its devices and their snapshots, then runs a command", async () => {
    const bridge = new FakeBridge(endpoint);
    bridge.send({ t: "hello", bridge: descriptor });
    await waitFor(() => bridge.frames.some((f) => f.t === "hello_ok"), "hello_ok");
    bridge.send({
      t: "devices",
      devices: [
        {
          id: "android-TEST1",
          kind: "android",
          name: "Pixel 8",
          serial: "TEST1",
          transport: "usb",
          platform: "Android 15",
          state: "online",
          capabilities: ["info:read", "apps:read", "shell:exec"],
        },
      ],
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices.length === 1,
      "device",
    );
    bridge.send({
      t: "snapshot",
      deviceId: "android-TEST1",
      snapshot: { static: { at: new Date().toISOString(), data: { model: "Pixel 8" } } },
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices[0]?.snapshot !== null,
      "snapshot",
    );

    // The write capability must be granted, and this command must carry the approval.
    service.setPermission("android-TEST1", "shell:exec", true, "admin", "p");
    const running = service.issue(
      "android-TEST1",
      { op: "shell.exec", args: { cmd: "getprop ro.product.model" }, approve: true },
      "admin",
      "p",
      { userId: "admin", isAdmin: true },
    );
    await waitFor(() => bridge.frames.some((f) => f.t === "command"), "command");
    const command = bridge.frames.find((f) => f.t === "command");
    if (command?.t !== "command") throw new Error("no command frame");
    bridge.send({
      t: "result",
      result: { id: command.command.id, ok: true, data: "Pixel 8" },
    });
    await expect(running).resolves.toMatchObject({ ok: true, data: "Pixel 8" });
    bridge.close();
  });

  it("lets a second connection under the same id take over, and its devices stay online", async () => {
    const first = new FakeBridge(endpoint);
    first.send({ t: "hello", bridge: descriptor });
    await waitFor(() => first.frames.some((f) => f.t === "hello_ok"), "hello_ok");
    first.send({
      t: "devices",
      devices: [
        {
          id: "android-TEST4",
          kind: "android",
          name: "Pixel",
          serial: "TEST4",
          transport: "usb",
          platform: null,
          state: "online",
          capabilities: ["info:read", "shell:exec"],
        },
      ],
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices.length === 1,
      "device",
    );

    // A command the first connection has taken but not answered. It settles at the takeover:
    // leaving this caller waiting out the 30 s ceiling would be worse than telling it why.
    // The handlers go on now — the takeover rejects this promise in a later tick, and a bare
    // rejection would surface as an unhandled one before the assertion below gets to it.
    service.setPermission("android-TEST4", "shell:exec", true, "admin", "p");
    const inFlight = service
      .issue("android-TEST4", { op: "shell.exec", approve: true }, "admin", "p", {
        userId: "admin",
        isAdmin: true,
      })
      .then(
        () => ({ ok: true }),
        (err: { code?: string }) => ({ code: err.code }),
      );
    await waitFor(() => first.frames.some((f) => f.t === "command"), "command");

    // The same bridge id arrives on a second socket while the first is still open — a bridge
    // that restarted before the old socket was reaped, or two copies of one. The newer one wins.
    const second = new FakeBridge(endpoint);
    second.send({ t: "hello", bridge: descriptor });
    await waitFor(() => second.frames.some((f) => f.t === "hello_ok"), "the second hello_ok");

    expect(await inFlight).toEqual({ code: "bridge_replaced" });
    await waitFor(() => first.closed, "the replaced socket to close");
    expect(hub.isOnline(descriptor.id)).toBe(true);

    // A takeover is not a drop. The close of the replaced socket lands after the map already
    // points at the new connection, so nothing marks the phone offline and the trail gets no
    // `bridge_lost`; the device the new connection reports stays as it was.
    await new Promise((r) => setTimeout(r, 50));
    expect(service.list("p", { userId: "a", isAdmin: true }).devices[0]?.state).toBe("online");
    expect(repo.listEvents("android-TEST4", 20).map((row) => row.action)).not.toContain(
      "bridge_lost",
    );
    second.close();
  });

  it("pushes a revoked capability to the bridge before the next command", async () => {
    const bridge = new FakeBridge(endpoint);
    bridge.send({ t: "hello", bridge: descriptor });
    await waitFor(() => bridge.frames.some((f) => f.t === "hello_ok"), "hello_ok");
    bridge.send({
      t: "devices",
      devices: [
        {
          id: "android-TEST2",
          kind: "android",
          name: "Pixel",
          serial: "TEST2",
          transport: "usb",
          platform: null,
          state: "online",
          capabilities: ["info:read", "shell:exec"],
        },
      ],
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices.length === 1,
      "device",
    );
    service.setPermission("android-TEST2", "shell:exec", true, "admin", "p");
    service.setPermission("android-TEST2", "shell:exec", false, "admin", "p");
    await waitFor(
      () => bridge.frames.filter((f) => f.t === "permissions").length === 2,
      "permissions",
    );
    const pushed = bridge.frames.filter((f) => f.t === "permissions").at(-1);
    expect(pushed).toMatchObject({
      deviceId: "android-TEST2",
      permissions: { "shell:exec": false },
    });
    await expect(
      service.issue("android-TEST2", { op: "shell.exec", approve: true }, "admin", "p", {
        userId: "admin",
        isAdmin: true,
      }),
    ).rejects.toMatchObject({ code: "capability_denied" });
    bridge.close();
  });

  it("answers a command the hub settles on shutdown with 503, not a server fault", async () => {
    const bridge = new FakeBridge(endpoint);
    bridge.send({ t: "hello", bridge: descriptor });
    await waitFor(() => bridge.frames.some((f) => f.t === "hello_ok"), "hello_ok");
    bridge.send({
      t: "devices",
      devices: [
        {
          id: "android-TEST6",
          kind: "android",
          name: "Pixel",
          serial: "TEST6",
          transport: "usb",
          platform: null,
          state: "online",
          capabilities: ["info:read", "shell:exec"],
        },
      ],
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices.length === 1,
      "device",
    );

    service.setPermission("android-TEST6", "shell:exec", true, "admin", "p");
    const inFlight = service
      .issue("android-TEST6", { op: "shell.exec", approve: true }, "admin", "p", {
        userId: "admin",
        isAdmin: true,
      })
      .then(
        () => ({ ok: true }),
        (err: { code?: string; status?: number }) => ({ code: err.code, status: err.status }),
      );
    await waitFor(() => bridge.frames.some((f) => f.t === "command"), "command");

    // Shutting the hub down settles whatever it still holds. The bridge is not at fault and the
    // channel returns with the next start, so this reads as "temporarily unavailable" — telling
    // the caller to retry later — rather than as a 500, the server's own bug.
    hub.dispose();
    expect(await inFlight).toEqual({ code: "bridge_gone", status: 503 });
    bridge.close();
  });

  it("settles a command in flight as bad_frame when the bridge sends bytes it cannot read", async () => {
    const bridge = new FakeBridge(endpoint);
    bridge.send({ t: "hello", bridge: descriptor });
    await waitFor(() => bridge.frames.some((f) => f.t === "hello_ok"), "hello_ok");
    bridge.send({
      t: "devices",
      devices: [
        {
          id: "android-TEST7",
          kind: "android",
          name: "Pixel",
          serial: "TEST7",
          transport: "usb",
          platform: null,
          state: "online",
          capabilities: ["info:read", "shell:exec"],
        },
      ],
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices.length === 1,
      "device",
    );

    service.setPermission("android-TEST7", "shell:exec", true, "admin", "p");
    const inFlight = service
      .issue("android-TEST7", { op: "shell.exec", approve: true }, "admin", "p", {
        userId: "admin",
        isAdmin: true,
      })
      .then(
        () => ({ ok: true }),
        (err: { code?: string; status?: number }) => ({ code: err.code, status: err.status }),
      );
    await waitFor(() => bridge.frames.some((f) => f.t === "command"), "command");

    // Not JSON at all: the reader refuses the line and the hub hangs up. Without settling the
    // command first, the close would blame `bridge_offline` on the phone — a 409 that tells the
    // caller to retry a bridge which is simply broken. A bad gateway names the real culprit.
    bridge.raw("this is not a frame\n");
    expect(await inFlight).toEqual({ code: "bad_frame", status: 502 });
    await waitFor(() => !hub.isOnline(descriptor.id), "the broken bridge to go");
  });

  it("keeps the answer that arrived in the same chunk as the bytes it cannot read", async () => {
    const bridge = new FakeBridge(endpoint);
    bridge.send({ t: "hello", bridge: descriptor });
    await waitFor(() => bridge.frames.some((f) => f.t === "hello_ok"), "hello_ok");
    bridge.send({
      t: "devices",
      devices: [
        {
          id: "android-TEST8",
          kind: "android",
          name: "Pixel",
          serial: "TEST8",
          transport: "usb",
          platform: null,
          state: "online",
          capabilities: ["info:read", "shell:exec"],
        },
      ],
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices.length === 1,
      "device",
    );

    service.setPermission("android-TEST8", "shell:exec", true, "admin", "p");
    const inFlight = service
      .issue("android-TEST8", { op: "shell.exec", approve: true }, "admin", "p", {
        userId: "admin",
        isAdmin: true,
      })
      .then(
        () => ({ ok: true }),
        (err: { code?: string; status?: number }) => ({ code: err.code, status: err.status }),
      );
    await waitFor(() => bridge.frames.some((f) => f.t === "command"), "command");
    const command = bridge.frames.find((f) => f.t === "command") as {
      command: { id: string };
    };

    // One write, so the reply and the garbage usually land in one chunk: the phone answered,
    // and the bridge then went wrong. Reading the chunk line by line must not throw away that
    // answer — the command was settled, not failed.
    bridge.raw(
      encodeFrame({ t: "result", result: { id: command.command.id, ok: true, data: "hi" } }) +
        "this is not a frame\n",
    );
    expect(await inFlight).toEqual({ ok: true });
    await waitFor(() => !hub.isOnline(descriptor.id), "the broken bridge to go");
  });

  it("refuses a bridge that speaks another protocol instead of half-working", async () => {
    const bridge = new FakeBridge(endpoint);
    bridge.send({ t: "hello", bridge: { ...descriptor, protocol: 999 } });
    await waitFor(
      () => bridge.frames.some((f) => f.t === "log") && hub.isOnline(descriptor.id) === false,
      "refusal",
    );
    expect(hub.isOnline(descriptor.id)).toBe(false);
    bridge.close();
  });

  it("marks its devices offline and leaves no socket behind when the bridge disconnects", async () => {
    const bridge = new FakeBridge(endpoint);
    bridge.send({ t: "hello", bridge: descriptor });
    await waitFor(() => bridge.frames.some((f) => f.t === "hello_ok"), "hello_ok");
    bridge.send({
      t: "devices",
      devices: [
        {
          id: "android-TEST3",
          kind: "android",
          name: "Pixel",
          serial: "TEST3",
          transport: "wifi",
          platform: null,
          state: "online",
          capabilities: ["info:read"],
        },
      ],
    });
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices.length === 1,
      "device",
    );
    bridge.close();
    await waitFor(
      () => service.list("p", { userId: "a", isAdmin: true }).devices[0]?.state === "offline",
      "offline",
    );
    hub.dispose();
    // POSIX unlinks the socket file on close, and a stale one would make the next start fail;
    // a named pipe has no file to leave behind (the pipe itself goes with its handle).
    if (process.platform !== "win32") expect(fs.existsSync(endpoint)).toBe(false);
  });
});
