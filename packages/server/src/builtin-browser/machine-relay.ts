/**
 * The hub's side of its machines' browser: the requests a machine queued, executed in the
 * person's own browser here.
 *
 * A machine runs a plain server with no browser of its own (a conversation can live there;
 * the window hosting one is here). Its browser routes therefore queue what they are asked
 * (hub-link.ts) and wait. This class asks for that queue over the connection this server
 * already holds to the machine — a long poll through the held ssh session, the same dial the
 * machine proxy makes — executes each request in the built-in browser, and leaves the
 * answers back there.
 *
 * WHAT A MACHINE MAY ASK. Only paths under the built-in browser's prefix, and only for
 * pages in its own conversations: the machine's session id is qualified with the machine's
 * own id (hub-protocol.ts), so a machine cannot name a conversation of this hub's, and two
 * machines' conversations stay apart. Raw CDP, cookie and store commands are the browser's
 * own rules, unchanged — the machine reaches the same routes anyone here does.
 *
 * ONE LOOP PER CONNECTED MACHINE, swept every few seconds. A machine that disconnects or
 * stops answering ends its loop; the sweep starts it again when the machine is back.
 */
import http from "node:http";
import type { AppEnv } from "../auth/middleware.js";
import type { Hono } from "hono";
import {
  BUILTIN_BROWSER_PREFIX,
  HUB_POLL_HOLD_MS,
  HUB_QUEUE_PATH,
  HUB_RESULTS_PATH,
  type HubBrowserRequest,
  type HubBrowserResponse,
} from "./hub-protocol.js";
import { rewriteForMachine } from "./relay.js";
import type { BuiltinBrowser } from "./service.js";

/** What the relay needs of the machines service. */
export interface RelayMachines {
  /** The machines whose connection is held right now. */
  connectedMachines(): string[];
  /** How to reach one machine's API, or null when it is not connected. */
  proxyTarget(machineId: string): Promise<{
    agent: http.Agent;
    port: number;
    cookie: string;
  } | null>;
}

export interface MachineRelayDeps {
  browser: BuiltinBrowser;
  machines: RelayMachines;
  log(line: string): void;
  /** The browser routes with the admin identity the machine's requests act as (relay.ts). */
  app: Hono<AppEnv>;
  /** How often the machines are looked over (a test lowers it). */
  sweepMs?: number;
}

const SWEEP_MS = 10_000;
/** A poll held open on the machine for its own wait; this is the socket's deadline. */
const POLL_TIMEOUT_MS = HUB_POLL_HOLD_MS + 10_000;
/** An answer written back is a small JSON body; the browser's own 120 s limit owns the work. */
const POST_TIMEOUT_MS = 30_000;

/** An answer that came back with nothing: the shortest wait before the next poll. */
const GONE_MIN_MS = 1_000;
/** A machine that does not take part in the channel at all: how often it is asked again. */
const NOT_RELAYED_MS = 30_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms).unref?.());

export class MachineBrowserRelays {
  readonly #deps: MachineRelayDeps;
  readonly #running = new Set<string>();
  #timer: NodeJS.Timeout | null = null;
  #stopped = false;

  constructor(deps: MachineRelayDeps) {
    this.#deps = deps;
  }

