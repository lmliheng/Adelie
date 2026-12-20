/**
 * The chat page's 待做 toggle: the open Session's own to-do list, kept behind a toolbar button
 * (left of the dock switches) that pops a square card open below it. While the card is closed the
 * button carries a red `+N` badge for entries added since the list was last opened.
 *
 * The list is not this component's — it is `TODO.json` in the Session's scratchpad, the same
 * kind of per-Session file the goal plugin keeps. The Agent writes it with its own tools as it
 * works, and this card reads it (`GET`) and writes it back (`PUT`), so the two sides see one
 * list: what the reader types here is what the Agent can pick up on its next turn, and what the
 * Agent adds, completes or reprioritizes while it runs shows up when the turn ends.
 *
 * Two things follow from that and shape the code:
 *
 * - **A tick must land at once.** The card edits optimistically and puts the change back if the
 *   write fails, saying so — a checkbox that silently does nothing is worse than one that admits
 *   it did not save.
 * - **The Agent may have rewritten the file.** So the list is re-read when the Session's run
 *   ends, which is when its edits are all in, and whenever the reader switches conversations.
 *   An idle Session's list is otherwise left alone: no timer runs here.
 * - **A switch takes the list with it.** Everything read or written here belongs to one Session,
 *   and the card shows that Session's list or none: a late answer for the conversation just left
 *   — a tick landing, a rollback, a read that never came back — must not paint itself over the
 *   one now open.
 * - **Every newly completed entry notifies once.** The list is compared before and after each
 *   change (the reader's tick or the Agent's rewrite): entries that just became done raise the
 *   to-do notification — an in-app toast, plus a system notification while the window is away —
 *   when the to-do notification switch is on. The initial read is only a baseline.
 * - **The red badge counts entries added since the card was last open.** What has been seen is
 *   kept per Session in `localStorage` (`penguin.todosSeen.<sessionId>`, a JSON array of entry
 *   identities). A first visit seeds that baseline silently; opening the card marks everything
 *   on screen as seen; a closed card shows `+N` over the button for the difference.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { SessionTodoItem, TodoPriority } from "@adelie/server/api";
import { Badge, GlyphIcon, ICON_SIZE, ICONS, Input, toastSuccess } from "@adelie/ui";
import * as api from "../../api/endpoints";
import { formatMessageTime } from "../../lib/format";
import { notificationPermission, readTodoNotificationsEnabled } from "../../lib/notification-pref";
import { S } from "../../lib/strings";
import { useLocale } from "../../state/locale";
import type { Locale } from "../../state/locale";
import { useSessions } from "../../state/sessions";

/** The priority order the chip cycles through when clicked. */
const PRIORITY_CYCLE: readonly TodoPriority[] = ["normal", "high", "low"];

/**
 * The list operations the card performs, as pure functions: the page's copy of the list is
 * always replaced wholesale (the PUT sends what is on screen), so these are the only ways an
 * entry moves, and each is testable without a React tree.
 *
 * Every add stamps `createdAt` and a fresh entry starts at `normal`; every completion stamps
 * `completedAt`, and un-ticking clears it again.
 */
export function addTodo(
  items: readonly SessionTodoItem[],
  text: string,
  now: string = new Date().toISOString(),
): SessionTodoItem[] {
  const trimmed = text.trim();
  if (trimmed === "") return [...items];
  return [
    ...items,
    { text: trimmed, done: false, priority: "normal", createdAt: now, completedAt: null },
  ];
}

export function toggleTodo(
  items: readonly SessionTodoItem[],
  index: number,
  now: string = new Date().toISOString(),
): SessionTodoItem[] {
  return items.map((item, i) =>
    i === index
      ? item.done
        ? { ...item, done: false, completedAt: null }
        : { ...item, done: true, completedAt: now }
      : item,
  );
}

export function removeTodo(items: readonly SessionTodoItem[], index: number): SessionTodoItem[] {
  return items.filter((_, i) => i !== index);
}

/** The entry's priority, with older entries (no field) reading as `normal`. */
export function todoPriority(item: SessionTodoItem): TodoPriority {
  return item.priority ?? "normal";
}

/** The next priority in the chip's cycle: normal → high → low → normal. */
export function nextTodoPriority(current: TodoPriority | undefined): TodoPriority {
  const index = PRIORITY_CYCLE.indexOf(current ?? "normal");
  return PRIORITY_CYCLE[(index + 1) % PRIORITY_CYCLE.length]!;
}

