/**
 * The App Center's reading of a Project: every Agent's workflows whose manifest does not
 * keep them off `penguin.appCenter.show`, as tiles — read from the files, never by loading
 * (or compiling) a workflow, so opening the App Center costs a directory walk and the
 * manifests.
 *
 * The files are the truth: `WorkflowFolder.appCenter` is what `readFolder` read and checked,
 * and each tile's build state is what the last load recorded in `.build/status.json` (a
 * folder this process is loading right now reads `building`; one it never loaded is `ready`
 * — opening it loads it).
 */
import fs from "node:fs/promises";
import path from "node:path";
import {
  AppCenterManifestInvalid,
  manifestTabs,
  writeAppCenterShow,
} from "./app-center-manifest.js";
import { BUILD_DIR, STATUS_FILE } from "./compile.js";
import { isWorkflowId, readFolder, workflowsDir, type WorkflowFolder } from "./store.js";
import type { AppCenterListing, AppCenterShortcut } from "../mechanisms/workflows.js";

const segment = encodeURIComponent;
/** The plugin an install leaves beside its workflow (core's `WORKFLOW_PLUGIN_MARKER`). */
const PLUGIN_MARKER = ".plugin.json";

/** Where a folder's build stands: a load in flight wins over what the last one recorded. */
async function buildOf(
  dir: string,
  building: boolean,
): Promise<Pick<AppCenterShortcut, "build" | "error">> {
  if (building) return { build: "building" };
  try {
    const raw: unknown = JSON.parse(
      await fs.readFile(path.join(dir, BUILD_DIR, STATUS_FILE), "utf8"),
    );
    const status = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    if (status["ok"] !== true) {
      const error = status["error"];
      return {
        build: "failed",
        ...(typeof error === "string" && error !== "" ? { error } : {}),
      };
    }
  } catch {
    // Not loaded here yet: opening the tile loads it.
  }
  return { build: "ready" };
}

/** The tabs the folder's manifest contributes (read again: `WorkflowFolder` keeps the load's own). */
async function folderTabs(folder: WorkflowFolder) {
  try {
    const pkg: unknown = JSON.parse(
      await fs.readFile(path.join(folder.dir, "package.json"), "utf8"),
    );
    const penguin =
      pkg !== null && typeof pkg === "object" && !Array.isArray(pkg)
        ? (pkg as Record<string, unknown>)["penguin"]
        : undefined;
    if (penguin === null || typeof penguin !== "object" || Array.isArray(penguin)) return [];
    return manifestTabs(penguin as Record<string, unknown>);
  } catch {
    return [];
  }
}

/** The plugin whose install wrote this folder, by name; null for one written by hand. */
async function installedBy(folder: WorkflowFolder): Promise<string | null> {
  try {
    const marker: unknown = JSON.parse(
      await fs.readFile(path.join(folder.dir, PLUGIN_MARKER), "utf8"),
    );
    const name =
      marker !== null && typeof marker === "object"
        ? (marker as { name?: unknown }).name
        : undefined;
    return typeof name === "string" && name !== "" ? name : null;
  } catch {
    return null;
  }
}

/**
 * One folder as a tile. What the declaration leaves out comes from its first tab, then its
 * package name; the icon URL carries the folder's revision, so a changed icon is a new URL.
 */
async function shortcutOf(
  projectId: string,
  agentId: string,
  folder: WorkflowFolder,
  building: boolean,
): Promise<AppCenterShortcut> {
  const appCenter = folder.appCenter!;
  const tabs = await folderTabs(folder);
  const first = tabs[0];
  const titleZh = appCenter.titleZh ?? first?.titleZh;
  const tab = appCenter.tab ?? first?.key;
  const plugin = await installedBy(folder);
  const base = `/api/projects/${segment(projectId)}/agents/${segment(agentId)}/workflows/${segment(folder.id)}`;
  return {
    agentId,
    ...(folder.pkg.name !== folder.id ? { packageName: folder.pkg.name } : {}),
    workflowId: folder.id,
    title: appCenter.title ?? first?.title ?? folder.pkg.name,
    ...(titleZh !== undefined ? { titleZh } : {}),
    ...(folder.appCenterIcon !== null
      ? { icon: { url: `${base}/app-center/icon?rev=${folder.revision}` } }
      : {}),
    ...(plugin !== null ? { plugin } : {}),
    path:
      appCenter.tab !== undefined
        ? `/app/${segment(projectId)}/${segment(agentId)}/${segment(folder.id)}/${segment(appCenter.tab)}`
        : `/app/${segment(projectId)}/${segment(agentId)}/${segment(folder.id)}`,
    ...(tab !== undefined ? { tab } : {}),
    ...(await buildOf(folder.dir, building)),
  };
}

export interface AppCenterReaderDeps {
  root: string;
  /** The Project's Agents, in the order their tiles should fall back to. */
  agents: readonly string[];
  /** Whether a load of this workflow's files is under way in this process. */
  building: (agentId: string, workflowId: string) => boolean;
}

/**
 * The tiles of a Project's App Center (`hidden: true` lists what each Agent turned off, so a
 * hidden app can be shown again), plus the Agents whose folders could not be read at all.
 */
export async function appCenterListing(
  deps: AppCenterReaderDeps,
  projectId: string,
  hidden: boolean,
): Promise<AppCenterListing> {
  const unavailable: AppCenterListing["unavailable"] = { agents: [] };
  const shortcuts: AppCenterShortcut[] = [];
  for (const agentId of deps.agents) {
    const base = workflowsDir(deps.root, projectId, agentId);
    let entries: import("node:fs").Dirent[];
    try {
      entries = await fs.readdir(base, { withFileTypes: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") unavailable.agents.push(agentId);
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !isWorkflowId(entry.name)) continue;
      const folder = await readFolder(path.join(base, entry.name), entry.name);
      // A declaration that does not hold up claims nothing (its hint says why); a valid one
      // reads as shown unless it says `show: false`.
      if (folder === null || folder.appCenter === undefined) continue;
      const shown = folder.appCenter.show !== false;
      if (shown === hidden) continue;
      shortcuts.push(
        await shortcutOf(projectId, agentId, folder, deps.building(agentId, entry.name)),
      );
    }
  }
  shortcuts.sort(
    (a, b) =>
      a.title.localeCompare(b.title) ||
      a.workflowId.localeCompare(b.workflowId) ||
      a.agentId.localeCompare(b.agentId),
  );
  return { shortcuts, unavailable };
}

/** Sets one workflow's App Center switch in its package.json; throws `AppCenterManifestInvalid` on a manifest it cannot edit. */
export async function setAppCenterShow(dir: string, show: boolean): Promise<void> {
  await writeAppCenterShow(dir, show);
}

export { AppCenterManifestInvalid };
