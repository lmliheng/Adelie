/**
 * `penguin.appCenter`: the one manifest key that says how a workflow appears in its
 * Project's App Center, read from the folder's own package.json:
 *
 *   "appCenter": { "show"?: false, "title"?: "…", "titleZh"?: "…", "icon"?: "ui/icon.svg", "tab"?: "<key>" }
 *
 * Every workflow is shown unless it says `show: false` — one with no `appCenter`, or one
 * without `show`, is shown — so an app an Agent wrote without the key is still found.
 *
 * A declaration that does not hold up (a wrong type, an icon outside `ui/`, missing, too
 * large or not a clean image of the format its name claims, a tab the manifest does not
 * contribute) is not a load error: the workflow loads as before, has no App Center tile,
 * and gets a hint naming the fix.
 *
 * The icon is checked here and again when it is served (`checkIcon`): a file under `ui/` at
 * most 256 KB, its extension naming the format its bytes are, and an SVG with no script, no
 * event handler and no outside reference — the file is never put into a page as markup.
 */
import fs from "node:fs/promises";
import path from "node:path";
import type { WorkflowAppCenter } from "../mechanisms/workflows.js";

const TITLE_MAX = 60;
export const MAX_ICON_BYTES = 256 * 1024;
const TABS_KEY = "WebModule.sessionTabs";

/** A tab as the manifest writes it, read without the load's checks: what a tile's defaults need. */
export interface ManifestTab {
  key: string;
  title: string;
  titleZh?: string;
}

/** What a folder's package.json says, as far as the App Center is concerned. */
export interface AppCenterDeclaration {
  /** The declaration, with `show` as it takes effect; undefined when it does not hold up. */
  appCenter?: WorkflowAppCenter;
  /** Why a declaration that is there is not used, with the fix; null otherwise. */
  hint: string | null;
  /** The declared icon's path under `ui/`, when the declaration holds up and names one. */
  icon: string | null;
}