  /** Looks the machines over now, and every sweepMs after. Idempotent. */
  start(): void {
    if (this.#stopped) return;
    this.#sweep();
    if (this.#timer !== null) return;
    this.#timer = setInterval(() => this.#sweep(), this.#deps.sweepMs ?? SWEEP_MS);
    this.#timer.unref?.();
  }

  /** Stops every loop with this generation. A hub that comes back starts its own. */
  stop(): void {
    this.#stopped = true;
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
    this.#running.clear();
  }

  #sweep(): void {
    if (this.#stopped) return;
    let machines: string[];
    try {
      machines = this.#deps.machines.connectedMachines();
    } catch (err) {
      this.#deps.log(`machine browser: could not list the machines: ${String(err)}`);
      return;
    }
    for (const machineId of machines) {
      if (this.#running.has(machineId)) continue;
      this.#running.add(machineId);
      void this.#run(machineId).finally(() => {
        this.#running.delete(machineId);
      });
    }
  }

  /** One machine's loop: poll, execute, answer, poll again — until the machine is gone. */
  async #run(machineId: string): Promise<void> {
    while (!this.#stopped) {
      let target: Awaited<ReturnType<RelayMachines["proxyTarget"]>>;
      try {
        target = await this.#deps.machines.proxyTarget(machineId);
      } catch (err) {
        this.#deps.log(`machine browser: ${machineId}: ${String(err)}`);
        return;
      }
      if (target === null) return;

      let requests: HubBrowserRequest[] | null;
      try {
        requests = await this.#poll(target);
      } catch (err) {
        this.#deps.log(`machine browser: ${machineId}: poll failed: ${String(err)}`);
        return;
      }
      if (requests === null) {
        // This machine's build has no channel (a 404's text, another build's answer): ask
        // again now and then, not every second — the connection is an ssh session.
        await pause(NOT_RELAYED_MS);
        continue;
      }
      if (requests.length === 0) {
        // The poll came back with nothing though its wait was long: keep a short breath
        // between polls so a machine that answers at once is not flooded.
        await pause(GONE_MIN_MS);
        continue;
      }
      // A generation disposed while a poll was held open must not run the browser of a tree
      // that no longer has one.
      if (this.#stopped) return;

      const responses: HubBrowserResponse[] = [];
      for (const request of requests) {
        if (this.#stopped) return;
        responses.push(await this.#execute(machineId, request));
      }
      try {
        await this.#post(target, responses);
      } catch (err) {
        this.#deps.log(`machine browser: ${machineId}: answers not delivered: ${String(err)}`);
        return;
      }
    }
  }

  /**
   * The machine's queue, held open on its side until it has something to hand over. Null
   * when the answer is not a queue at all — a build with no channel in it.
   */
  #poll(target: {
    agent: http.Agent;
    port: number;
    cookie: string;
  }): Promise<HubBrowserRequest[] | null> {
    const path = `${HUB_QUEUE_PATH}?wait=${HUB_POLL_HOLD_MS}`;
    return this.#json(target, "GET", path, null, POLL_TIMEOUT_MS).then((answer) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(answer);
      } catch {
        return null;
      }
      const requests = (parsed as { requests?: unknown }).requests;
      return Array.isArray(requests) ? requests.filter(isRequest) : null;
    });
  }

  /** Runs one request in the browser, as the machine's conversation. */
  async #execute(machineId: string, request: HubBrowserRequest): Promise<HubBrowserResponse> {
    const pathname = new URL(request.path, "http://hub.internal").pathname;
    // A machine may ask for the browser's own routes and nothing else. Its build is the same
    // one, so a path outside the prefix is a bug or an attempt, and neither is served.
    if (pathname !== BUILTIN_BROWSER_PREFIX && !pathname.startsWith(`${BUILTIN_BROWSER_PREFIX}/`)) {
      return refused(request.id, 400, "browser_route_required", "Only browser routes are relayed.");
    }
    const headers: Record<string, string> = {};
    if (request.body !== null) headers["content-type"] = "application/json";
    const incoming = new Request(`http://hub.internal${request.path}`, {
      method: request.method,
      headers,
      ...(request.body === null ? {} : { body: request.body }),
    });
    const rewritten = await rewriteForMachine(incoming, machineId, pathname);
    try {
      const answer = await this.#deps.app.fetch(rewritten);
      const body = await answer.text();
      const out: Record<string, string> = {};
      answer.headers.forEach((value, name) => {
        if (name === "content-length" || name === "transfer-encoding") return;
        out[name] = value;
      });
      return { id: request.id, status: answer.status, headers: out, body };
    } catch (err) {
      this.#deps.log(`machine browser: ${machineId}: ${pathname} failed: ${String(err)}`);
      return refused(request.id, 500, "relay_failed", "The browser did not answer.");
    }
  }

  /** The answers, back over the same connection — the machine resolves its callers. */
  #post(
    target: { agent: http.Agent; port: number; cookie: string },
    responses: HubBrowserResponse[],
  ): Promise<string> {
    return this.#json(target, "POST", HUB_RESULTS_PATH, { responses }, POST_TIMEOUT_MS);
  }

  /** One request to the machine's API, answered whole — the proxy's Host and cookie rules. */
  #json(
    target: { agent: http.Agent; port: number; cookie: string },
    method: "GET" | "POST",
    path: string,
    body: unknown,
    timeoutMs: number,
  ): Promise<string> {
    const payload = body === null ? null : Buffer.from(JSON.stringify(body));
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          agent: target.agent,
          host: "127.0.0.1",
          port: target.port,
          path,
          method,
          headers: {
            host: `localhost:${target.port}`,
            cookie: target.cookie,
            ...(payload === null
              ? {}
              : { "content-type": "application/json", "content-length": String(payload.length) }),
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
          res.on("error", reject);
          res.on("close", () => {
            if (!res.complete) reject(new Error("the machine closed mid-answer"));
          });
        },
      );
      req.setTimeout(timeoutMs, () => req.destroy(new Error(`no answer in ${timeoutMs} ms`)));
      req.on("error", reject);
      if (payload === null) req.end();
      else req.end(payload);
    });
  }
}

const isRequest = (value: unknown): value is HubBrowserRequest => {
  if (typeof value !== "object" || value === null) return false;
  const request = value as Record<string, unknown>;
  return (
    typeof request.id === "string" &&
    typeof request.method === "string" &&
    typeof request.path === "string" &&
    (request.body === null || typeof request.body === "string")
  );
};

const refused = (
  id: string,
  status: number,
  code: string,
  message: string,
): HubBrowserResponse => ({
  id,
  status,
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ error: { code, message } }),
});
