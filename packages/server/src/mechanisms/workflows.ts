/**
 * Workflows: code an Agent keeps in its own directory and the server boots as a module
 * tree of its own — the same manifests and the same tree check the platform's plugins go
 * through (`package.json#penguin.modules` + the default export of `index.ts`). Two
 * interfaces cross the boundary:
 *
 * - `WorkflowHost` is what the server PUBLISHES into every workflow tree (the workflow's
 *   manifest requires it `from: "Host"`): Sessions of the Project's Agents, opened and run
 *   the way the SDK does it, a small state document, a log line — and the Project's
 *   Benchmarks and spend, read-only, for a page that draws itself from its handler.
 * - `WorkflowMain` is what a workflow PROVIDES: a JSON request handler the server mounts
 *   under `/api/projects/:p/agents/:a/workflows/:id/api/*`, which the workflow's own UI
 *   (served from its `ui/` folder) calls.
 *
 * `Workflows` is the platform-side mechanism the routes drive: list, reload, dispatch,
 * serve a UI file, and the version history every successful load appends to — which is
 * what makes an Agent's own edits to its workflow reversible.
 */
import { Interface } from "@adelie/core/kernel";
import type { BenchmarksResponse } from "../api/types.js";

/** A request the workflow's handler receives (the HTTP shape, minus the transport). */
export interface WorkflowRequest {
  method: string;
  /** Path below the workflow's `api/` mount, always starting with `/`. */
  path: string;
  query: Record<string, string>;
  /** Request headers, names lower-cased. The app's own credentials (`cookie`, `authorization`) are withheld. */
  headers: Record<string, string>;
  /** The parsed body of a JSON request; `null` otherwise (GET/HEAD, no body, another content type). */
  body: unknown;
  /** The body as sent, when there is one and it is not JSON: a form, an upload, plain text. */
  bytes?: Uint8Array;
}

export interface WorkflowResponse {
  /** HTTP status; 200 when absent. */
  status?: number;
  /**
   * Response headers. Naming a `content-type` is what makes the response something other than
   * JSON; `location` with a 3xx status redirects. `set-cookie` is dropped — a workflow does not
   * write the app's cookies.
   */
  headers?: Record<string, string>;
  /** JSON by default (`null` when absent); with a `content-type` header, a string sent as written. */
  body?: unknown;
  /** A binary body (an image, a font, a download); wins over `body`. */
  bytes?: Uint8Array;
  /**
   * A body sent as it is produced — server-sent events, a model's answer token by token, a
   * large download — each chunk written to the client when the iterator yields it; wins over
   * `bytes` and `body`. A client that goes away ends the iteration: `return()` is called, so
   * a `finally` in the generator is where an upstream request is aborted — but a generator
   * suspended inside an `await` receives it only once that await settles, so a relay whose
   * upstream can hang should carry its own deadline rather than rely on the disconnect.
   */
  stream?: AsyncIterable<Uint8Array | string>;
}

/**
 * One item of what `WorkflowHost.run` sends: the SDK builds these with `userText("…")`, but a
 * workflow has no package to import that from — its types come from the harness, and so does
 * nothing at run time. An object, so an image or a file is a new optional member later.
 */
export interface WorkflowInput {
  text: string;
}

/** What a workflow provides (its manifest: `provides: { main: "@adelie/server#WorkflowMain" }`). */
@Interface()
export abstract class WorkflowMain {
  abstract handle(request: WorkflowRequest): Promise<WorkflowResponse>;
}