/** The rendered declaration when there is none: shown, with the defaults left to the tabs. */
const SHOWN: WorkflowAppCenter = { show: true };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** A path field that stays inside the folder: relative, forward slashes, no `..`. */
function isSafeRel(rel: string): boolean {
  if (rel === "" || rel.startsWith("/") || rel.includes("\\")) return false;
  return rel.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

/** Every tab the manifest contributes, read tolerantly: malformed entries are skipped here and named by the load. */
export function manifestTabs(penguin: Record<string, unknown>): ManifestTab[] {
  const modules = Array.isArray(penguin["modules"]) ? penguin["modules"] : [];
  const tabs: ManifestTab[] = [];
  for (const manifest of modules) {
    const contributes = isRecord(manifest) ? manifest["contributes"] : undefined;
    const entries = isRecord(contributes) ? contributes[TABS_KEY] : undefined;
    for (const entry of Array.isArray(entries) ? entries : []) {
      if (!isRecord(entry)) continue;
      const { key, title, titleZh } = entry;
      if (typeof key !== "string" || typeof title !== "string") continue;
      tabs.push({ key, title, ...(typeof titleZh === "string" ? { titleZh } : {}) });
    }
  }
  return tabs;
}

/** A title field: absent, or a non-empty string of at most 60 characters. */
function titleProblem(name: string, value: unknown): string | null {
  if (value === undefined) return null;
  if (typeof value !== "string" || value.trim() === "" || [...value].length > TITLE_MAX)
    return `"${name}" must be a non-empty string of at most ${TITLE_MAX} characters`;
  return null;
}

/** The format an icon's extension names, and the media type it is served as; null for any other suffix. */
export function iconType(rel: string): { ext: string; mime: string } | null {
  const ext = path.extname(rel).toLowerCase();
  switch (ext) {
    case ".svg":
      return { ext, mime: "image/svg+xml" };
    case ".png":
      return { ext, mime: "image/png" };
    case ".jpg":
    case ".jpeg":
      return { ext, mime: "image/jpeg" };
    case ".webp":
      return { ext, mime: "image/webp" };
    case ".gif":
      return { ext, mime: "image/gif" };
    case ".avif":
      return { ext, mime: "image/avif" };
    default:
      return null;
  }
}

const startsWith = (bytes: Buffer, prefix: readonly number[]): boolean =>
  bytes.length >= prefix.length && prefix.every((b, i) => bytes[i] === b);

/** A script, an event handler or an outside reference in an SVG: what the file must not hold. */
function svgProblem(text: string): string | null {
  if (/<script[\s>]/i.test(text)) return "holds a <script> element";
  if (/\son[a-z]+\s*=/i.test(text)) return "holds an event handler attribute";
  if (/javascript:/i.test(text)) return "holds a javascript: reference";
  if (/(?:href|src)\s*=\s*["']?\s*(?:https?:)?\/\//i.test(text))
    return "refers to an outside address";
  return null;
}

/** Whether the bytes are the image the extension names; a problem sentence otherwise. */
function bytesProblem(bytes: Buffer, ext: string): string | null {
  switch (ext) {
    case ".svg": {
      const text = bytes.toString("utf8");
      if (!/<svg[\s>]/i.test(text)) return "is not an SVG image";
      return svgProblem(text);
    }
    case ".png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        ? null
        : "is not a PNG image (its bytes do not carry the PNG signature)";
    case ".jpg":
    case ".jpeg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]) ? null : "is not a JPEG image";
    case ".gif": {
      const head = bytes.subarray(0, 6).toString("ascii");
      return head === "GIF87a" || head === "GIF89a" ? null : "is not a GIF image";
    }
    case ".webp":
      return bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP"
        ? null
        : "is not a WebP image";
    case ".avif":
      return bytes.subarray(4, 12).toString("ascii") === "ftypavif" ? null : "is not an AVIF image";
    default:
      return "has no image extension I know";
  }
}

/** A declared icon read and checked; its bytes, type and the path under `ui/`. */
export interface CheckedIcon {
  rel: string;
  bytes: Buffer;
  mime: string;
}

/**
 * The file one `icon` value names, read and checked: the image it claims to be, or the
 * problem with it. `rel` is checked to stay under `ui/` before anything is opened.
 */
export async function checkIcon(
  dir: string,
  rel: unknown,
): Promise<{ icon: CheckedIcon } | { problem: string }> {
  if (typeof rel !== "string" || !isSafeRel(rel) || !rel.startsWith("ui/"))
    return { problem: `"icon" must name a file under ui/` };
  const type = iconType(rel);
  if (type === null)
    return { problem: `"icon": ${rel} is not an SVG, PNG, JPEG, WebP, GIF or AVIF image` };
  const file = path.join(dir, rel);
  const stat = await fs.stat(file).catch(() => null);
  if (stat?.isFile() !== true) return { problem: `"icon" names ${rel}, which is not a file` };
  if (stat.size > MAX_ICON_BYTES) {
    return { problem: `"icon": ${rel} is larger than ${MAX_ICON_BYTES / 1024} KB` };
  }
  const bytes = await fs.readFile(file).catch(() => null);
  if (bytes === null) return { problem: `"icon" names ${rel}, which cannot be read` };
  const problem = bytesProblem(bytes, type.ext);
  return problem === null
    ? { icon: { rel, bytes, mime: type.mime } }
    : { problem: `"icon": ${rel} ${problem}` };
}

/** A declaration that holds up, with the icon it names; or its problem. */
async function checkDeclaration(
  dir: string,
  value: unknown,
  tabs: readonly ManifestTab[],
): Promise<{ appCenter: WorkflowAppCenter; icon: string | null } | { problem: string }> {
  if (!isRecord(value)) return { problem: 'it must be an object such as { "show": false }' };
  const { show, title, titleZh, icon, tab } = value;
  if (show !== undefined && typeof show !== "boolean")
    return { problem: '"show" must be true or false' };
  const titled = titleProblem("title", title) ?? titleProblem("titleZh", titleZh);
  if (titled !== null) return { problem: titled };
  let iconRel: string | null = null;
  if (icon !== undefined) {
    const read = await checkIcon(dir, icon);
    if ("problem" in read) return read;
    iconRel = read.icon.rel;
  }
  if (tab !== undefined && (typeof tab !== "string" || !tabs.some((t) => t.key === tab))) {
    return {
      problem: `"tab" must be the key of one of this workflow's tabs (${tabs.map((t) => t.key).join(", ") || "it has none"})`,
    };
  }
  return {
    appCenter: {
      show: show ?? true,
      ...(typeof title === "string" ? { title } : {}),
      ...(typeof titleZh === "string" ? { titleZh } : {}),
      ...(typeof icon === "string" ? { icon } : {}),
      ...(typeof tab === "string" ? { tab } : {}),
    },
    icon: iconRel,
  };
}

/**
 * What a workflow's package.json declares for the App Center, with the icon it names
 * checked. A missing or unexplained declaration reads as the default (shown); a broken one
 * claims nothing and carries the hint that names the fix.
 */
export async function readAppCenterDeclaration(
  dir: string,
  pkg: unknown,
  _id: string,
): Promise<AppCenterDeclaration> {
  const penguin = isRecord(pkg) && isRecord(pkg["penguin"]) ? pkg["penguin"] : null;
  if (penguin === null) return { appCenter: SHOWN, hint: null, icon: null };
  const tabs = manifestTabs(penguin);
  if (penguin["appCenter"] === undefined) {
    return { appCenter: SHOWN, hint: null, icon: null };
  }
  const checked = await checkDeclaration(dir, penguin["appCenter"], tabs);
  if ("problem" in checked) {
    return {
      hint:
        `package.json#penguin.appCenter is ignored: ${checked.problem}. ` +
        `Until it is fixed the workflow has no tile in the App Center.`,
      icon: null,
    };
  }
  return { appCenter: checked.appCenter, hint: null, icon: checked.icon };
}

/** The package.json of a folder could not be rewritten: it is not a JSON object to edit. */
export class AppCenterManifestInvalid extends Error {}

/** `penguin.appCenter.show` as a write leaves the manifest: the object, nothing else. */
export function withAppCenterShow(pkg: unknown, show: boolean): Record<string, unknown> {
  if (!isRecord(pkg)) throw new AppCenterManifestInvalid("package.json is not a JSON object");
  const penguin = pkg["penguin"] ?? {};
  if (!isRecord(penguin))
    throw new AppCenterManifestInvalid("package.json#penguin is not a JSON object");
  const current = penguin["appCenter"];
  penguin["appCenter"] = isRecord(current) ? { ...current, show } : { show };
  pkg["penguin"] = penguin;
  return pkg;
}

/**
 * Sets `penguin.appCenter.show` in the folder's package.json and changes nothing else: the
 * other keys keep their values and order, and an `appCenter` object keeps its other fields.
 * Written through a staged file so the watcher sees one rename, not a half-written document.
 */
export async function writeAppCenterShow(dir: string, show: boolean): Promise<void> {
  const file = path.join(dir, "package.json");
  let pkg: unknown;
  try {
    pkg = JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    throw new AppCenterManifestInvalid("package.json is not valid JSON");
  }
  const next = withAppCenterShow(pkg, show);
  const staged = `${file}.app-center.tmp`;
  try {
    await fs.writeFile(staged, `${JSON.stringify(next, null, 2)}\n`);
    await fs.rename(staged, file);
  } catch (err) {
    await fs.rm(staged, { force: true }).catch(() => undefined);
    throw err;
  }
}
