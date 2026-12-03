/**
 * The animation set the desktop pet plays, and where it comes from.
 *
 * The pet used to be a drawing: a penguin, or the reader's own image, bobbing on a CSS keyframe.
 * That is cheap and it is still the fallback, but it cannot walk, sleep, get picked up or be
 * thrown — so the shell now ships a set of transparent videos (VP9 with an alpha channel) and the
 * page plays them. A video is what makes a companion read as alive: the frames were drawn by an
 * artist, not interpolated by a stylesheet.
 *
 * The set is NOT part of the Web App bundle. It lives in the desktop app's resources and is copied
 * into the packaged `web-dist/pet-anim/` by electron-builder, so a browser-only install — whose
 * `web-dist` is the npm package's — simply has no `/pet-anim/manifest.json`. That is the whole
 * capability question: fetch the manifest, and if it is there the stage plays; if it is not, the
 * page keeps drawing the static figure exactly as before.
 *
 * The manifest is data because the animation list is the artist's, not the code's: it names the
 * clips, groups the ones the behaviour machine needs (idle, sleep, click, drag, drop, walk, work)
 * and lists everything else as a free-form action a person can pick from the pet's menu.
 */

/** Where the shell serves the set, relative to the app origin. */
export const PET_ANIM_BASE = "/pet-anim";

/** The frame every clip was drawn at — the stage scales it, the numbers are not pixels on screen. */
export interface PetAnimFrame {
  width: number;
  height: number;
}

/** Wake-up clip names: falling asleep is three clips, because the loop between them is what shows. */
export interface PetSleepClips {
  start: string;
  loop: string;
  end: string;
}

/**
 * One set. Every pool is a list of clip names (file names without `.webm`); the behaviour machine
 * picks from them and the player loads `${PET_ANIM_BASE}/${name}.webm`.
 */
export interface PetAnimManifest {
  version: number;
  frame: PetAnimFrame;
  /** The resting pool: each entry loops until something else happens. */
  idle: string[];
  sleep: PetSleepClips;
  /** Played once when the pet is clicked. */
  click: string[];
  /** Loops while a pointer is holding the pet. */
  drag: string;
  /** Played once when the pet lands after a throw. */
  drop: string;
  /** Loops while the pet walks itself across the desktop. */
  walk: string[];
  /** Played when something happened in the app (a schedule fired, an approval is waiting). */
  work: string[];
  /** Everything a person can ask for from the menu, in the manifest's own order. */
  actions: string[];
}

/** The URL one clip is served at. Names are Chinese, so they are encoded per segment. */
export function petAnimUrl(base: string, name: string): string {
  return `${base}/${encodeURIComponent(name)}.webm`;
}

/** True when `value` is a non-empty list of strings. */
function isNameList(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string")
  );
}

/**
 * Reads a manifest off the wire, or null when it is not one this build understands.
 *
 * Deliberately strict about the parts the behaviour machine indexes into and permissive about
 * extras: a newer artist's manifest with more pools must not stop an older page from playing, but
 * a manifest missing `sleep.start` would crash the first nap, so that is a null.
 */
export function parsePetAnimManifest(value: unknown): PetAnimManifest | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const frame = raw.frame as Record<string, unknown> | undefined;
  const sleep = raw.sleep as Record<string, unknown> | undefined;
  if (typeof raw.version !== "number") return null;
  if (
    typeof frame !== "object" ||
    frame === null ||
    typeof frame.width !== "number" ||
    typeof frame.height !== "number" ||
    frame.width <= 0 ||
    frame.height <= 0
  ) {
    return null;
  }
  if (
    typeof sleep !== "object" ||
    sleep === null ||
    typeof sleep.start !== "string" ||
    typeof sleep.loop !== "string" ||
    typeof sleep.end !== "string"
  ) {
    return null;
  }
  if (
    !isNameList(raw.idle) ||
    !isNameList(raw.click) ||
    !isNameList(raw.walk) ||
    !isNameList(raw.work) ||
    !isNameList(raw.actions) ||
    typeof raw.drag !== "string" ||
    typeof raw.drop !== "string"
  ) {
    return null;
  }
  return {
    version: raw.version,
    frame: { width: frame.width, height: frame.height },
    idle: raw.idle,
    sleep: { start: sleep.start, loop: sleep.loop, end: sleep.end },
    click: raw.click,
    drag: raw.drag,
    drop: raw.drop,
    walk: raw.walk,
    work: raw.work,
    actions: raw.actions,
  };
}

/** What the one manifest read is shared through: the pet window and a browser tab both ask. */
let cached: Promise<PetAnimManifest | null> | null = null;

/**
 * Loads the animation set once per page life. A failed or absent manifest is cached too — a
 * server without the assets should not be asked again on every render — and resolves to null,
 * which the page reads as "draw the figure instead".
 */
export function loadPetAnimManifest(): Promise<PetAnimManifest | null> {
  cached ??= fetch(`${PET_ANIM_BASE}/manifest.json`, { cache: "no-cache" })
    .then((res) => (res.ok ? res.json() : null))
    .then((body) => parsePetAnimManifest(body))
    .catch(() => null);
  return cached;
}

/** Forgets the cached read. Only tests need this. */
export function resetPetAnimManifestCache(): void {
  cached = null;
}
