/**
 * A machine's side of the hub's browser: requests wait here for the hub to take them.
 *
 * This server runs on a machine whose desktop app has no browser of its own — the person's
 * browser lives on the hub, over the connection the hub holds. The browser routes therefore
 * do not answer; they hand the request to the hub (hub-protocol.ts), which executes it in
 * that browser and leaves the answer here for the caller.
 *
 * The hand-over is a queue because the hub asks for work (a long poll) rather than being
 * pushed to: one poll drains everything waiting, and each answer finds its request by id.
 * A request nobody answers is cut at HUB_ANSWER_TIMEOUT_MS — the caller hears that the hub
 * did not answer, which is also what a person sees when the desktop app hosting the browser
 * is gone.
 *
 * The hub is presumed attached for HUB_FRESH_MS after its last poll BEGAN: a hub that dies
 * mid-poll leaves no close here to read, so the absence of the next poll is the signal, and
 * a request that arrives after that falls through to the browser's own "unavailable"
 * answer instead of waiting for a hub that will never ask.
 */
import {
  HUB_ANSWER_TIMEOUT_MS,
  HUB_FRESH_MS,
  type HubBrowserRequest,
  type HubBrowserResponse,
} from "./hub-protocol.js";

interface Waiter {
  resolve(requests: HubBrowserRequest[]): void;
}

interface Pending {
  resolve(response: HubBrowserResponse): void;
  timer: NodeJS.Timeout;
}

const noAnswer = (): HubBrowserResponse => ({
  id: "",
  status: 504,
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    error: {
      code: "hub_not_answering",
      message: "The desktop app hosting the browser did not answer in time.",
    },
  }),
});

export class HubLink {
  #queue: HubBrowserRequest[] = [];
  #waiters: Waiter[] = [];
  #pending = new Map<string, Pending>();
  #lastPoll = 0;
  #seq = 0;

  /** Whether a hub polled recently enough to still be presumed attached. */
  connected(now = Date.now()): boolean {
    return this.#lastPoll !== 0 && now - this.#lastPoll < HUB_FRESH_MS;
  }

  /**
   * The requests waiting for the hub — held open for `waitMs` when there are none. The poll
   * itself is what proves the hub is attached, so the clock starts here rather than when the
   * answer is written. `signal` is the caller hanging up: a poll whose connection died must
   * not keep a waiter, and must not resolve as a fresh poll would.
   */
  poll(waitMs: number, signal?: AbortSignal): Promise<HubBrowserRequest[]> {
    this.#lastPoll = Date.now();
    if (this.#queue.length > 0) return Promise.resolve(this.#queue.splice(0));
    if (waitMs <= 0 || signal?.aborted === true) return Promise.resolve([]);
    return new Promise((resolve) => {
      const waiter: Waiter = { resolve };
      const drop = () => {
        const index = this.#waiters.indexOf(waiter);
        if (index >= 0) this.#waiters.splice(index, 1);
      };
      this.#waiters.push(waiter);
      const timer = setTimeout(() => {
        drop();
        resolve([]);
      }, waitMs);
      timer.unref?.();
      signal?.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          drop();
          resolve([]);
        },
        { once: true },
      );
    });
  }

  /** The hub's answers: each resolves the request that is waiting under that id. */
  submit(responses: readonly HubBrowserResponse[]): void {
    for (const response of responses) {
      const pending = this.#pending.get(response.id);
      if (pending === undefined) continue;
      this.#pending.delete(response.id);
      clearTimeout(pending.timer);
      pending.resolve(response);
    }
  }

  /**
   * Hands one request to the hub, or answers null when no hub is attached (the caller then
   * answers as the browser itself would). The answer is the hub's, whatever its status.
   */
  async forward(request: Request): Promise<Response | null> {
    if (!this.connected()) return null;
    const url = new URL(request.url);
    const body =
      request.method === "GET" || request.method === "HEAD" ? null : await request.text();
    const id = `${process.pid.toString(36)}-${Date.now().toString(36)}-${(this.#seq += 1).toString(36)}`;
    const transfer = new Promise<HubBrowserResponse>((resolve) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        resolve({ ...noAnswer(), id });
      }, HUB_ANSWER_TIMEOUT_MS);
      timer.unref?.();
      this.#pending.set(id, { resolve, timer });
      this.#queue.push({
        id,
        method: request.method,
        path: `${url.pathname}${url.search}`,
        body,
      });
      this.#wake();
    });
    const answer = await transfer;
    return toResponse(answer);
  }

  /**
   * The hub is gone (this generation is stopping): nothing will answer what is queued, so
   * the callers hear that now rather than at the end of their own timeouts.
   */
  detach(): void {
    const pending = [...this.#pending.values()];
    this.#pending.clear();
    for (const entry of pending) {
      clearTimeout(entry.timer);
      entry.resolve(noAnswer());
    }
    this.#queue.length = 0;
    this.#lastPoll = 0;
    const waiters = this.#waiters.splice(0);
    for (const waiter of waiters) waiter.resolve([]);
  }

  #wake(): void {
    if (this.#queue.length === 0) return;
    const waiter = this.#waiters.shift();
    if (waiter === undefined) return;
    waiter.resolve(this.#queue.splice(0));
  }
}

function toResponse(answer: HubBrowserResponse): Response {
  const headers = new Headers();
  for (const [name, value] of Object.entries(answer.headers)) {
    if (name === "content-length" || name === "transfer-encoding") continue;
    headers.set(name, value);
  }
  const body = answer.body === "" ? null : answer.body;
  return new Response(body, { status: answer.status, headers });
}