/** What the server publishes into a workflow tree as module `Host`. */
@Interface()
export abstract class WorkflowHost {
  /** The Agents of this Project — who `createSession` can be asked to open a Session of. */
  abstract listAgents(): { agentId: string }[];
  /**
   * Opens a Session of an Agent of this Project — the workflow's own Agent when `agentId`
   * is absent. The SDK's `agent.createSession`.
   */
  abstract createSession(opts?: { agentId?: string }): Promise<{ sessionId: string }>;
  /**
   * Runs one turn in a Session of this Project, new or existing — the SDK's `session.run`.
   * `input` is a list of items like the SDK's, each one `{ text }` today; it reaches the
   * Agent as a message from the server, not from a person. A Session that is busy takes it as a queued follow-up
   * (`queued: true`) instead of refusing it. Resolves once the turn has started; watch it
   * with `sessionStatus`.
   */
  abstract run(
    sessionId: string,
    input: WorkflowInput[],
  ): Promise<{ sessionId: string; queued: boolean }>;
  /** `idle` / `running` / … of a Session of this Project. */
  abstract sessionStatus(sessionId: string): string;
  /** The workflow's own document (`state.json`, kept by the server across reloads and rollbacks). */
  abstract getState(): unknown;
  abstract setState(state: unknown): Promise<void>;
  /**
   * The Project's Benchmarks, read-only — the same list `/api/projects/<id>/benchmarks` serves,
   * so a page can be drawn from its handler instead of reaching the Project routes itself.
   */
  abstract listBenchmarks(): Promise<BenchmarksResponse>;
  /**
   * What this Project has spent so far, in the currency the usage ledger records: `cost` is
   * null only when nothing was ever priced, and `unpriced` says a lower bound is all it can be
   * because some usage ran on a model the Project has no price for.
   */
  abstract projectCost(): Promise<{ cost: number | null; unpriced: boolean }>;
  abstract log(message: string): void;
}

/** How the Web App draws a contributed tab: a page of the workflow, or a renderer it carries. */
export type WorkflowTabRenderer = { iframe: { src: string } } | { builtin: string };

/**
 * One tab beside Chat, as the workflow contributed it (`WebModule.sessionTabs`). In a
 * manifest `renderer.iframe.src` is a path inside the workflow folder, under `ui/`; in a
 * `WorkflowInfo` it is the URL that file is served from.
 */
export interface WorkflowTab {
  id: string;
  /** Unique within the workflow; the tab's stable name (it appears in the full-page URL). */
  key: string;
  title: string;
  titleZh?: string;
  renderer: WorkflowTabRenderer;
}

export interface WorkflowInfo {
  id: string;
  name: string;
  version: string | null;
  /** Content revision of the whole folder (what history records). */
  revision: string;
  /** Content revision of `ui/`: the cache key of the workflow's pages. Null when it has no `ui/`. */
  uiRev: string | null;
  /** The tabs of the instance that is SERVING — the previous one's while `error` is set. */
  tabs: WorkflowTab[];
  loadedAt: string;
  /** The boot error when the current files do not load (the previous instance, if any, keeps serving). */
  error: string | null;
  /**
   * What loaded but is probably not what its author meant, each with the edit that settles it
   * — pages under `ui/` that no tab shows, say. Never a failure: `error` is that.
   */
  hints: string[];
  /**
   * What the current `package.json` declares for the App Center, with `show` as it takes
   * effect: a manifest that declares nothing reads `show: true`. Absent when the declaration
   * does not hold up — `appCenterHint` says why.
   */
  appCenter?: WorkflowAppCenter;
  /** Why a `penguin.appCenter` that is there is not used, with the fix; absent when there is none. */
  appCenterHint?: string;
}

/**
 * How a workflow appears in its Project's App Center: `penguin.appCenter` in its own
 * package.json, beside `penguin.version` and `penguin.modules`. Only `show: false` keeps it
 * off; absent, or without `show`, the workflow has a tile there.
 */
export interface WorkflowAppCenter {
  /** As read, the effective value: a manifest may leave it out, which reads `true`. */
  show: boolean;
  /** At most 60 characters; the first tab's title, else the package name, when absent. */
  title?: string;
  /** At most 60 characters; the first tab's `titleZh` when absent. */
  titleZh?: string;
  /**
   * An image file under `ui/`, at most 256 KB: SVG, PNG, JPEG, WebP, GIF or AVIF, its
   * extension naming the format its bytes are. A letter tile when absent.
   */
  icon?: string;
  /** The key of the tab the tile opens; the first tab when absent. */
  tab?: string;
}