/** Re-prioritizes the entry at `index`, leaving the rest alone. */
export function cycleTodoPriority(
  items: readonly SessionTodoItem[],
  index: number,
): SessionTodoItem[] {
  return items.map((item, i) =>
    i === index ? { ...item, priority: nextTodoPriority(item.priority) } : item,
  );
}

/** How many entries are still to do — the count the header shows. */
export function remainingTodos(items: readonly SessionTodoItem[]): number {
  return items.filter((item) => !item.done).length;
}

/**
 * The entries that just became done between two snapshots. Compared by text as a multiset, so
 * a reorder never re-fires an already-done entry while a second entry with the same text does.
 */
export function newlyCompletedTodos(
  before: readonly SessionTodoItem[],
  after: readonly SessionTodoItem[],
): SessionTodoItem[] {
  const doneBefore = new Map<string, number>();
  for (const item of before) {
    if (item.done) doneBefore.set(item.text, (doneBefore.get(item.text) ?? 0) + 1);
  }
  const fresh: SessionTodoItem[] = [];
  for (const item of after) {
    if (!item.done) continue;
    const remaining = doneBefore.get(item.text) ?? 0;
    if (remaining > 0) doneBefore.set(item.text, remaining - 1);
    else fresh.push(item);
  }
  return fresh;
}

/**
 * An entry's identity for the "seen" record: its text plus the moment it was written (absent on
 * entries the Agent or an older client left untimed). Two entries with the same text written at
 * different times are different entries, so only really-new ones raise the badge.
 */
export function todoIdentity(item: SessionTodoItem): string {
  return `${item.createdAt ?? ""}\u0000${item.text}`;
}

/**
 * The entries that are not among the ones already seen, compared by identity as a multiset so a
 * duplicate entry is still counted once more than what was seen.
 */
export function newTodosSince(
  seen: readonly string[],
  items: readonly SessionTodoItem[],
): SessionTodoItem[] {
  const left = new Map<string, number>();
  for (const key of seen) left.set(key, (left.get(key) ?? 0) + 1);
  const fresh: SessionTodoItem[] = [];
  for (const item of items) {
    const key = todoIdentity(item);
    const count = left.get(key) ?? 0;
    if (count > 0) left.set(key, count - 1);
    else fresh.push(item);
  }
  return fresh;
}

/** Per-Session storage key for the entries the card has already shown. */
const TODOS_SEEN_PREFIX = "penguin.todosSeen.";

/** The stored identities for a Session, or null when nothing was stored (or it is unreadable). */
function readSeen(sessionId: string): string[] | null {
  try {
    const raw = localStorage.getItem(TODOS_SEEN_PREFIX + sessionId);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return null;
  }
}

function writeSeen(sessionId: string, keys: readonly string[]): void {
  try {
    localStorage.setItem(TODOS_SEEN_PREFIX + sessionId, JSON.stringify(keys));
  } catch {
    // Storage unavailable (private mode, blocked data): the badge still follows this page.
  }
}

/** Whether two identity lists hold the same entries, order-insensitive. */
function sameIdentities(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const x = [...a].sort();
  const y = [...b].sort();
  return x.every((value, i) => value === y[i]);
}

/** `MM-DD HH:mm`-style local time for an entry's written/completed stamp. */
export function formatTodoTime(iso: string, locale: Locale): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return formatMessageTime(ms, locale);
}

/**
 * Raises the to-do notification for entries that just became done: an in-app toast each, and
 * with the window hidden or unfocused also a system notification when the platform allows it.
 * The switch is read at call time so flipping it in Settings applies without a reload.
 */
export function notifyTodosCompleted(
  sessionId: string | null,
  completed: readonly SessionTodoItem[],
): void {
  if (completed.length === 0) return;
  if (!readTodoNotificationsEnabled()) return;
  const away = typeof document !== "undefined" && (document.hidden || !document.hasFocus());
  for (const item of completed) {
    toastSuccess(S.notify.todoDoneToast(item.text));
    if (!away || notificationPermission() !== "granted") continue;
    try {
      const notification = new Notification(S.notify.todoDoneTitle, {
        body: S.notify.todoDoneBody(item.text),
        tag: `penguin-todo-${sessionId ?? "session"}-${item.text}`,
        icon: "/adelie-icon.svg",
      });
      notification.onclick = () => {
        notification.close();
        window.focus();
      };
    } catch (err) {
      console.warn("[notifications] the to-do notification was refused:", err);
    }
  }
}

/**
 * The list as it stands, and the conversation it was read or written for. Keeping the two together
 * is what makes a switch safe: every answer below belongs to one Session, and the list on screen is
 * this Session's or none — never the one the reader just left, standing in while this one's read is
 * in the air or after an answer for it came back late.
 */
