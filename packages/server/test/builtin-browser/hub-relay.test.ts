/**
 * A machine's browser, served by the hub that hosts one.
 *
 * The machine here is an ordinary server with no shell: its browser routes queue what they
 * are asked (hub-link.ts) and wait. The hub is the same browser the desktop app runs, behind
 * machineBrowserApp (relay.ts). The test plays the transport between them — one poll, one
 * execution, one answer — because that is exactly what the ssh channel carries.
 *
 * Also covered: the hub's own relay loop (machine-relay.ts) against a fake machine API, and
 * the refusal of anything outside the browser's routes.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  BuiltinBrowserServerEvent,
  BuiltinBrowserStatus,
  BuiltinBrowserTab,
} from "../../src/api/types.js";
import type { AppEnv } from "../../src/auth/middleware.js";
import type { UserRow } from "../../src/db/repos/users.js";
import { handleError } from "../../src/http/errors.js";
import { HubLink } from "../../src/builtin-browser/hub-link.js";
import type {
  HubBrowserRequest,
  HubBrowserResponse,
} from "../../src/builtin-browser/hub-protocol.js";
import { machineBrowserScope } from "../../src/builtin-browser/hub-protocol.js";
import { MachineBrowserRelays } from "../../src/builtin-browser/machine-relay.js";
import { machineBrowserApp, rewriteForMachine } from "../../src/builtin-browser/relay.js";
import { builtinBrowserRoutes } from "../../src/builtin-browser/routes.js";
import { BuiltinBrowser } from "../../src/builtin-browser/service.js";
import { FakeShell, tab } from "./fake-shell.js";

const FAST = {
  // 2 s, not 50 ms: the fake shell answers `hello` asynchronously (setImmediate), and this
  // deadline is real time, so 50 ms let a loaded run time out a shell that was answering.
  // Production allows 3 s (DEFAULT_SHELL_LINK_TIMING).
  helloTimeoutMs: 2_000,
  helloRetryMs: 60_000,
  settleMs: 0,
  reloadWaitMs: 200,
  loadWaitMs: 500,
  popupClaimMs: 200,
  clickGapMs: 0,
  openClaimMs: 300,
  closeWaitMs: 200,
  publishDelayMs: 0,
};

const MACHINE = "m1abc";

let root: string;
const browsers: BuiltinBrowser[] = [];
beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "penguin-bb-hub-"));
});
afterEach(async () => {
  for (const browser of browsers.splice(0)) {
    browser.dispose();
    await browser.history.flush();
  }
  await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

interface Harness {
  shell: FakeShell | null;
  browser: BuiltinBrowser;
  events: BuiltinBrowserServerEvent[];
  app: Hono<AppEnv>;
  call(method: string, url: string, body?: unknown): Promise<Response>;
}

function browserWith(shell: FakeShell | null, events: BuiltinBrowserServerEvent[]): BuiltinBrowser {
  const browser = new BuiltinBrowser({
    port: shell?.port ?? null,
    root,
    publish: (event) => events.push(event),
    log: () => {},
    sleep: async () => {},
    timing: FAST,
  });
  browsers.push(browser);
  return browser;
}

/** The hub: the desktop app's own browser, behind the admin identity its relayed requests act as. */
function mountHub(): Harness {
  const shell = new FakeShell();
  const events: BuiltinBrowserServerEvent[] = [];
  const browser = browserWith(shell, events);
  const app = machineBrowserApp(browser);
  return {
    shell,
    browser,
    events,
    app,
    call: async (method, url, body) =>
      app.request(`/api/builtin-browser${url}`, {
        method,
        headers: body !== undefined ? { "content-type": "application/json" } : {},
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      }),
  };
}

