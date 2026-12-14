/**
 * The tiles this viewer opened last, one list per Project, kept in this browser's localStorage
 * — the "recently used" row above the grid, as a phone's home screen has one. Purely local: it
 * names tiles by `<agentId>/<workflowId>`, so a tile that has gone is simply not drawn, and the
 * list never needs the server or a migration.
 */
const MAX = 6;

/** The key one Project's list lives under. */
export function recentKey(projectId: string): string {
  return `adelie.apps.recent.${projectId}`;
}

/** The list with `key` first: re-opening a tile moves it up rather than adding it twice. */
export function pushRecent(list: readonly string[], key: string, max: number = MAX): string[] {
  return [key, ...list.filter((entry) => entry !== key)].slice(0, max);
}

/** What this browser remembers for the Project; empty when nothing (or nothing readable) is there. */
export function readRecent(projectId: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(recentKey(projectId)) ?? "null");
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is string => typeof entry === "string")
      : [];
  } catch {
    return [];
  }
}

/** Records one opening and answers the new list; storage that refuses (private mode, full) is fine — the row is a convenience. */
export function rememberRecent(projectId: string, key: string, max: number = MAX): string[] {
  const next = pushRecent(readRecent(projectId), key, max);
  try {
    localStorage.setItem(recentKey(projectId), JSON.stringify(next));
  } catch {
    // Nothing to do: the tile still opened.
  }
  return next;
}