interface TodosState {
  session: string | null;
  items: SessionTodoItem[];
  failed: "read" | "write" | null;
  /** A successful read has landed for this Session (the notification baseline is set). */
  loaded: boolean;
}

/** The Session's to-do list, kept in step with the file behind it. */
export function useSessionTodos(sessionId: string | null): {
  items: SessionTodoItem[];
  /** Which step failed — reading the list and saving it say different things. */
  failed: "read" | "write" | null;
  /** The open conversation's list is not here yet — its read is in the air. */
  loading: boolean;
  /** A successful read for this conversation has landed (its list is on screen). */
  loaded: boolean;
  save: (next: SessionTodoItem[]) => void;
  reload: () => void;
} {
  const [state, setState] = useState<TodosState>(() => ({
    session: sessionId,
    items: [],
    failed: null,
    loaded: false,
  }));
  const [nonce, setNonce] = useState(0);
  const { liveStatuses } = useSessions();
  /** What the server last confirmed — where a failed edit goes back to. */
  const confirmed = useRef<SessionTodoItem[]>([]);
  /**
   * The conversation that is open right now, as of this render. A write answers later, and by then
   * the reader may have opened another conversation: its answer — the tick landing, or the rollback
   * of one that failed — belongs to the list it was written for, which is no longer the open one.
   * Read off a ref rather than the closure for exactly that reason.
   */
  const open = useRef<string | null>(sessionId);
  open.current = sessionId;
  /** The Session's run just ended (see the module comment): re-read rather than guess. */
  const settled = sessionId !== null && liveStatuses.get(sessionId) === "idle";

  useEffect(() => {
    if (sessionId === null) {
      setState({ session: null, items: [], failed: null, loaded: false });
      confirmed.current = [];
      return;
    }
    let cancelled = false;
    api
      .getSessionTodos(sessionId)
      .then((res) => {
        if (cancelled) return;
        setState({ session: sessionId, items: res.items, failed: null, loaded: true });
        confirmed.current = res.items;
      })
      // A failed read leaves an empty list rather than a stale one from the previous Session;
      // `loaded` stays false so a later good read is a fresh baseline, not a burst of notices.
      .catch(() => {
        if (!cancelled) setState({ session: sessionId, items: [], failed: "read", loaded: false });
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, nonce, settled]);

  const save = (next: SessionTodoItem[]): void => {
    if (sessionId === null) return;
    setState((s) => ({
      session: sessionId,
      items: next,
      failed: null,
      loaded: s.session === sessionId ? s.loaded : false,
    }));
    api
      .putSessionTodos(sessionId, next)
      .then((res) => {
        if (open.current !== sessionId) return;
        setState((s) =>
          s.session === sessionId ? { ...s, items: res.items, failed: null, loaded: true } : s,
        );
        confirmed.current = res.items;
      })
      .catch(() => {
        if (open.current !== sessionId) return;
        setState((s) =>
          s.session === sessionId ? { ...s, items: confirmed.current, failed: "write" } : s,
        );
      });
  };

  // This conversation's list, or nothing at all while its own read is in the air (or if it never
  // answers): what is shown must never be another conversation's file.
  const mine = state.session === sessionId;
  const items = useMemo(() => (mine ? state.items : []), [mine, state.items]);
  const loaded = mine && state.loaded;

  // Notification baseline: the successful read seeds it silently; every later list change
  // (this card's tick or the Agent's rewrite) is compared against it, and each entry that went
  // from open to done raises one notification.
  const baseline = useRef<{ session: string | null; items: SessionTodoItem[] }>({
    session: null,
    items: [],
  });
  useEffect(() => {
    if (sessionId === null) {
      baseline.current = { session: null, items: [] };
      return;
    }
    if (!loaded) return;
    if (baseline.current.session !== sessionId) {
      baseline.current = { session: sessionId, items };
      return;
    }
    const fresh = newlyCompletedTodos(baseline.current.items, items);
    baseline.current = { session: sessionId, items };
    notifyTodosCompleted(sessionId, fresh);
  }, [sessionId, loaded, items]);

  return {
    items,
    failed: mine ? state.failed : null,
    loading: sessionId !== null && !mine,
    loaded,
    save,
    reload: () => setNonce((n) => n + 1),
  };
}

/** Text for a priority chip. */
function priorityLabel(priority: TodoPriority): string {
  if (priority === "high") return S.account.todos.priorityHigh;
  if (priority === "low") return S.account.todos.priorityLow;
  return S.account.todos.priorityNormal;
}

const PRIORITY_CHIP: Readonly<Record<TodoPriority, string>> = {
  high: "border-line-muted bg-tone-danger-bg text-tone-danger-fg",
  normal: "border-line-muted bg-surface-muted text-fg-muted",
  low: "border-transparent bg-transparent text-fg-subtle",
};

/** One entry: a tick, the text, a priority chip, the two times, and a way to drop it. */
function TodoRow({
  item,
  locale,
  onToggle,
  onCyclePriority,
  onRemove,
}: {
  item: SessionTodoItem;
  locale: Locale;
  onToggle: () => void;
  onCyclePriority: () => void;
  onRemove: () => void;
}) {
  const priority = todoPriority(item);
  const created = item.createdAt ? formatTodoTime(item.createdAt, locale) : null;
  const completed = item.done && item.completedAt ? formatTodoTime(item.completedAt, locale) : null;
  return (
    <div className="group flex items-start gap-1.5 rounded-lg px-2 py-1.5 hover:bg-surface-muted">
      <button
        type="button"
        onClick={onToggle}
        aria-label={item.done ? S.account.todos.markUndone : S.account.todos.markDone}
        aria-pressed={item.done}
        className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${
          item.done ? "border-transparent bg-accent text-accent-fg" : "border-line"
        }`}
      >
        {item.done && <GlyphIcon d={ICONS.check} size={11} />}
      </button>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggle}
          className={`block w-full text-left text-xs break-words whitespace-pre-wrap ${
            item.done ? "text-fg-muted line-through" : "text-fg"
          }`}
        >
          {item.text}
        </button>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
          <button
            type="button"
            onClick={onCyclePriority}
            aria-label={`${S.account.todos.priorityCycle}: ${priorityLabel(priority)}`}
            data-tooltip={S.account.todos.priorityLabel(priorityLabel(priority))}
            className={`rounded-sm border px-1 leading-4 transition-colors duration-150 ${PRIORITY_CHIP[priority]}`}
          >
            {priorityLabel(priority)}
          </button>
          {created !== null && <span>{S.account.todos.addedAt(created)}</span>}
          {completed !== null && (
            <span className="text-tone-success-fg">{S.account.todos.doneAt(completed)}</span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={S.account.todos.remove}
        className="shrink-0 text-fg-muted opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
      >
        <GlyphIcon d={ICONS.trash} size={13} />
      </button>
    </div>
  );
}

/**
 * The card itself: a 20rem square popped below the toolbar button, with a header row (title,
 * remaining/total, the add field stays at the bottom), a vertically scrolling list of entries and
 * the field the reader adds one with. Rendered for a real Session only, while the pop-up is open.
 */
export function SessionTodosPanel({
  sessionId,
  items,
  failed,
  loading,
  save,
  reload,
}: {
  sessionId: string;
  items: SessionTodoItem[];
  failed: "read" | "write" | null;
  loading: boolean;
  save: (next: SessionTodoItem[]) => void;
  reload: () => void;
}): ReactNode {
  const { locale } = useLocale();
  const [draft, setDraft] = useState("");

  useEffect(() => {
    setDraft("");
  }, [sessionId]);

  const left = useMemo(() => remainingTodos(items), [items]);

  const add = (): void => {
    const next = addTodo(items, draft);
    if (next.length === items.length) return;
    save(next);
    setDraft("");
  };

  return (
    <aside
      data-testid="session-todos"
      className="flex size-[20rem] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-lg"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-line-muted px-3 py-2">
        <GlyphIcon d={ICONS.listChecks} size={14} className="shrink-0 text-accent" />
        <span className="text-sm font-medium text-fg">{S.account.todos.title}</span>
        <span className="ml-auto text-xs text-fg-muted">
          {items.length > 0 ? S.account.todos.count(left, items.length) : null}
        </span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-1.5">
        {items.length === 0 && (
          <div className="px-2 py-3 text-center text-xs text-fg-muted">
            {loading ? S.common.loading : S.account.todos.empty}
          </div>
        )}
        {items.map((item, i) => (
          <TodoRow
            // The index is the only handle a list keeps across an Agent rewrite; entries
            // carry no id, and a key that survives a reorder matters less than the text.
            key={`${i}-${item.text}`}
            item={item}
            locale={locale}
            onToggle={() => save(toggleTodo(items, i))}
            onCyclePriority={() => save(cycleTodoPriority(items, i))}
            onRemove={() => save(removeTodo(items, i))}
          />
        ))}
        {failed !== null && (
          <button
            type="button"
            onClick={reload}
            className="px-2 py-1 text-left text-xs text-tone-danger-fg"
          >
            {failed === "read" ? S.account.todos.readFailed : S.account.todos.failed} ·{" "}
            {S.account.todos.retry}
          </button>
        )}
      </div>
      <div className="shrink-0 border-t border-line-muted p-2">
        <Input
          size="sm"
          value={draft}
          placeholder={S.account.todos.addPlaceholder}
          aria-label={S.account.todos.addPlaceholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
      </div>
    </aside>
  );
}

/**
 * The toolbar's 待做 button: opens the pop-up card below it, carries the red `+N` badge while
 * closed, and closes on a click outside or Escape. The list itself is read for the open
 * Session even while closed, so the badge can count entries added since the card was last open
 * and the completion notifications still fire.
 */
export function SessionTodosToggle({ sessionId }: { sessionId: string | null }): ReactNode {
  const { items, failed, loading, loaded, save, reload } = useSessionTodos(sessionId);
  const [open, setOpen] = useState(false);
  const [seenState, setSeenState] = useState<{
    session: string | null;
    keys: string[] | null;
  }>(() => ({
    session: sessionId,
    keys: sessionId === null ? null : readSeen(sessionId),
  }));
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  /**
   * How far the card has to shift left so that it opens to the right of the button without
   * running off the window's right edge.
   */
  const [shift, setShift] = useState(0);

  // The card drops toward the bottom-right corner of the button; clamp it inside the window.
  useLayoutEffect(() => {
    if (!open) {
      setShift(0);
      return;
    }
    const place = (): void => {
      const panel = panelRef.current;
      const wrap = wrapRef.current;
      if (panel === null || wrap === null) return;
      // `offsetWidth` rather than the rect: the pop-in animation's scale would shrink the rect.
      const width = panel.offsetWidth;
      const overflow = wrap.getBoundingClientRect().left + width - (window.innerWidth - 8);
      setShift(Math.min(0, -Math.ceil(overflow)));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, sessionId]);

  // A different conversation starts closed, with that conversation's own seen marks.
  useEffect(() => {
    setOpen(false);
    setSeenState({ session: sessionId, keys: sessionId === null ? null : readSeen(sessionId) });
  }, [sessionId]);

  // First visit to a conversation: the list as it stands is the baseline, silently.
  useEffect(() => {
    if (sessionId === null || !loaded) return;
    if (seenState.session !== sessionId || seenState.keys !== null) return;
    const keys = items.map(todoIdentity);
    writeSeen(sessionId, keys);
    setSeenState({ session: sessionId, keys });
  }, [sessionId, loaded, items, seenState]);

  // While the card is open, whatever is on screen counts as seen (new entries included).
  useEffect(() => {
    if (!open || sessionId === null || !loaded) return;
    if (seenState.session !== sessionId) return;
    const keys = items.map(todoIdentity);
    if (seenState.keys !== null && sameIdentities(seenState.keys, keys)) return;
    writeSeen(sessionId, keys);
    setSeenState({ session: sessionId, keys });
  }, [open, sessionId, loaded, items, seenState]);

  // A click outside the button and its card, or Escape, puts the card away.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      if (wrapRef.current !== null && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (sessionId === null) return null;

  const unseen =
    loaded && seenState.session === sessionId && seenState.keys !== null
      ? newTodosSince(seenState.keys, items).length
      : 0;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={S.account.todos.title}
        data-tooltip={S.account.todos.title}
        data-testid="session-todos-toggle"
        onClick={() => setOpen((value) => !value)}
        className={`relative flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors duration-150 ${
          open ? "bg-line-muted text-fg" : "text-fg-muted hover:bg-line-muted hover:text-fg"
        }`}
      >
        <GlyphIcon d={ICONS.listChecks} size={ICON_SIZE.iconButton} />
        {!open && unseen > 0 && (
          <span className="pointer-events-none absolute -top-1 -right-1">
            <Badge tone="danger" variant="solid" size="sm">
              {unseen > 99 ? "99+" : `+${unseen}`}
            </Badge>
          </span>
        )}
      </button>
      {open && (
        <div
          ref={panelRef}
          className="anim-pop absolute top-full left-0 z-30 mt-2 origin-top-left"
          style={{ marginLeft: shift }}
        >
          <SessionTodosPanel
            sessionId={sessionId}
            items={items}
            failed={failed}
            loading={loading}
            save={save}
            reload={reload}
          />
        </div>
      )}
    </div>
  );
}
