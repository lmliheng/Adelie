/// <reference path="./node-env.d.ts" />
/**
 * SSH Terminal — an App Center app that opens an interactive SSH session in the browser.
 *
 * The handler runs on the Adelie server and spawns the system `ssh` binary with a remote
 * pseudo-terminal (`ssh -tt`), our stdin/stdout pipes carrying the keystrokes and output.
 * The page (ui/index.html, xterm.js) opens an EventSource on `/sessions/<id>/stream` for
 * output (server-sent events, base64 chunks so arbitrary bytes survive), POSTs
 * `/sessions/<id>/input` for every keystroke/paste, and DELETEs the session to hang up.
 *
 * Authentication is the server's own ssh setup: `default` (agent + ~/.ssh keys),
 * `key` (an explicit private-key path), or `password` (password travels in the child's
 * environment, never in argv or the logs). On POSIX that goes through `sshpass -e`; Windows
 * has no sshpass, so it uses OpenSSH's SSH_ASKPASS instead, driving the MSYS ssh Adelie
 * ships (resources/git/usr/bin/ssh.exe from MinGit) with a tiny askpass script that only
 * reads the password from the child's environment. Nothing is persisted — the form keeps
 * host/user/key path in the browser's localStorage, never the password.
 *
 * A session lives in this module's closure: a workflow reload or server restart kills it
 * (ctx.effect), and a session nobody is watching is reaped after half an hour. The page
 * keeps the open session id in sessionStorage, so when the host destroys and recreates the
 * iframe on a tab switch it reattaches to the same session and replays its scrollback —
 * `pagehide` only closes the stream, it does not hang up the ssh process.
 */
import { spawn } from "node:child_process";
import type { SpawnedProcess } from "node:child_process";
import { existsSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type { WorkflowPackage } from "@adelie/server/plugin";

type Res = {
  status?: number;
  headers?: Record<string, string>;
  body?: unknown;
  stream?: AsyncIterable<string>;
};

type AuthKind = "default" | "key" | "password";

interface ConnectSpec {
  host: string;
  port: number;
  user: string;
  auth: AuthKind;
  keyPath: string;
  password: string;
}

interface EventRecord {
  id: number;
  frame: string;
  bytes: number;
}

interface Listener {
  queue: EventRecord[];
  wake: (() => void) | null;
  timer: ReturnType<typeof setTimeout> | null;
}

interface Session {
  id: string;
  label: string;
  host: string;
  user: string;
  port: number;
  child: SpawnedProcess;
  events: EventRecord[];
  ringBytes: number;
  nextEventId: number;
  exited: boolean;
  exitCode: number | null;
  exitSignal: string | null;
  createdAt: number;
  detachedAt: number | null;
  listeners: Set<Listener>;
  /** Removes the per-session askpass helper (Windows password auth), if one was written. */
  cleanup: (() => void) | null;
}

type Payload =
  | { type: "data"; b64: string }
  | { type: "exit"; code: number | null; signal: string | null; message?: string }
  | { type: "error"; message: string };

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const MAX_INPUT_CHARS = 64 * 1024;
const MAX_RING_BYTES = 512 * 1024;
/** How long a session with no viewer survives (the page reattaches after a tab switch). */
const IDLE_MS = 30 * 60_000;
const EXITED_KEEP_MS = 120_000;
const HEARTBEAT_MS = 15_000;

/** Bytes → base64, no Buffer dependency. */
function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]!;
    const b1 = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    out += BASE64[b0 >> 2]!;
    out += BASE64[((b0 & 3) << 4) | (b1 >> 4)]!;
    out += i + 1 < bytes.length ? BASE64[((b1 & 15) << 2) | (b2 >> 6)]! : "=";
    out += i + 2 < bytes.length ? BASE64[b2 & 63]! : "=";
  }
  return out;
}

/** A UTF-8 message as one base64 `data` payload (for errors we write into the terminal). */
function textPayload(text: string): Payload {
  return { type: "data", b64: toBase64(new TextEncoder().encode(text)) };
}

