/**
 * Real-time voice transport: `GET /api/realtime` (Upgrade).
 *
 * The pet's call is one WebSocket from the browser window to this server, and another from this
 * server to the provider. Why two: the credential. A browser that talked to the provider directly
 * would have to be handed the deployment's key, and every page in every window could read it; here
 * the key is added on this hop and never leaves the server.
 *
 * The frames in both directions are the provider's own protocol, so the session is configured by
 * ONE frame this server sends the moment the upstream connection opens (`session.update`,
 * services/realtime.ts) and the browser only ever adds audio, asks for a response, or cancels one.
 * That is also why the model cannot be switched mid-call: the provider names it in the
 * connection's own query string.
 *
 * The one place this module does more than pass a frame along is the tool call. The session
 * declares the Agent's built-in tools (realtime/tools.ts); when the model asks for one, the
 * provider sends `response.function_call_arguments.done` and waits. This side runs the tool where
 * the machine is, sends the answer back as a `function_call_output` plus a `response.create` (after
 * the model's own response has finished — the provider will not start another one inside it), and
 * tells the page what is happening with a `proxy.tool` frame of its own, so the pet window can say
 * "running exec_command" without parsing the provider's events.
 *
 * Auth and Origin are the terminal stream's rules, for the same reason — see http/ws-upgrade.ts.
 * A call is not a credential-bearing route of its own: any signed-in session of this server may
 * open one, exactly as anyone may use the composer's microphone once the admin configured it.
 */
import type { IncomingMessage, Server as HttpServer } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { SESSION_COOKIE } from "../auth/middleware.js";
import { isAllowedOrigin, readCookie, refuseUpgrade as refuse } from "../http/ws-upgrade.js";
import type { Auth } from "../mechanisms/identity.js";
import type { RealtimeSettings } from "../mechanisms/settings.js";
import {
  isRealtimeId,
  realtimeModel,
  realtimeSession,
  realtimeVoice,
  realtimeWebSocketUrl,
} from "../services/realtime.js";
import type { RealtimeTarget } from "../services/realtime.js";
import { loadRealtimeTools } from "./tools.js";
import type { RealtimeToolResult, RealtimeTools } from "./tools.js";

/** The one path this module upgrades. `/api/realtime/config` and its siblings are the REST routes. */
const REALTIME_PATH = "/api/realtime";

/**
 * The largest single frame a browser may send. A 100 ms chunk of 16 kHz PCM16 is ~3 KB of base64,
 * and a typed message is shorter than that, so anything near this is a client that is not this
 * product — and is dropped rather than forwarded.
 */
const MAX_CLIENT_FRAME = 1024 * 1024;

/** How many frames may wait for the upstream connection before the earliest are dropped. */
const MAX_PENDING = 200;

/**
 * How many tool calls one call may make. A model stuck in a loop must not be able to run the
 * machine forever; past this the attempt is answered with a refusal the model can speak.
 */
const MAX_TOOL_CALLS = 24;

/** A project or Agent id, as the query string may name one. */
const ID_SHAPE = /^[A-Za-z0-9_-]{1,64}$/;

export interface RealtimeWebSocketDeps {
  /** Read per handshake, so a settings change applies to the next call without a restart. */
  settings: { getRealtimeSettings(): RealtimeSettings };
  authService: Auth;
  /** The data root, whose Agent State names the tools a call may use. */
  root: string;
  log: (line: string) => void;
}

/** One tool call waiting to be answered: the model's request, and what running it produced. */
interface PendingToolCall {
  callId: string;
  name: string;
  responseId: string;
  result?: RealtimeToolResult;
}