/** The machine: no shell, its browser routes handed the hub link. */
function mountMachine(): Harness & { link: HubLink } {
  const events: BuiltinBrowserServerEvent[] = [];
  const browser = browserWith(null, events);
  const link = new HubLink();
  const app = new Hono<AppEnv>();
  app.onError((err, c) => handleError(err, c));
  app.use("*", async (c, next) => {
    c.set("user", { userId: "admin", isAdmin: true } as UserRow);
    c.set("sessionVia", "desktop");
    await next();
  });
  app.route("/api/builtin-browser", builtinBrowserRoutes(browser, link));
  return {
    shell: null,
    browser,
    events,
    link,
    app,
    call: async (method, url, body) =>
      app.request(`/api/builtin-browser${url}`, {
        method,
        headers: body !== undefined ? { "content-type": "application/json" } : {},
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      }),
  };
}

/** One trip through the ssh channel: poll, execute on the hub, leave the answers. */
async function relayOnce(machine: Harness, hub: Harness, machineId: string): Promise<number> {
  const polled = await machine.call("GET", "/hub/queue?wait=0");
  const { requests } = (await polled.json()) as { requests: HubBrowserRequest[] };
  const responses: HubBrowserResponse[] = [];
  for (const request of requests) {
    const pathname = new URL(request.path, "http://hub.internal").pathname;
    const incoming = new Request(`http://hub.internal${request.path}`, {
      method: request.method,
      headers: request.body === null ? {} : { "content-type": "application/json" },
      ...(request.body === null ? {} : { body: request.body }),
    });
    const rewritten = await rewriteForMachine(incoming, machineId, pathname);
    const answer = await hub.app.fetch(rewritten);
    const body = await answer.text();
    const headers: Record<string, string> = {};
    answer.headers.forEach((value, name) => {
      headers[name] = value;
    });
    responses.push({ id: request.id, status: answer.status, headers, body });
  }
  await machine.call("POST", "/hub/results", { responses });
  return requests.length;
}

const json = async <T>(res: Response): Promise<T> => (await res.json()) as T;

async function until(ready: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (ready()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error(`timed out waiting for ${what}`);
}

describe("a machine's browser, on the hub", () => {
  it("opens the page in the person's browser, in the machine's own scope", async () => {
    const hub = mountHub();
    const machine = mountMachine();
    hub.shell!.cdp = () => ({});

    // The channel, in the background: the hub's execution of the open blocks until the
    // window claims the page, exactly as it does on a desktop. It runs first because the
    // machine only trusts a hub it has heard from.
    let relaying = true;
    const channel = (async () => {
      while (relaying) await relayOnce(machine, hub, MACHINE);
    })();
    try {
      await until(() => machine.link.connected(), "the first poll");

      const opening = machine.call("POST", "/tabs", {
        url: "example.test/start",
        sessionId: "session-abc",
      });
      await until(
        () => hub.events.some((event) => event.type === "builtin_browser_open"),
        "the open event",
      );
      const open = hub.events.find((event) => event.type === "builtin_browser_open");
      if (open?.type !== "builtin_browser_open") throw new Error("no open event");
      expect(open.sessionId).toBe(`machine-${MACHINE}-session-abc`);
      expect(open.url).toBe("https://example.test/start");

      hub.shell!.partition = `persist:penguin-browser:machine-${MACHINE}-session-abc`;
      hub.shell!.show(tab(21, { url: "https://example.test/start", title: "Start" }));
      const claim = await hub.call("POST", "/tabs/claim", { requestId: open.requestId, tabId: 21 });
      expect(claim.status).toBe(204);

      const answer = await opening;
      expect(answer.status).toBe(200);
      expect((await json<{ tab: BuiltinBrowserTab }>(answer)).tab).toMatchObject({
        id: 21,
        title: "Start",
      });
      // The page is the machine conversation's, on the hub's own browser.
      expect(hub.browser.registry(`machine-${MACHINE}-session-abc`).activeTabId).toBe(21);
      // And it is not in this hub's own default scope.
      expect(hub.browser.registry("").list()).toEqual([]);

      // The scope travels in a query as well: the machine asks for its conversation's
      // tabs, and the hub must answer from the qualified registry, not the raw id.
      const status = await json<BuiltinBrowserStatus>(
        await machine.call("GET", "/status?sessionId=session-abc"),
      );
      expect(status.tabs.map((t) => t.id)).toEqual([21]);
    } finally {
      relaying = false;
      await channel;
    }
  });

  it("answers as the browser would when no hub is attached", async () => {
    const machine = mountMachine();
    const status = await json<BuiltinBrowserStatus>(await machine.call("GET", "/status"));
    expect(status).toMatchObject({ available: false, reason: "not_desktop" });
    const scan = await machine.call("POST", "/tabs/active/scan", {});
    expect(scan.status).toBe(503);
  });

  it("does not take part in the channel when it hosts its own browser", async () => {
    const events: BuiltinBrowserServerEvent[] = [];
    const shell = new FakeShell();
    const browser = browserWith(shell, events);
    const link = new HubLink();
    const app = new Hono<AppEnv>();
    app.onError((err, c) => handleError(err, c));
    app.use("*", async (c, next) => {
      c.set("user", { userId: "admin", isAdmin: true } as UserRow);
      c.set("sessionVia", "desktop");
      await next();
    });
    app.route("/api/builtin-browser", builtinBrowserRoutes(browser, link));
    const res = await app.request("/api/builtin-browser/hub/queue?wait=0");
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("browser_local");
  });

  it("qualifies the scope so two machines' conversations never meet", () => {
    expect(machineBrowserScope("m1", "session-a")).toBe("machine-m1-session-a");
    expect(machineBrowserScope("m2", "session-a")).not.toBe(machineBrowserScope("m1", "session-a"));
    // An id the partition alphabet cannot carry is folded, never truncated away from the session.
    const odd = machineBrowserScope("ssh:nas", "session/a");
    expect(odd).toBe("machine-ssh-nas-session-a");
    const long = machineBrowserScope("m".repeat(120), "session-b");
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long.endsWith("session-b")).toBe(true);
  });
});