function envCopy(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

const DEFAULT_PORT = 22;
const HOST_RE = /^[A-Za-z0-9._:%\[\]-]+$/;
const USER_RE = /^[A-Za-z0-9._-]+$/;

function parseSpec(body: unknown): { ok: true; spec: ConnectSpec } | { ok: false; error: string } {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "请求体必须是 JSON 对象" };
  }
  const b = body as Record<string, unknown>;

  const host = typeof b["host"] === "string" ? b["host"].trim() : "";
  if (host === "") return { ok: false, error: "主机不能为空" };
  if (host.length > 253) return { ok: false, error: "主机名太长" };
  if (host.startsWith("-") || !HOST_RE.test(host)) {
    return { ok: false, error: "主机名不合法：只允许字母、数字和 . _ - : % [ ]，且不能以 - 开头" };
  }

  const rawPort = b["port"];
  const port =
    rawPort === undefined || rawPort === null || rawPort === "" ? DEFAULT_PORT : Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: "端口必须是 1–65535 的整数" };
  }

  const user = typeof b["user"] === "string" ? b["user"].trim() : "";
  if (user !== "" && (user.length > 64 || user.startsWith("-") || !USER_RE.test(user))) {
    return { ok: false, error: "用户名不合法：只允许字母、数字和 . _ -，且不能以 - 开头" };
  }

  const rawAuth = b["auth"];
  const auth: AuthKind = rawAuth === "key" || rawAuth === "password" ? rawAuth : "default";

  let keyPath = "";
  if (auth === "key") {
    keyPath = typeof b["keyPath"] === "string" ? b["keyPath"].trim() : "";
    if (keyPath === "") return { ok: false, error: "请填写私钥文件路径" };
    if (keyPath.startsWith("~/")) {
      // Windows' Node sets USERPROFILE rather than HOME.
      const home = process.env["HOME"] || process.env["USERPROFILE"] || "";
      if (home !== "") keyPath = `${home.replace(/[\\/]+$/, "")}/${keyPath.slice(2)}`;
    }
    if (/[\x00-\x1f\x7f]/.test(keyPath) || keyPath.startsWith("-")) {
      return { ok: false, error: "私钥路径不合法" };
    }
  }

  let password = "";
  if (auth === "password") {
    password = typeof b["password"] === "string" ? b["password"] : "";
    if (password === "") return { ok: false, error: "请填写密码" };
    if (password.length > 1024 || password.includes("\0")) {
      return { ok: false, error: "密码不合法" };
    }
  }

  return { ok: true, spec: { host, port, user, auth, keyPath, password } };
}

/** A native Windows path as an MSYS POSIX path (`C:/x/y` → `/c/x/y`). */
function msysPath(p: string): string {
  const fwd = p.replace(/\\/g, "/");
  const m = /^([A-Za-z]):\/(.*)$/.exec(fwd);
  if (m !== null) return `/${m[1]!.toLowerCase()}/${m[2]!}`;
  return fwd;
}

function fileExists(p: string): boolean {
  try {
    return existsSync(p);
  } catch {
    return false;
  }
}

function dirOf(p: string): string {
  return p.replace(/[\\/][^\\/]*$/, "");
}

/**
 * The MSYS `ssh.exe` on Windows: Adelie's bundled MinGit (`resources/git/usr/bin`, the
 * tree its bundled shell advertises), else one on PATH. Only MSYS ssh can run our
 * `#!/bin/sh` askpass script — Win32 OpenSSH's CreateProcess cannot — and MSYS resolves the
 * shebang inside its own root, so `sh.exe` must sit beside `ssh.exe`.
 */
function windowsMsysSsh(): string | null {
  if (process.platform !== "win32") return null;
  const candidates: string[] = [];
  for (const name of ["ADELIE_BUNDLED_SHELL", "PENGUIN_BUNDLED_SHELL"]) {
    const sh = process.env[name];
    if (typeof sh === "string" && sh !== "") candidates.push(`${dirOf(sh)}/ssh.exe`);
  }
  candidates.push(`${dirOf(process.execPath)}/resources/git/usr/bin/ssh.exe`);
  const pathValue = process.env["PATH"] ?? process.env["Path"] ?? "";
  for (const rawDir of pathValue.split(";")) {
    const dir = rawDir.replace(/^"+|"+$/g, "").replace(/[\\/]+$/, "");
    if (dir === "") continue;
    candidates.push(`${dir}/ssh.exe`);
  }
  for (const candidate of candidates) {
    if (!fileExists(candidate)) continue;
    if (fileExists(`${dirOf(candidate)}/sh.exe`)) return msysPath(candidate);
  }
  return null;
}

