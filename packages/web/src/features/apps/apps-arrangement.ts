/**
 * The App Center's arrangement as the page draws it: the viewer's stored layout applied to
 * the tiles there are, or the server's own order.
 *
 * A layout is the viewer's, so it can name apps that have since gone (a workflow removed, an
 * Agent deleted): those are dropped, and a folder left with fewer than two apps becomes the
 * one app it still has — the same rule the server stores by. Tiles the layout does not name
 * (a workflow added since it was arranged) go after the arranged ones, in the server's order,
 * so nothing new is ever hidden by an old arrangement.
 */
import type {
  AppCenterLayout,
  AppCenterLayoutItem,
  AppCenterResponse,
  AppCenterShortcut,
} from "@adelie/server/api";

/** One tile of the grid: an app, or a folder of apps. */
export type AppView = AppCenterLayoutItem;

/** An App Center tile's key: `<agentId>/<workflowId>`, what a layout names it by. */
export function appKey(shortcut: Pick<AppCenterShortcut, "agentId" | "workflowId">): string {
  return `${shortcut.agentId}/${shortcut.workflowId}`;
}

/** The tiles in the order the page draws them. */
export function arrangementOf(listing: AppCenterResponse): AppView[] {
  const known = new Map(listing.shortcuts.map((s) => [appKey(s), s]));
  const seen = new Set<string>();
  const views: AppView[] = [];
  for (const item of listing.layout?.items ?? []) {
    if (item.type === "app") {
      if (!known.has(item.app) || seen.has(item.app)) continue;
      seen.add(item.app);
      views.push(item);
      continue;
    }
    const apps = item.apps.filter((app) => known.has(app) && !seen.has(app));
    for (const app of apps) seen.add(app);
    if (apps.length >= 2) views.push({ type: "folder", id: item.id, name: item.name, apps });
    else if (apps.length === 1) views.push({ type: "app", app: apps[0]! });
  }
  for (const shortcut of listing.shortcuts) {
    const key = appKey(shortcut);
    if (seen.has(key)) continue;
    seen.add(key);
    views.push({ type: "app", app: key });
  }
  return views;
}

/** The layout a set of views stores as: folders keep their names, everything else is the app key. */
export function layoutOf(views: readonly AppView[]): AppCenterLayout {
  return {
    v: 1,
    items: views.map((view) =>
      view.type === "app"
        ? { type: "app", app: view.app }
        : { type: "folder", id: view.id, name: view.name, apps: [...view.apps] },
    ),
  };
}

/** The steps of the layout one tile is drawn at, for display: a folder's apps, or the app itself. */
export function appsOf(view: AppView): string[] {
  return view.type === "app" ? [view.app] : view.apps;
}

/** The tiles by key, for looking one up while drawing. */
export function shortcutsByKey(listing: AppCenterResponse): Map<string, AppCenterShortcut> {
  return new Map(listing.shortcuts.map((s) => [appKey(s), s]));
}

/**
 * Whether a tile answers a search: every word of the query appears in one of its names — either
 * title, the workflow id, the Agent id or its display name, the plugin that installed it — in
 * either case. An empty query answers everything, so the box being empty never hides a tile.
 */
export function matchesQuery(
  shortcut: AppCenterShortcut,
  query: string,
  extra: readonly string[] = [],
): boolean {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== "");
  if (words.length === 0) return true;
  const haystack = [
    shortcut.title,
    shortcut.titleZh ?? "",
    shortcut.workflowId,
    shortcut.agentId,
    shortcut.plugin ?? "",
    ...extra,
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/**
 * The views a search leaves: an app stays when it answers, a folder keeps the apps that do and
 * dissolves into its one remaining app when the rest are filtered out (the same rule a stored
 * layout follows). Folders the query empties disappear rather than stand there with no tile.
 */
export function filterViews(
  views: readonly AppView[],
  byKey: ReadonlyMap<string, AppCenterShortcut>,
  query: string,
  extraOf: (shortcut: AppCenterShortcut) => readonly string[] = () => [],
): AppView[] {
  const hit = (key: string): boolean => {
    const shortcut = byKey.get(key);
    return shortcut !== undefined && matchesQuery(shortcut, query, extraOf(shortcut));
  };
  const out: AppView[] = [];
  for (const view of views) {
    if (view.type === "app") {
      if (hit(view.app)) out.push(view);
      continue;
    }
    const apps = view.apps.filter(hit);
    if (apps.length >= 2) out.push({ type: "folder", id: view.id, name: view.name, apps });
    else if (apps.length === 1) out.push({ type: "app", app: apps[0]! });
  }
  return out;
}