describe("the hub's relay loop", () => {
  it("refuses a path outside the browser's routes, and answers the rest", async () => {
    const hub = mountHub();
    hub.shell!.cdp = () => ({});
    const seen: Array<{ path: string; responses: HubBrowserResponse[] }> = [];
    let first = true;
    const fake = http.createServer((req, res) => {
      if (req.url?.startsWith("/api/builtin-browser/hub/queue") === true) {
        res.setHeader("content-type", "application/json");
        res.end(
          JSON.stringify({
            requests: first
              ? [
                  { id: "1", method: "GET", path: "/api/me", body: null },
                  { id: "2", method: "GET", path: "/api/builtin-browser/status", body: null },
                ]
              : [],
          }),
        );
        first = false;
        return;
      }
      if (req.url === "/api/builtin-browser/hub/results" && req.method === "POST") {
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => {
          seen.push({
            path: req.url ?? "",
            responses: (
              JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
                responses: HubBrowserResponse[];
              }
            ).responses,
          });
          res.end("{}");
        });
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    await new Promise<void>((resolve) => fake.listen(0, "127.0.0.1", resolve));
    const port = (fake.address() as AddressInfo).port;
    const relays = new MachineBrowserRelays({
      browser: hub.browser,
      machines: {
        connectedMachines: () => [MACHINE],
        proxyTarget: async () => ({
          agent: new http.Agent({ keepAlive: false }),
          port,
          cookie: "c",
        }),
      },
      log: () => {},
      app: hub.app,
      sweepMs: 5,
    });
    relays.start();
    try {
      await until(() => seen.length > 0, "the answers");
    } finally {
      relays.stop();
      await new Promise<void>((resolve) => fake.close(() => resolve()));
    }
    const responses = seen[0]!.responses;
    const refused = responses.find((response) => response.id === "1")!;
    expect(refused.status).toBe(400);
    expect(JSON.parse(refused.body)).toMatchObject({ error: { code: "browser_route_required" } });
    const answered = responses.find((response) => response.id === "2")!;
    expect(answered.status).toBe(200);
    expect((JSON.parse(answered.body) as BuiltinBrowserStatus).available).toBe(true);
  });
});