/**
 * Writes the SSH_ASKPASS helper: a tiny `#!/bin/sh` script that prints the password from
 * `$ADELIE_SSH_PASSWORD`. The secret itself is never written to disk (only the child's
 * environment carries it) and never appears in argv.
 */
function writeAskpassScript(): { askpass: string; cleanup: () => void } {
  const native = `${tmpdir().replace(/[\\/]+$/, "")}/adelie-ssh-askpass-${process.pid}-${Date.now().toString(
    36,
  )}-${Math.random().toString(36).slice(2, 8)}.sh`;
  writeFileSync(native, "#!/bin/sh\nprintf '%s\\n' \"$ADELIE_SSH_PASSWORD\"\n", { mode: 0o700 });
  let cleaned = false;
  const cleanup = (): void => {
    if (cleaned) return;
    cleaned = true;
    try {
      unlinkSync(native);
    } catch {
      // Already gone (temp cleanup, another session, …).
    }
  };
  return { askpass: msysPath(native), cleanup };
}

/** The argv + environment of one connection. */
function commandOf(spec: ConnectSpec): {
  command: string;
  args: string[];
  env: Record<string, string>;
  cleanup?: () => void;
} {
  const sshArgs: string[] = [
    "-tt",
    "-p",
    String(spec.port),
    "-o",
    "StrictHostKeyChecking=accept-new",
    "-o",
    "ConnectTimeout=15",
    "-o",
    "ServerAliveInterval=30",
    "-o",
    "ServerAliveCountMax=3",
    "-o",
    "NumberOfPasswordPrompts=1",
  ];
  if (spec.auth === "key") {
    sshArgs.push("-i", spec.keyPath, "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes");
  } else if (spec.auth === "default") {
    sshArgs.push("-o", "BatchMode=yes");
  } else {
    sshArgs.push("-o", "PreferredAuthentications=password,keyboard-interactive");
  }
  const destination = spec.user !== "" ? `${spec.user}@${spec.host}` : spec.host;
  sshArgs.push(destination);

  const env = envCopy();
  env["TERM"] = "xterm-256color";

  if (spec.auth === "password") {
    if (process.platform === "win32") {
      // No sshpass on Windows: SSH_ASKPASS with the bundled MSYS ssh. `force` makes ssh
      // call the helper even though `-tt` asks for a remote pty (no local tty here).
      const askpass = writeAskpassScript();
      env["ADELIE_SSH_PASSWORD"] = spec.password;
      env["SSH_ASKPASS"] = askpass.askpass;
      env["SSH_ASKPASS_REQUIRE"] = "force";
      if (env["DISPLAY"] === undefined || env["DISPLAY"] === "") env["DISPLAY"] = ":0";
      return {
        command: windowsMsysSsh() ?? "ssh",
        args: sshArgs,
        env,
        cleanup: askpass.cleanup,
      };
    }
    // -e: read the password from $SSHPASS so it is never in argv or a process listing.
    env["SSHPASS"] = spec.password;
    return { command: "sshpass", args: ["-e", "ssh", ...sshArgs], env };
  }
  return { command: "ssh", args: sshArgs, env };
}