/** An icon as a listing sends it: the URL its bytes are served from. */
export interface IconRef {
  url: string;
}

/** One tile of the App Center: a workflow whose manifest does not keep it off. */
export interface AppCenterShortcut {
  agentId: string;
  /** The workflow package's declared name, independent of its folder. */
  packageName?: string;
  workflowId: string;
  title: string;
  titleZh?: string;
  icon?: IconRef;
  /** The library plugin that installed the workflow (its install marker); absent for one written by hand. */
  plugin?: string;
  /** The page the tile opens: `/app/<projectId>/<agentId>/<workflowId>[/<tab>]`. */
  path: string;
  /** The declared tab key when the manifest names one; else the workflow's first. */
  tab?: string;
  /**
   * Where its build stands: `building` while a load of its files is under way, `failed` when
   * the last load recorded an error, else `ready` (a folder this process has not loaded yet
   * is ready — opening it loads it).
   */
  build: "ready" | "building" | "failed";
  /** With `build: "failed"`: the load error `.build/status.json` records. */
  error?: string;
}

/** One viewer's arrangement of a Project's App Center: the grid in order, apps and folders. */
export interface AppCenterLayout {
  v: 1;
  items: AppCenterLayoutItem[];
}

/** A tile of the layout: one app by `<agentId>/<workflowId>`, or a folder of apps. */
export type AppCenterLayoutItem =
  { type: "app"; app: string } | { type: "folder"; id: string; name: string; apps: string[] };

/** What a listing could not offer, so the page can say why a tile is missing. */
export interface AppCenterUnavailable {
  /** These Agents' folders could not be read. */
  agents: string[];
}

/** One reading of the App Center: the tiles, what could not be offered, and nothing else. */
export interface AppCenterListing {
  shortcuts: AppCenterShortcut[];
  unavailable: AppCenterUnavailable;
}

export interface WorkflowVersion {
  revision: string;
  savedAt: string;
  name: string;
  version: string | null;
  uiRev: string | null;
  /** The files of that version (relative paths), for display. */
  files: string[];
}

@Interface()
export abstract class Workflows {
  abstract list(projectId: string, agentId: string): Promise<WorkflowInfo[]>;
  abstract reload(projectId: string, agentId: string, workflowId: string): Promise<WorkflowInfo>;
  abstract dispatch(
    projectId: string,
    agentId: string,
    workflowId: string,
    request: WorkflowRequest,
  ): Promise<WorkflowResponse>;
  /** Absolute path of a file under the workflow's `ui/`, or null when absent/unsafe. */
  abstract uiFile(
    projectId: string,
    agentId: string,
    workflowId: string,
    rel: string,
  ): Promise<string | null>;
  abstract history(
    projectId: string,
    agentId: string,
    workflowId: string,
  ): Promise<WorkflowVersion[]>;
  abstract rollback(
    projectId: string,
    agentId: string,
    workflowId: string,
    revision: string,
  ): Promise<WorkflowInfo>;
  /** Deletes the folder and its recorded versions; the instance goes with them. */
  abstract remove(projectId: string, agentId: string, workflowId: string): Promise<void>;
  /**
   * The App Center's tiles: every Agent's workflows whose manifest does not keep them off
   * (`hidden: true` lists the ones that do), read from the files — nothing is loaded or
   * compiled. Each tile's build state comes from what the last load recorded.
   */
  abstract appCenter(projectId: string, hidden: boolean): Promise<AppCenterListing>;
  /**
   * The bytes of one workflow's declared App Center icon, checked again on the way out;
   * null when the declaration does not name one or the file no longer holds up.
   */
  abstract appCenterIcon(
    projectId: string,
    agentId: string,
    workflowId: string,
  ): Promise<{ bytes: Buffer; type: string } | null>;
  /**
   * Writes `penguin.appCenter.show` in the workflow's package.json (keeping every other key)
   * and reloads it, so the answer is the workflow as the reload left it.
   */
  abstract setAppCenter(
    projectId: string,
    agentId: string,
    workflowId: string,
    show: boolean,
  ): Promise<WorkflowInfo>;
}
