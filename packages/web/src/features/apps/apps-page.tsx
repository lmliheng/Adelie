/**
 * The App Center (/apps): this Project's workflows as tiles, one grid across every Agent —
 * each tile the workflow's own manifest (`penguin.appCenter`) draws: its title, its icon,
 * its build state. A tile opens the page in a window over the grid; the window's menu fills
 * the app (the same page at its full-page route) or hides it from the App Center.
 *
 * The list is read from the files (GET …/app-center), so opening the page compiles nothing —
 * a workflow that has never run is simply `ready`. The arrangement is the viewer's own: drag a
 * tile (or a folder) to move it, and the result is stored as their layout; `null` restores the
 * server's order. Tiles hidden here are listed below (GET …/app-center/hidden) so they can be
 * brought back.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import type { AppCenterResponse, AppCenterShortcut } from "@adelie/server/api";
import {
  Badge,
  Button,
  EmptyState,
  GlyphIcon,
  ICONS,
  ICON_SIZE,
  Notice,
  PageFrame,
  PageHeader,
  SearchInput,
  Skeleton,
} from "@adelie/ui";
import * as api from "../../api/endpoints";
import { apiErrorText } from "../../lib/api-error";
import { S } from "../../lib/strings";
import { useDocumentTitle } from "../../lib/use-document-title";
import { agentDisplayName, useProject } from "../../state/project";
import { useLocale } from "../../state/locale";
import {
  appKey,
  arrangementOf,
  filterViews,
  layoutOf,
  shortcutsByKey,
  type AppView,
} from "./apps-arrangement";
import { readRecent, rememberRecent } from "./apps-recent";
import { appsWriteRefused } from "./apps-write-refusal";

const NO_SHORTCUTS: AppCenterResponse = {
  shortcuts: [],
  unavailable: { agents: [] },
  layout: null,
};

/** One tile's icon: the declared image, else the title's first letter; `small` for the recent row. */
function TileIcon({
  shortcut,
  title,
  small = false,
}: {
  shortcut: AppCenterShortcut;
  title: string;
  small?: boolean;
}) {
  const box = small
    ? "flex h-6 w-6 flex-none items-center justify-center rounded-md text-xs font-semibold"
    : "flex h-10 w-10 flex-none items-center justify-center rounded-lg text-base font-semibold";
  const image = small ? "h-6 w-6" : "h-10 w-10";
  if (shortcut.icon !== undefined) {
    return (
      <img
        src={shortcut.icon.url}
        alt=""
        className={`${image} flex-none rounded-lg object-contain`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${box} bg-gray-100 text-gray-700 dark:bg-fill-neutral dark:text-gray-300`}
    >
      {S.apps.letterTile(title)}
    </span>
  );
}

/** The window a tile opens: the page at its full-page route, in a frame over the grid. */
function AppWindow({
  shortcut,
  title,
  agentName,
  onClose,
}: {
  shortcut: AppCenterShortcut;
  title: string;
  agentName: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 md:p-6">
      <div className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-white shadow-xl dark:bg-gray-950">
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-2 dark:border-gray-800">
          <TileIcon shortcut={shortcut} title={title} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{title}</div>
            <div className="truncate text-xs text-gray-500 dark:text-gray-400">{agentName}</div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link to={shortcut.path} className="text-xs text-accent hover:underline">
              {S.apps.fullPage}
            </Link>
            <Button variant="ghost" size="sm" onClick={onClose}>
              {S.apps.close}
            </Button>
          </div>
        </div>
        <iframe title={title} src={shortcut.path} className="h-full w-full flex-1 border-0" />
      </div>
    </div>
  );
}

export function AppsPage() {
  useDocumentTitle(S.apps.title);
  const { currentProject, agents } = useProject();
  const { locale } = useLocale();
  const projectId = currentProject?.projectId ?? "";

  const [listing, setListing] = useState<AppCenterResponse | null>(null);
  const [hidden, setHidden] = useState<AppCenterShortcut[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  // A refused write stays on the page until the next attempt or Project switch (7.19): a
  // toast would walk away while the grid still looks as if nothing had been tried.
  const [writeRefusal, setWriteRefusal] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);

  const agentName = useCallback(
    (agentId: string) => {
      const agent = agents.find((a) => a.agentId === agentId);
      return agent === undefined ? agentId : agentDisplayName(agent);
    },
    [agents],
  );

  const load = useCallback(async () => {
    if (projectId === "") return;
    try {
      const [shown, off] = await Promise.all([
        api.getAppCenter(projectId),
        api.getAppCenterHidden(projectId),
      ]);
      setListing(shown);
      setHidden(off.shortcuts);
      setFailure(null);
    } catch (err) {
      setFailure(apiErrorText(err));
    }
  }, [projectId]);

  useEffect(() => {
    setListing(null);
    setQuery("");
    setWriteRefusal(null);
    setRecent(projectId === "" ? [] : readRecent(projectId));
    void load();
  }, [load, projectId]);

  /** One tile's text in the reader's language: the declaration's titles, else the workflow's own. */
  const titleOf = useCallback(
    (shortcut: AppCenterShortcut) =>
      locale === "zh"
        ? (shortcut.titleZh ?? shortcut.title)
        : (shortcut.title ?? shortcut.titleZh ?? ""),
    [locale],
  );

  const listingNow = listing ?? NO_SHORTCUTS;
  const byKey = useMemo(() => shortcutsByKey(listingNow), [listingNow]);
  const views = useMemo(() => arrangementOf(listingNow), [listingNow]);

  /** The Agent's display name joins a tile's search terms: people look apps up by who made them. */
  const extraOf = useCallback(
    (shortcut: AppCenterShortcut) => [agentName(shortcut.agentId)],
    [agentName],
  );
  const searching = query.trim() !== "";
  const shown = useMemo(
    () => (searching ? filterViews(views, byKey, query, extraOf) : views),
    [searching, views, byKey, query, extraOf],
  );
  /** The recent row, in the order they were opened, minus tiles that have since gone or been hidden. */
  const recentTiles = useMemo(
    () =>
      searching
        ? []
        : recent
            .map((key) => byKey.get(key))
            .filter((shortcut): shortcut is AppCenterShortcut => shortcut !== undefined),
    [searching, recent, byKey],
  );

  /** A tile is used by opening it — which is also what the recent row remembers. */
  const openTile = (key: string) => {
    setOpened(key);
    if (projectId !== "") setRecent(rememberRecent(projectId, key));
  };

  /** Stores the arrangement as the viewer's layout; a failure says so and keeps the old one. */
  const arrange = async (next: AppView[]) => {
    const layout = layoutOf(next);
    setWriteRefusal(null);
    setListing((prev) => (prev === null ? prev : { ...prev, layout }));
    try {
      await api.putAppCenterLayout(projectId, layout);
    } catch (err) {
      setWriteRefusal(appsWriteRefused({ kind: "arrange" }, err));
      void load();
    }
  };

  const setShown = async (shortcut: AppCenterShortcut, show: boolean) => {
    setWriteRefusal(null);
    try {
      await api.setWorkflowAppCenter(projectId, shortcut.agentId, shortcut.workflowId, show);
      await load();
    } catch (err) {
      setWriteRefusal(
        appsWriteRefused({ kind: show ? "restore" : "hide", title: titleOf(shortcut) }, err),
      );
    }
  };

  const grid = (keys: readonly string[]) =>
    keys.map((key) => {
      const shortcut = byKey.get(key);
      return shortcut === undefined ? null : (
        <div key={key} className="min-w-0">
          <div
            role="button"
            tabIndex={0}
            onClick={() => openTile(key)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openTile(key);
              }
            }}
            className="group flex cursor-pointer flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3 text-left transition-colors hover:border-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring dark:border-gray-800 dark:bg-gray-900 dark:hover:border-gray-700"
            data-tooltip={S.apps.open}
          >
            <div className="flex items-start gap-3">
              <TileIcon shortcut={shortcut} title={titleOf(shortcut)} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{titleOf(shortcut)}</div>
                <div className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {agentName(shortcut.agentId)}
                </div>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              {shortcut.build === "failed" && (
                <Badge tone="danger" tooltip={shortcut.error ?? S.apps.build.failed}>
                  {S.apps.build.failed}
                </Badge>
              )}
              {shortcut.build === "building" && (
                <Badge tone="neutral">{S.apps.build.building}</Badge>
              )}
              {shortcut.plugin !== undefined && (
                <span className="truncate" data-tooltip={S.apps.fromPlugin(shortcut.plugin)}>
                  {S.apps.fromPlugin(shortcut.plugin)}
                </span>
              )}
              <span className="ml-auto flex flex-none items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <Link
                  to={shortcut.path}
                  onClick={(e) => e.stopPropagation()}
                  className="rounded p-1 hover:bg-gray-100 dark:hover:bg-gray-800"
                  title={S.apps.fullPage}
                  aria-label={S.apps.fullPage}
                >
                  <GlyphIcon d={ICONS.externalLink} size={ICON_SIZE.rowLead} />
                </Link>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void setShown(shortcut, false);
                  }}
                  className="rounded p-1 hover:bg-gray-100 dark:hover:bg-gray-800"
                  data-tooltip={S.apps.hide}
                  aria-label={S.apps.hide}
                >
                  <GlyphIcon d={ICONS.eyeOff} size={ICON_SIZE.rowLead} />
                </button>
              </span>
            </div>
          </div>
        </div>
      );
    });

  const openedShortcut = opened === null ? undefined : byKey.get(opened);

  return (
    <PageFrame>
      <PageHeader title={S.apps.title} description={S.apps.pageDesc} />
      {failure !== null && (
        <Notice tone="danger" className="mb-4">
          {S.apps.loadFailed}
          {failure}
        </Notice>
      )}
      {writeRefusal !== null && (
        <Notice tone="danger" role="alert" className="mb-4">
          {writeRefusal}
        </Notice>
      )}
      {listingNow.unavailable.agents.length > 0 && (
        <Notice tone="attention" className="mb-4">
          {S.apps.unavailable(listingNow.unavailable.agents.join(", "))}
        </Notice>
      )}

      {views.length > 0 && (
        <div className="mb-4 max-w-sm">
          <SearchInput
            icon
            value={query}
            onChange={setQuery}
            placeholder={S.apps.searchPlaceholder}
            aria-label={S.apps.search}
            clearLabel={S.apps.searchClear}
          />
        </div>
      )}

      {listing === null && failure === null ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : views.length === 0 ? (
        <EmptyState title={S.apps.empty} />
      ) : shown.length === 0 ? (
        <EmptyState title={S.apps.searchEmpty(query.trim())} />
      ) : (
        <>
          {recentTiles.length > 0 && (
            <section className="mb-6">
              <h2 className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                {S.apps.recent}
              </h2>
              <div className="flex flex-wrap gap-2">
                {recentTiles.map((shortcut) => (
                  <button
                    type="button"
                    key={appKey(shortcut)}
                    onClick={() => openTile(appKey(shortcut))}
                    className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-white py-1 pr-2.5 pl-1.5 text-left transition-colors hover:border-gray-300 focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:outline-none dark:border-gray-800 dark:bg-gray-900 dark:hover:border-gray-700"
                    data-tooltip={S.apps.open}
                    aria-label={S.apps.open}
                  >
                    <TileIcon shortcut={shortcut} title={titleOf(shortcut)} small />
                    <span className="max-w-40 truncate text-sm">{titleOf(shortcut)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((view, index) =>
              view.type === "app" ? (
                <div
                  key={view.app}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex === null || dragIndex === index) return;
                    const next = [...views];
                    const [moved] = next.splice(dragIndex, 1);
                    if (moved !== undefined) next.splice(index, 0, moved);
                    setDragIndex(null);
                    void arrange(next);
                  }}
                  className="min-w-0"
                >
                  {grid([view.app])}
                </div>
              ) : (
                <div
                  key={`folder-${view.id}`}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex === null || dragIndex === index) return;
                    const next = [...views];
                    const [moved] = next.splice(dragIndex, 1);
                    if (moved !== undefined) next.splice(index, 0, moved);
                    setDragIndex(null);
                    void arrange(next);
                  }}
                  className="min-w-0 rounded-xl border border-dashed border-gray-300 p-2 sm:col-span-2 dark:border-gray-700"
                >
                  <div className="mb-2 px-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                    {view.name}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{grid(view.apps)}</div>
                </div>
              ),
            )}
          </div>
        </>
      )}

      {hidden.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold">{S.apps.hiddenTitle}</h2>
          <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {hidden.map((shortcut) => (
              <div key={appKey(shortcut)} className="flex items-center gap-3 px-3 py-2 text-sm">
                <TileIcon shortcut={shortcut} title={titleOf(shortcut)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{titleOf(shortcut)}</div>
                  <div className="truncate text-xs text-gray-500 dark:text-gray-400">
                    {agentName(shortcut.agentId)}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => void setShown(shortcut, true)}>
                  {S.apps.restore}
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {openedShortcut !== undefined && (
        <AppWindow
          shortcut={openedShortcut}
          title={titleOf(openedShortcut)}
          agentName={agentName(openedShortcut.agentId)}
          onClose={() => setOpened(null)}
        />
      )}
    </PageFrame>
  );
}