export default {
  modules: {
    Workflow: {
      create(ctx) {
        const host = ctx.use.host;
        const sessions = new Map<string, Session>();
        let idCounter = 0;

        const newId = (): string => {
          idCounter += 1;
          return `s${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;
        };

        const emit = (session: Session, payload: Payload): void => {
          const id = session.nextEventId;
          session.nextEventId += 1;
          const frame = `id: ${id}\ndata: ${JSON.stringify(payload)}\n\n`;
          const record: EventRecord = { id, frame, bytes: frame.length };
          session.events.push(record);
          session.ringBytes += record.bytes;
          while (session.ringBytes > MAX_RING_BYTES && session.events.length > 1) {
            const dropped = session.events.shift();
            if (dropped !== undefined) session.ringBytes -= dropped.bytes;
          }
          for (const listener of session.listeners) {
            listener.queue.push(record);
            const wake = listener.wake;
            if (wake !== null) {
              listener.wake = null;
              if (listener.timer !== null) {
                clearTimeout(listener.timer);
                listener.timer = null;
              }
              wake();
            }
          }
        };

        const openStream = (session: Session, afterId: number): AsyncIterable<string> => {
          async function* generate(): AsyncGenerator<string> {
            const listener: Listener = { queue: [], wake: null, timer: null };
            session.listeners.add(listener);
            session.detachedAt = null;
            let lastSent = afterId;
            try {
              // Replay what the ring still holds after the client's last event. The
              // listener is already attached, so nothing emitted while we yield is lost:
              // its copy waits in the queue and is filtered against `lastSent` below.
              for (const record of session.events.slice()) {
                if (record.id <= lastSent) continue;
                lastSent = record.id;
                yield record.frame;
              }
              while (true) {
                while (listener.queue.length > 0) {
                  const next = listener.queue.shift()!;
                  if (next.id <= lastSent) continue;
                  lastSent = next.id;
                  yield next.frame;
                }
                if (session.exited) break;
                await new Promise<void>((resolve) => {
                  if (listener.queue.length > 0) {
                    resolve();
                    return;
                  }
                  listener.wake = resolve;
                  listener.timer = setTimeout(() => {
                    listener.wake = null;
                    listener.timer = null;
                    resolve();
                  }, HEARTBEAT_MS);
                });
                if (listener.queue.length === 0 && !session.exited) yield ": ping\n\n";
              }
              while (listener.queue.length > 0) {
                const next = listener.queue.shift()!;
                if (next.id <= lastSent) continue;
                lastSent = next.id;
                yield next.frame;
              }
            } finally {
              if (listener.timer !== null) clearTimeout(listener.timer);
              session.listeners.delete(listener);
              if (session.listeners.size === 0) session.detachedAt = Date.now();
            }
          }
          return generate();
        };

        const startSession = (spec: ConnectSpec): Session => {
          const { command, args, env, cleanup } = commandOf(spec);
          let child: SpawnedProcess;
          try {
            child = spawn(command, args, { env, stdio: ["pipe", "pipe", "pipe"] });
          } catch (err) {
            cleanup?.();
            throw err;
          }
          const id = newId();
          const session: Session = {
            id,
            label: `${spec.user !== "" ? `${spec.user}@` : ""}${spec.host}:${spec.port}`,
            host: spec.host,
            user: spec.user,
            port: spec.port,
            child,
            events: [],
            ringBytes: 0,
            nextEventId: 1,
            exited: false,
            exitCode: null,
            exitSignal: null,
            createdAt: Date.now(),
            detachedAt: null,
            listeners: new Set(),
            cleanup: cleanup ?? null,
          };
          sessions.set(id, session);

          let emittedExit = false;
          const finish = (code: number | null, signal: string | null, message?: string): void => {
            if (emittedExit) return;
            emittedExit = true;
            session.exited = true;
            session.exitCode = code;
            session.exitSignal = signal;
            try {
              session.cleanup?.();
            } catch {
              // Best effort.
            }
            session.cleanup = null;
            emit(session, {
              type: "exit",
              code,
              signal,
              ...(message !== undefined ? { message } : {}),
            });
          };

          child.stdout?.on("data", (chunk: Uint8Array) => {
            emit(session, { type: "data", b64: toBase64(chunk) });
          });
          child.stderr?.on("data", (chunk: Uint8Array) => {
            emit(session, { type: "data", b64: toBase64(chunk) });
          });
          child.stdout?.on("error", () => undefined);
          child.stderr?.on("error", () => undefined);
          child.stdin?.on("error", () => undefined);
          child.on("exit", (code: number | null, signal: string | null) => {
            finish(code, signal);
          });
          child.on("error", (err: Error) => {
            emit(session, textPayload(`\r\n[无法启动 ${command}：${err.message}]\r\n`));
            finish(-1, null, `无法启动 ${command}：${err.message}`);
          });

          host.log(`ssh-terminal: connected ${session.label}`);
          return session;
        };

        const reaper = setInterval(() => {
          const now = Date.now();
          for (const [id, session] of sessions) {
            if (!session.exited && session.listeners.size === 0) {
              const since = session.detachedAt ?? session.createdAt;
              if (now - since > IDLE_MS) {
                try {
                  session.child.kill("SIGTERM");
                } catch {
                  // The process may already be gone.
                }
              }
            } else if (
              session.exited &&
              session.listeners.size === 0 &&
              now - (session.detachedAt ?? session.createdAt) > EXITED_KEEP_MS
            ) {
              sessions.delete(id);
            }
          }
        }, 15_000);

        ctx.effect(() => {
          clearInterval(reaper);
          for (const session of sessions.values()) {
            if (!session.exited) {
              try {
                session.child.kill("SIGKILL");
              } catch {
                // Already gone.
              }
            }
            try {
              session.cleanup?.();
            } catch {
              // Best effort.
            }
            session.cleanup = null;
          }
          sessions.clear();
        });

        const SESSION_ROUTE = /^\/sessions\/([A-Za-z0-9_-]+)(\/stream|\/input)?$/;

        async function handle(req: {
          method: string;
          path: string;
          query: Record<string, string>;
          headers: Record<string, string>;
          body: unknown;
        }): Promise<Res> {
          const path = req.path;
          const method = req.method.toUpperCase();

          if (method === "POST" && path === "/connect") {
            const parsed = parseSpec(req.body);
            if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
            try {
              const session = startSession(parsed.spec);
              return { body: { id: session.id, label: session.label } };
            } catch (err) {
              const message = err instanceof Error ? err.message : String(err);
              return { status: 500, body: { error: `无法启动 ssh：${message}` } };
            }
          }

          if (method === "GET" && path === "/sessions") {
            const list = [...sessions.values()].map((session) => ({
              id: session.id,
              label: session.label,
              exited: session.exited,
              exitCode: session.exitCode,
            }));
            return { body: { sessions: list } };
          }

          const match = SESSION_ROUTE.exec(path);
          if (match !== null) {
            const id = match[1]!;
            const action = match[2];
            const session = sessions.get(id);
            if (session === undefined) {
              return { status: 404, body: { error: "会话不存在或已结束，请重新连接" } };
            }

            if (method === "GET" && action === undefined) {
              return {
                body: {
                  id: session.id,
                  label: session.label,
                  exited: session.exited,
                  exitCode: session.exitCode,
                },
              };
            }

            if (method === "GET" && action === "/stream") {
              const rawAfter = req.headers["last-event-id"] ?? req.query["after"] ?? "";
              const parsedAfter = Number.parseInt(rawAfter, 10);
              const after = Number.isFinite(parsedAfter) && parsedAfter > 0 ? parsedAfter : 0;
              return {
                headers: {
                  "content-type": "text/event-stream; charset=utf-8",
                  "cache-control": "no-cache, no-transform",
                  connection: "keep-alive",
                  "x-accel-buffering": "no",
                },
                stream: openStream(session, after),
              };
            }

            if (method === "POST" && action === "/input") {
              if (session.exited) return { status: 409, body: { error: "会话已结束" } };
              const data =
                req.body !== null && typeof req.body === "object"
                  ? (req.body as Record<string, unknown>)["data"]
                  : undefined;
              if (typeof data !== "string") {
                return { status: 400, body: { error: "缺少 data 字符串" } };
              }
              if (data.length > MAX_INPUT_CHARS) {
                return { status: 413, body: { error: "一次输入过长" } };
              }
              try {
                session.child.stdin?.write(data);
              } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                return { status: 500, body: { error: `写入失败：${message}` } };
              }
              return { body: { ok: true } };
            }

            if (method === "DELETE" && action === undefined) {
              if (!session.exited) {
                try {
                  session.child.kill("SIGTERM");
                } catch {
                  // Already gone.
                }
                const child = session.child;
                setTimeout(() => {
                  if (!session.exited) {
                    try {
                      child.kill("SIGKILL");
                    } catch {
                      // Already gone.
                    }
                  }
                }, 1500);
              }
              return { body: { ok: true } };
            }
          }

          return { status: 404, body: { error: "not_found" } };
        }

        return {
          api: {
            main: { handle },
          },
        };
      },
    },
  },
} satisfies WorkflowPackage;