export function attachRealtimeWebSocket(server: HttpServer, deps: RealtimeWebSocketDeps): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    // Not ours: leave the socket alone so another upgrade handler can deal with it.
    if (url.pathname !== REALTIME_PATH) return;

    if (!isAllowedOrigin(req)) return refuse(socket, 403, "Forbidden");

    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    const authed = token ? deps.authService.authenticateWithMeta(token) : null;
    if (!authed) return refuse(socket, 401, "Unauthorized");

    const settings = deps.settings.getRealtimeSettings();
    // Refused before the upgrade rather than after: with no key there is nothing to relay, and a
    // browser that gets a failed handshake knows at once instead of waiting on a dead session.
    if (settings.apiKey === "") return refuse(socket, 503, "Not Configured");

    // The path, not the setting, names the model and voice — the page may prefer a voice for one
    // call, and both are validated here because both reach the provider's URL and protocol.
    const model = url.searchParams.get("model") ?? "";
    const voice = url.searchParams.get("voice") ?? "";
    for (const value of [model, voice]) {
      if (value !== "" && !isRealtimeId(value)) return refuse(socket, 400, "Bad Request");
    }

    // Whose tools this call gets. Absent means the default project and Agent — what a fresh
    // conversation would use — and a named one must look like an id before it ever reaches a path.
    const projectId = url.searchParams.get("project") ?? "";
    const agentId = url.searchParams.get("agent") ?? "";
    for (const value of [projectId, agentId]) {
      if (value !== "" && !ID_SHAPE.test(value)) return refuse(socket, 400, "Bad Request");
    }

    const target: RealtimeTarget & { apiKey: string } = {
      baseUrl: settings.baseUrl,
      model: realtimeModel(model === "" ? settings.model : model),
      voice: realtimeVoice(voice === "" ? settings.voice : voice),
      apiKey: settings.apiKey,
    };

    // The Agent's tools are read from disk, so the handshake waits a beat. A call still goes
    // through without them: a deployment whose Agent State will not load may still be talked to,
    // it just cannot look things up — and that is better than a socket that never opens.
    void (async () => {
      let tools: RealtimeTools | null = null;
      try {
        tools = await loadRealtimeTools({
          root: deps.root,
          ...(projectId === "" ? {} : { projectId }),
          ...(agentId === "" ? {} : { agentId }),
        });
      } catch (err) {
        deps.log(
          `[realtime] tools unavailable: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      if (socket.destroyed) return;
      wss.handleUpgrade(req, socket, head, (client) => relay(client, target, deps.log, tools));
    })();
  });
}

/**
 * One call: a browser socket and the upstream connection that answers it, each frame passed to the
 * other unchanged, and either end's death ending both. Frames that arrive before the upstream
 * connection is open are held (bounded) rather than dropped, and the session update is sent first
 * so it can never be overtaken by audio.
 *
 * The tool calls are the only frames this file both relays and answers (see the header).
 */
function relay(
  client: WebSocket,
  target: RealtimeTarget & { apiKey: string },
  log: (line: string) => void,
  tools: RealtimeTools | null,
): void {
  const upstream = new WebSocket(realtimeWebSocketUrl(target.baseUrl, target.model), {
    headers: { Authorization: `Bearer ${target.apiKey}` },
  });
  const pending: string[] = [];
  let upstreamOpen = false;
  let closed = false;

  /** Tool calls asked for but not yet answered, oldest first. */
  const calls: PendingToolCall[] = [];
  /** Responses the provider has finished, so a tool answer never lands inside one. */
  const doneResponses = new Set<string>();
  let toolCalls = 0;

  const shutdown = (code = 1000, reason = "") => {
    if (closed) return;
    closed = true;
    try {
      if (client.readyState === WebSocket.OPEN) client.close(code, reason);
    } catch {
      // already gone
    }
    try {
      if (upstream.readyState <= WebSocket.OPEN) upstream.close();
    } catch {
      // already gone
    }
  };

  const sendUpstream = (frame: Record<string, unknown>): void => {
    if (upstream.readyState === WebSocket.OPEN) upstream.send(JSON.stringify(frame));
  };

  const tellPage = (frame: Record<string, unknown>): void => {
    try {
      if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(frame));
    } catch {
      // already gone
    }
  };

  /**
   * Answers every tool call whose result is in and whose response is finished: one
   * `function_call_output` per call, then a single `response.create` for the batch, so a model that
   * asked for two things in one turn gets both answers before it is asked to speak again.
   */
  const answerToolCalls = (): void => {
    for (;;) {
      const head = calls[0];
      if (head === undefined || head.result === undefined) return;
      if (!doneResponses.has(head.responseId)) return;
      const batch = calls.filter(
        (call) =>
          call.responseId === head.responseId &&
          call.result !== undefined &&
          doneResponses.has(call.responseId),
      );
      for (const call of batch) {
        sendUpstream({
          type: "conversation.item.create",
          item: {
            type: "function_call_output",
            call_id: call.callId,
            output: call.result?.output ?? "",
          },
        });
        calls.splice(calls.indexOf(call), 1);
      }
      sendUpstream({ type: "response.create" });
      if (calls.length === 0) doneResponses.clear();
    }
  };

  const runTool = (frame: Record<string, unknown>): void => {
    const callId = String(frame.call_id ?? "");
    const name = String(frame.name ?? "");
    const responseId = String(frame.response_id ?? "");
    const limit = toolCalls >= MAX_TOOL_CALLS;
    if (!limit) toolCalls += 1;
    const entry: PendingToolCall = { callId, name, responseId };
    calls.push(entry);
    tellPage({ type: "proxy.tool", phase: "running", call_id: callId, name });

    const settle = (result: RealtimeToolResult): void => {
      entry.result = result;
      tellPage({
        type: "proxy.tool",
        phase: "done",
        call_id: callId,
        name,
        ok: result.ok,
      });
      answerToolCalls();
    };

    if (tools === null) {
      settle({ ok: false, output: `Tools are not available on this server (${name}).` });
      return;
    }
    if (limit) {
      settle({
        ok: false,
        output: `Too many tool calls in one call (${name}); answer without it.`,
      });
      return;
    }
    void tools
      .run(name, String(frame.arguments ?? ""))
      .then(settle)
      .catch((err: unknown) => {
        log(`[realtime] tool ${name} failed: ${err instanceof Error ? err.message : String(err)}`);
        settle({ ok: false, output: `Running ${name} failed.` });
      });
  };

  /**
   * The provider's refusal, handed to the page as a frame it already knows how to show. `code` and
   * `detail` are the machine-readable half — the page turns them into a sentence in the reader's
   * language, which this server cannot know — and `message` stays as it was for a client that only
   * knows this frame's original shape (the provider's answer, in English).
   */
  const fail = (code: "upstream_rejected" | "upstream_unreachable", detail: string) => {
    // One refusal per call. A refused handshake ends this socket too, and a `ws` closed before its
    // handshake reports an error of its own — that second, vaguer answer used to arrive last and
    // overwrite the one that named the provider's status.
    if (closed) return;
    const message =
      code === "upstream_rejected"
        ? `The speech service rejected the connection${detail === "" ? "." : ` (${detail})`}`
        : "Could not reach the speech service.";
    try {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: "proxy.error", code, detail, message }));
      }
    } catch {
      // already gone
    }
    shutdown(1011, "upstream");
  };

  upstream.on("open", () => {
    upstreamOpen = true;
    // The session first: it names the voice, the formats and the tools, and audio that overtook
    // it would be interpreted as whatever the provider's default happens to be.
    upstream.send(
      JSON.stringify({
        type: "session.update",
        session: realtimeSession(target.voice, tools?.definitions ?? []),
      }),
    );
    for (const text of pending.splice(0)) upstream.send(text);
  });

  upstream.on("message", (data: Buffer, isBinary: boolean) => {
    if (client.readyState !== WebSocket.OPEN) return;
    client.send(data, { binary: isBinary });
    if (isBinary) return;
    let frame: Record<string, unknown>;
    try {
      frame = JSON.parse(data.toString()) as Record<string, unknown>;
    } catch {
      return;
    }
    if (frame.type === "response.function_call_arguments.done") runTool(frame);
    else if (frame.type === "response.done") {
      doneResponses.add(String((frame.response as Record<string, unknown> | undefined)?.id ?? ""));
      answerToolCalls();
    }
  });

  upstream.on("unexpected-response", (_request, response) => {
    let body = "";
    response.on("data", (chunk: Buffer) => {
      body += chunk.toString();
    });
    response.on("end", () => {
      const detail = body.trim().slice(0, 200);
      fail(
        "upstream_rejected",
        `HTTP ${response.statusCode ?? 0}${detail === "" ? "" : `: ${detail}`}`,
      );
    });
  });

  upstream.on("error", (err: Error) => {
    log(`[realtime] upstream failed: ${err.message}`);
    fail("upstream_unreachable", "");
  });

  upstream.on("close", (code: number, reason: Buffer) => {
    const text = reason.toString().slice(0, 120);
    shutdown(code === 1000 ? 1000 : 1011, text);
  });

  client.on("message", (data: Buffer, isBinary: boolean) => {
    if (isBinary) return; // every frame of this protocol is JSON
    const text = data.toString();
    if (text.length > MAX_CLIENT_FRAME) return;
    if (!upstreamOpen) {
      if (pending.length < MAX_PENDING) pending.push(text);
      return;
    }
    upstream.send(text);
  });

  client.on("close", () => shutdown(1000));
  client.on("error", () => shutdown(1011));
}
