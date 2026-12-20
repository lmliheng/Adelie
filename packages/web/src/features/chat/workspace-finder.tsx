/**
 * The Workspace finder: the modal every Workspace picker opens (workspace-select.tsx keeps the
 * triggers). It browses one machine's folders the way a desktop file manager's open dialog
 * does — places on the left, the current folder as a list, navigation buttons and an address
 * bar above it, Choose below — and hands back a folder and the machine it is on. Where the
 * platforms' file managers differ it takes Explorer's habits: the address bar turns into a
 * path field when clicked, a secondary click opens a context menu, and Quick access is the
 * user's to edit, starting from the standard folders of the browsed machine's own platform.
 *
 * What the sidebar offers is the browsed machine's own answer, not this browser's: its
 * standard folders as it resolves them, and its locations — Windows' drives under This PC, a
 * Mac's volumes, a Linux root and its mounts under Locations — named the way that platform's
 * file manager names them. The same locations hang off a caret at the head of the address bar,
 * so another drive is one click away even where the sidebar is a drawer. They are asked for
 * again on every open, beside the folder rather than ahead of it (a drive plugged in since
 * shows up; a slow drive never holds the list), and the previous answer stays up until the new
 * one lands. Keys follow the platform the user sits at, not the one being browsed: Explorer's
 * Ctrl+L, Alt+D and F4 edit the address off the Mac, and F5 refreshes everywhere instead of
 * reloading the app.
 *
 * It is a Modal like any other dialog, so it stacks on the dialogs that host the form variant
 * without anything of its own: Modal portals to body (a later modal sits above an earlier one in
 * DOM order) and joins the shared Escape stack, so one Escape closes the finder and leaves the
 * host dialog open, and closing hands focus back to the trigger.
 *
 * The component stays mounted while closed, so it reopens where it was browsing when the host
 * has no Workspace set yet (the sidebar's new-workspace button picks one after another from the
 * same place); with one set, it reopens revealing that folder in its parent.
 *
 * It changes the folder it shows in exactly two ways, both on this server's own filesystem: New
 * folder makes one inside the folder being browsed, and Delete removes one — never a folder
 * with anything in it, never the root or the Project's own directory, and only after the
 * confirmation card says so (features/chat/workspace-finder-model.ts decides what either menu
 * offers).
 *
 * A New folder the server refuses keeps its reason where the name is. The box stays open with
 * the name that was typed, because the name is the thing to change, so the sentence belongs
 * under that box rather than in a notification that dismisses itself over it: it goes when the
 * box goes, and nothing on screen then claims a folder was made. The address bar answers a
 * path the same way: a path that is not a folder is a typo in the field that holds it, so the
 * field comes back holding that path and the reason stays under the bar, instead of leaving the
 * old path on screen and taking both the reason and the text away. "Allow access" refused inside
 * the unreadable-folder box is the same rule: the box and its button stay, and the reason is
 * written in the box rather than in a toast that expires over it. "Open System Settings"
 * refused inside the same box is the same rule: the box and its buttons stay, and the reason
 * stays beside them.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import type { DesktopPrivacyPane, DirListResponse } from "@adelie/server/api";
import {
  Button,
  ChevronDown,
  CloseIcon,
  ConfirmModal,
  Dropdown,
  GlyphIcon,
  ICONS,
  ICON_GAP,
  ICON_SIZE,
  Menu,
  MenuItem,
  Modal,
  NoticeStrip,
  isContextMenuKey,
  isLongPressPointer,
  noAutofill,
  toastSuccess,
  useRowContextMenu,
} from "@adelie/ui";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import { writeClipboard } from "../../lib/clipboard";
import { S } from "../../lib/strings";
import { apiErrorText, refusalText } from "../../lib/api-error";
import { isElectronRenderer } from "../../lib/desktop-renderer";
import { formatDateTime } from "../../lib/format";
import { STAT_ICONS } from "../../lib/stat-icons";
import { toneInk } from "../../lib/tone";
import { machineLabel, nameOnMachine, workspaceMachines } from "../../lib/workspace-machines";
import type { WorkspaceMachine } from "../../lib/workspace-machines";
import { useSessions } from "../../state/sessions";
import {
  EMPTY_HISTORY,
  TYPE_SELECT_RESET_MS,
  accessAskRefused,
  addToQuickAccess,
  baseName,
  canGoBack,
  canGoForward,
  canMakeFolder,
  clearButton,
  defaultPlaces,
  deniedBox,
  finderKeyAction,
  finderMenuItems,
  historyStep,
  historyVisit,
  isAbsoluteDirPath,
  isFolder,
  isTypeSelectKey,
  loadQuickAccess,
  locationName,
  locationPlaces,
  openSettingsRefused,
  parentOf,
  quickAccessPlaces,
  recentWorkspaces,
  removeFromQuickAccess,
  resolveGoTo,
  saveQuickAccess,
  splitBreadcrumbs,
  stepSelection,
  typeSelectIndex,
  visibleEntries,
} from "./workspace-finder-model";
import type {
  AccessAsk,
  FinderAction,
  FinderMenuItem,
  FinderMenuTarget,
  NavHistory,
  Place,
} from "./workspace-finder-model";

const UP_ICON = "M12 19V5m-6 6 6-6 6 6";
const HOME_ICON = "M3 11l9-8 9 8M5 10v10h14V10";
const DESKTOP_ICON = "M3 4h18v12H3zM8 20h8M12 16v4";
const PICTURES_ICON = "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5h.01";
const MACHINE_ICON = "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01";
const SIDEBAR_ICON = "M4 5h16v14H4zM10 5v14";
const FILTER_ICON = "M21 21l-4.35-4.35M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0z";
const PLUS_ICON = "M12 5v14M5 12h14";
const CHECK_ICON = "M5 12.5l4.5 4.5L19 7.5";
/** A folder row's way in besides a double click: the drill-down chevron list rows use for "go into". */
const ENTER_ICON = "M9 18l6-6-6-6";

/**
 * The registry has one storage drawing, the drive, so a fixed disk, a volume and a Linux root
 * all take it; the other kinds borrow the nearest thing the registry draws — a plug for what
 * is plugged in, the network for a share, a disc for an optical drive.
 */
const PLACE_ICON: Record<Place["key"], string> = {
  home: HOME_ICON,
  desktop: DESKTOP_ICON,
  documents: ICONS.file,
  downloads: ICONS.download,
  pictures: PICTURES_ICON,
  drive: ICONS.hardDrive,
  volume: ICONS.hardDrive,
  root: ICONS.hardDrive,
  removable: ICONS.plug,
  network: ICONS.network,
  optical: ICONS.target,
  folder: ICONS.folder,
};

const MENU_ICON: Record<FinderMenuItem, string> = {
  open: ICONS.folderOpen,
  choose: CHECK_ICON,
  newFolder: ICONS.folderPlus,
  delete: ICONS.trash,
  addToQuickAccess: ICONS.pin,
  removeFromQuickAccess: ICONS.pin,
  copyPath: STAT_ICONS.copy,
  refresh: ICONS.refresh,
};

function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
}

/** A touch screen has no double-click to open with, so a tap opens a folder there. */
function isCoarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
}

/** What the pane shows: the folder asked for, its listing when it came back, or why it did not. */
interface View {
  path: string;
  listing: DirListResponse | null;
  error: unknown;
}

/**
 * The toolbar's navigation buttons: bare glyphs, no box and no hover fill. The address bar
 * beside them is the toolbar's one boxed control, so a button can never be read as a segment
 * of the path or the path as a row of buttons.
 */
const navButtonClass =
  "shrink-0 rounded-md p-1.5 text-gray-500 transition-colors duration-150 hover:text-gray-900 disabled:cursor-default disabled:opacity-35 disabled:hover:text-gray-500 dark:text-gray-400 dark:hover:text-gray-100 dark:disabled:hover:text-gray-400";

export function WorkspaceFinder({
  open,
  onClose,
  onChoose,
  onClear,
  projectId,
  workspace,
  machineId,
  chooseMachine,
  agentId,
  title,
  clearLabel,
  clearTitle,
}: {
  open: boolean;
  onClose: () => void;
  /** The chosen folder and the machine it is on (null: this server). */
  onChoose: (path: string, machineId: string | null) => void;
  /** Present when the host offers going back to "no folder" (a temporary Workspace, or the host's own default). */
  onClear?: (machineId: string | null) => void;
  projectId: string;
  /** The host's current value; revealed in its parent on open. */
  workspace: string;
  /** The machine to browse first; null or omitted is this server. */
  machineId?: string | null;
  /** Offer the Machines section. */
  chooseMachine?: boolean;
  /** The Agent a temporary Workspace would belong to: the footer button then shows the folder it would get. */
  agentId?: string;
  title: string;
  /** The footer button that takes `onClear`. */
  clearLabel: string;
  /** That button's tooltip while the folder it stands for is not known here. */
  clearTitle?: string;
}) {
  const f = S.chat.finder;
  const isMac = useMemo(isMacPlatform, []);
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const addressRef = useRef<HTMLInputElement>(null);
  const crumbsRef = useRef<HTMLElement>(null);

  /**
   * The machine being browsed. Its own state rather than the prop: choosing a machine re-roots
   * the browser without touching the window's active server — a workspace on another machine
   * is chosen from here, not by going there.
   */
  const [machine, setMachine] = useState<string | null>(machineId ?? null);
  const machineRef = useRef(machine);
  machineRef.current = machine;
  const [machines, setMachines] = useState<WorkspaceMachine[]>([]);
  /**
   * The browsed machine's home listing, asked for with its places: Quick access, the locations,
   * and the platform the pane's copy depends on.
   */
  const [home, setHome] = useState<{ machine: string | null; listing: DirListResponse } | null>(
    null,
  );
  const [view, setView] = useState<View>({ path: "", listing: null, error: null });
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<NavHistory>(EMPTY_HISTORY);
  /** The selected row, by path — survives a reload and a filter that keeps it. */
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  /**
   * The name box while a folder is being made. Only this server can be asked to make one — a
   * machine browsed over ssh lists folders and nothing else — so the box is not offered while
   * another machine is on screen. `creating` holds the request, so Enter twice makes one folder.
   */
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [creating, setCreating] = useState(false);
  /**
   * Why the last name was refused, drawn under the box until the name changes or a new attempt
   * starts. The box keeps the caret there because the name is the thing to change, so the
   * sentence is about the thing still on screen; it is not toasted, which would leave the same
   * box looking untouched (7.64's rule for a refused write).
   */
  const [newFolderRefusal, setNewFolderRefusal] = useState<string | null>(null);
  const newFolderRef = useRef<HTMLInputElement>(null);
  /**
   * The folder the Delete confirmation is about (null: nothing is being removed), and whether
   * the request is in flight. Removal is the finder's one irreversible action, so it never
   * happens on the row that was clicked: that row opens the card, and only the card's own
   * button sends it.
   */
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  /**
   * Why the removal the card asked for was refused, drawn inside that same card until the next
   * attempt or until it is closed. The card's button is the retry: the refusal the server almost
   * always gives here is "not empty", and emptying the folder and pressing the same button again
   * is the whole fix — a toast would take the reason away with the card still standing (7.64's
   * rule for a refused write).
   */
  const [deleteRefusal, setDeleteRefusal] = useState<string | null>(null);
  /** The address bar is a path field (clicked, or ⌘⇧G) rather than breadcrumbs; the draft is what it holds. */
  const [addressEditing, setAddressEditing] = useState(false);
  const [addressDraft, setAddressDraft] = useState("");
  /**
   * Why the path the field was given is not a folder, drawn under the bar while the field holds
   * that path. The field is where the fix goes — a typo is what lands here — so the sentence
   * belongs under it rather than in a notification that dismisses itself over a bar already back
   * to the old path, with the typed text gone (the same rule as the new-folder box's).
   */
  const [addressRefusal, setAddressRefusal] = useState<string | null>(null);
  /**
   * Id of the newest address attempt. An answer only puts the field back while it is still the
   * attempt on record: the user may have taken the field back (⌘⇧G) or left it meanwhile, and
   * their own typing must not be replaced by an answer to what was typed before it.
   */
  const addressAttempt = useRef(0);
  /** The address bar's root menu: the machine's locations, from the caret before the path. */
  const [rootMenuOpen, setRootMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [listFocused, setListFocused] = useState(false);
  const typed = useRef({ text: "", at: 0 });
  /** Bumped by every Quick access edit, so the stored edits are read again. */
  const [quickAccessVersion, setQuickAccessVersion] = useState(0);
  /**
   * One context menu for the whole finder, like the Files panel's tree: a hook per row would
   * be a hold timer per row. The row, place or empty space a gesture landed on is resolved
   * from the event, and held here while its menu is up.
   */
  const menu = useRowContextMenu();
  const [menuTarget, setMenuTarget] = useState<FinderMenuTarget | null>(null);

  /** Drawn by the desktop shell, which can ask macOS for a refused folder in the app's own name. */
  const inShell = useMemo(
    () => typeof navigator !== "undefined" && isElectronRenderer(navigator.userAgent),
    [],
  );
  /**
   * The "Allow access" exchange and the folder it is about: the shell answers only once the user
   * has answered macOS, and the finder may stand somewhere else by then.
   */
  const [access, setAccess] = useState<{ path: string; ask: AccessAsk } | null>(null);
  /** This server has no shell to ask: a desktop window attached to a server started elsewhere. */
  const [shellUnreachable, setShellUnreachable] = useState(false);
  /**
   * Why the last "Allow access" or "Open System Settings" was refused, tagged with the folder it
   * was asked for and drawn inside that folder's own box until the next attempt or a move to
   * another folder. The box stays on screen with the button that asked, so the reason belongs
   * there rather than in a toast that expires over an unchanged box (7.19's rule for a refused
   * write).
   */
  const [boxRefusal, setBoxRefusal] = useState<{ path: string; text: string } | null>(null);

  /**
   * Monotonic id of the newest listing request. Only the newest may publish: navigations race
   * (a double-click, then Back before it lands), and a slow older answer would otherwise
   * relocate the finder after a newer one.
   */
  const loadSeq = useRef(0);

  const load = (
    target: string,
    opts: {
      machine?: string | null;
      record?: boolean;
      select?: string | null;
      /** Handles a failure instead of the pane; true when it did. */
      onError?: (err: unknown) => boolean;
    } = {},
  ) => {
    const m = opts.machine === undefined ? machine : opts.machine;
    const seq = ++loadSeq.current;
    setLoading(true);
    // Another folder (or a retry of this one) answers for itself: the last box refusal was
    // about the listing that stood before this read.
    setBoxRefusal(null);
    api
      .listDirs(projectId, target, m)
      .then((res) => {
        if (seq !== loadSeq.current) return;
        setView({ path: res.path, listing: res, error: null });
        setSelected(opts.select ?? null);
        setFilter("");
        setNewFolderOpen(false);
        setNewFolderName("");
        if (opts.record !== false) setHistory((h) => historyVisit(h, res.path));
      })
      .catch((err: unknown) => {
        if (seq !== loadSeq.current) return;
        if (opts.onError?.(err) === true) return;
        // The folder that failed is where the finder now stands: its breadcrumbs lead back
        // up, and Back returns to where it came from.
        setView({ path: target, listing: null, error: err });
        setSelected(null);
        setFilter("");
        setNewFolderOpen(false);
        setNewFolderName("");
        if (opts.record !== false && target !== "") setHistory((h) => historyVisit(h, target));
      })
      .finally(() => {
        if (seq === loadSeq.current) setLoading(false);
      });
  };

  /** Monotonic id of the newest home request: an older answer landing late never replaces it. */
  const homeSeq = useRef(0);

  /**
   * Asks machine `m` for its home listing with its places — every time, not once per machine:
   * a drive plugged in, or a folder moved, since the last ask has to show up, and the server
   * keeps a repeat cheap. It is a request of its own beside the folder's, so the list never
   * waits on the places being found. Whatever the sidebar shows stays up until the answer
   * lands (or for good, if it fails), rather than emptying for the length of a request.
   */
  const loadHome = (m: string | null) => {
    const seq = ++homeSeq.current;
    api
      .listDirs(projectId, "", m, { places: true })
      .then((listing) => {
        if (seq === homeSeq.current && machineRef.current === m) setHome({ machine: m, listing });
      })
      .catch(() => undefined);
  };

  /** Re-roots the finder on another machine: its home (or `target` there), a fresh history. */
  const switchMachine = (next: string | null, target = "") => {
    setMachine(next);
    machineRef.current = next;
    setHome(null);
    setHistory(EMPTY_HISTORY);
    load(target, { machine: next });
    loadHome(next);
  };

  // Each open: reveal the host's folder in its parent (on the host's machine), otherwise pick
  // up where the finder was — refreshed, since the disk may have moved on while it was closed.
  useEffect(() => {
    if (!open) {
      // The root menu's state outlives its panel, which unmounts with the finder: left set, the
      // next open would pop the menu up again and pull focus into it.
      setRootMenuOpen(false);
      return;
    }
    setAddressEditing(false);
    setSidebarOpen(false);
    const ws = workspace.trim();
    if (ws !== "" && isAbsoluteDirPath(ws)) {
      const m = machineId ?? null;
      if (m !== machine) {
        setMachine(m);
        machineRef.current = m;
        setHome(null);
      }
      setHistory(EMPTY_HISTORY);
      const parent = parentOf(ws);
      load(parent ?? ws, { machine: m, select: parent === null ? null : ws });
      loadHome(m);
    } else if (view.listing === null && view.error === null) {
      load("");
      loadHome(machine);
    } else {
      load(view.path, { record: false, select: selected });
      loadHome(machine);
    }
    // Keyed on `open` alone: this is what opening does, not a reaction to the props moving
    // while the finder is up.
  }, [open]);

  // Focus lands in the list on open. Modal has already focused its first control by now
  // (children's effects run first), so this moves it on.
  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // The machines a workspace can live on: this Project's, from the local server — the list
  // is its own, whichever server the rest of the window is using.
  useEffect(() => {
    if (!open || chooseMachine !== true) return;
    let cancelled = false;
    void api
      .getMachines(projectId)
      .then((res) => {
        if (!cancelled) setMachines(workspaceMachines(res));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, chooseMachine, projectId]);

  /**
   * The `agent_state` directory of the Agent a temporary Workspace would belong to, from that
   * Agent's config on this server: the footer button's path is built from it. Kept per Agent,
   * the way the home listing is kept per machine.
   */
  const [agentState, setAgentState] = useState<{ agentId: string; dir: string } | null>(null);
  useEffect(() => {
    if (!open || agentId === undefined || agentState?.agentId === agentId) return;
    let cancelled = false;
    void api
      .getAgentConfig(projectId, agentId)
      .then((res) => {
        if (!cancelled) setAgentState({ agentId, dir: res.stateDir });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // Not keyed on `agentState`, which is what this fills in.
  }, [open, agentId, projectId]);

  const { workspaceLatestByAgent } = useSessions();
  const recents = useMemo(
    () =>
      recentWorkspaces(workspaceLatestByAgent, (id) =>
        chooseMachine === true
          ? id === null || machines.some((m) => m.selectable && m.id === id)
          : id === machine,
      ),
    [workspaceLatestByAgent, chooseMachine, machines, machine],
  );
  const homeListing = home?.machine === machine ? home.listing : null;
  const defaults = useMemo(() => defaultPlaces(homeListing), [homeListing]);
  const locations = useMemo(() => locationPlaces(homeListing), [homeListing]);
  // Re-read on every edit (the version) and on switching machines: each machine keeps its own.
  const quickAccess = useMemo(
    () => quickAccessPlaces(defaults, loadQuickAccess(machine)),
    [defaults, machine, quickAccessVersion],
  );
  /**
   * The Machines section shows whenever this surface offers machines at all, not only when
   * more than one is reachable: a control that disappears when the answer is "just this one"
   * reads as a missing feature.
   */
  const machineSection = chooseMachine === true && machines.length > 0;

  const entries = useMemo(
    () => visibleEntries(view.listing?.entries ?? [], filter),
    [view.listing, filter],
  );
  const selIndex = selected === null ? -1 : entries.findIndex((e) => e.path === selected);
  const selectedEntry = selIndex === -1 ? null : (entries[selIndex] ?? null);
  const chooseTarget = selectedEntry?.path ?? view.listing?.path ?? null;
  const platform = view.listing?.platform ?? homeListing?.platform;
  const crumbs = splitBreadcrumbs(view.path);
  /** "New folder" is offered only where it can be honoured: this server's own filesystem. */
  const canCreateFolder = machine === null && view.error === null && view.listing !== null;
  /**
   * What a toolbar Delete would remove: the row picked, when it is a folder on this server.
   * The folder on screen is deleted from the list's own menu instead (its empty space), so the
   * toolbar has one unambiguous subject — the selection the user is looking at.
   */
  const deletableSelection =
    canCreateFolder && selectedEntry !== null && isFolder(selectedEntry)
      ? selectedEntry.path
      : null;

  // Opening the box puts the caret in it, selected, so a name is typed straight over any
  // suggestion the browser made. Keyed on the box alone: re-running per keystroke would fight
  // the typing it is there to serve.
  useEffect(() => {
    if (!newFolderOpen) return;
    newFolderRef.current?.focus();
    newFolderRef.current?.select();
  }, [newFolderOpen]);

  // Keep the selected row in sight as the keyboard moves it.
  useEffect(() => {
    if (selIndex === -1) return;
    document.getElementById(`${listId}-${selIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [selIndex, listId, open]);

  // A long path scrolls its breadcrumbs to the end, where the current folder is.
  useLayoutEffect(() => {
    const el = crumbsRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [view.path, open]);

  // Closed, render nothing: the finder stays mounted to keep its place, and every picker's
  // copy re-renders with the Sessions list, which changes far more often than it is opened.
  // Unmounting Modal is itself a close path (Escape layer popped, focus handed back).
  if (!open) return null;

  /*
   * Relative moves (back, forward, parent, open) wait for the folder on screen to be the one
   * loaded: they are computed from it, so a second press while the first is in flight would
   * resend the same target — two presses of "parent" climbing one level. Absolute ones (a
   * place, a breadcrumb, a typed path) name their target outright and may supersede a load.
   */
  const step = (delta: -1 | 1) => {
    if (loading) return;
    const next = historyStep(history, delta);
    const target = next.entries[next.index];
    if (next === history || target === undefined) return;
    setHistory(next);
    // Back from a subfolder selects it, the way Finder does.
    load(target, { record: false, select: view.path });
  };

  const goParent = () => {
    if (loading) return;
    const parent = view.listing?.parent ?? parentOf(view.path);
    if (parent !== null) load(parent, { select: view.path });
  };

  const openEntry = (path: string) => {
    if (!loading) load(path);
  };

  const choose = () => {
    if (chooseTarget === null || loading) return;
    onChoose(chooseTarget, machine);
  };

  /** Re-reads the folder on screen, keeping the selection; not a visit, so history stays put. */
  const refresh = () => {
    const path = view.listing?.path ?? view.path;
    if (path !== "") load(path, { record: false, select: selected });
  };

  /** Opens the name box, with the filter cleared so the folder about to be made is visible in the list. */
  const startNewFolder = () => {
    if (!canCreateFolder) return;
    setFilter("");
    setNewFolderName("");
    // A fresh box: whatever the last one was refused for is not about this name.
    setNewFolderRefusal(null);
    setNewFolderOpen(true);
  };

  /**
   * Makes the folder the box names, then reveals it: the folder on screen is re-read with the
   * new one selected, so what was made is on screen rather than merely reported. A refusal —
   * a name taken, one the system will not accept — leaves the box open with what was typed,
   * since the name is the thing to change, so the reason is drawn under that box and stays
   * until the name changes; the box keeps the caret for the same reason.
   */
  const createFolder = () => {
    const parent = view.listing?.path ?? null;
    const name = newFolderName.trim();
    if (parent === null || creating) return;
    if (name === "") {
      newFolderRef.current?.focus();
      return;
    }
    // Any attempt makes the sentence about the last one stale, so it is cleared before this one
    // can fail — a refusal that repeats then arrives as a fresh sentence rather than as none.
    setNewFolderRefusal(null);
    // A name that is a path rather than a name is refused here: the server would say the same
    // thing, and the box can say it without asking.
    if (!canMakeFolder(name)) {
      setNewFolderRefusal(S.errors.byCode.dir_name_invalid);
      newFolderRef.current?.focus();
      return;
    }
    setCreating(true);
    api
      .createDir(projectId, parent, name)
      .then((res) => load(parent, { record: false, select: res.path }))
      .catch((err: unknown) => {
        setNewFolderRefusal(refusalText(err));
        newFolderRef.current?.focus();
      })
      .finally(() => setCreating(false));
  };

  /**
   * Asks before removing `path`: the card is the whole transaction, and it carries the one
   * rule that makes the answer safe to expect — only an empty folder can go. A target on
   * another machine is not ours to change, exactly as for New folder (a machine browsed over
   * ssh lists folders and cannot be asked to remove one), so nothing is asked there.
   */
  const askDelete = (path: string, onMachine: string | null) => {
    if (onMachine !== null) return;
    // A fresh question: whatever the last card was refused for was about that folder.
    setDeleteRefusal(null);
    setDeleteTarget(path);
  };

  /**
   * Removes the empty folder the card named. A folder that is not empty — the case the card
   * warned about — comes back as its own refusal, and the card stays open on it: the button that
   * sent it is the retry, and emptying the folder is done outside the card without losing it.
   * Afterwards the list is read again, since a folder that is gone must not stay on screen; when
   * the folder removed was the one being browsed, the finder stands in its parent.
   */
  const deleteFolder = () => {
    const target = deleteTarget;
    if (target === null || deleting) return;
    setDeleting(true);
    // Any attempt makes the sentence about the last one stale, so it goes before this one can fail.
    setDeleteRefusal(null);
    api
      .deleteDir(projectId, target)
      .then((res) => {
        const removedHere = res.path === view.listing?.path;
        const parent = removedHere ? parentOf(res.path) : null;
        setDeleteTarget(null);
        toastSuccess(f.folderDeleted(baseName(res.path)));
        if (parent !== null) load(parent, { record: false });
        else refresh();
      })
      .catch((err: unknown) => setDeleteRefusal(refusalText(err)))
      .finally(() => setDeleting(false));
  };

  /**
   * "Allow access": the shell reads the refused folder in the app's own name, which is what
   * makes macOS ask. Granted, the folder is read again — unless the finder has moved on while
   * macOS waited for the user. A server with no shell to ask turns the box into the
   * explanation a browser tab gets.
   */
  const askAccess = () => {
    const target = view.path;
    const seq = loadSeq.current;
    /** Records the answer, unless the exchange on record is already another folder's. */
    const settle = (ask: AccessAsk | null) =>
      setAccess((cur) => {
        if (cur?.path !== target) return cur;
        return ask === null ? null : { path: target, ask };
      });
    setAccess({ path: target, ask: { phase: "asking" } });
    // A new attempt makes the sentence about the last one stale, so it goes before this one can
    // fail — a refusal that repeats then arrives as a fresh sentence rather than as none.
    setBoxRefusal(null);
    api
      .requestDirAccess(projectId, target)
      .then((res) => {
        settle({ phase: "asked", packaged: res.packaged });
        if (res.granted && loadSeq.current === seq) load(target, { record: false });
      })
      .catch((err: unknown) => {
        settle(null);
        if (
          err instanceof ApiError &&
          (err.code === "shell_unreachable" || err.code === "desktop_shell_only")
        )
          setShellUnreachable(true);
        else setBoxRefusal({ path: target, text: accessAskRefused(err) });
      });
  };

  /**
   * Opens the Privacy & Security pane the box names. Refused, the box stays and says so beside
   * its buttons, exactly as for "Allow access"; a new attempt clears the sentence that was
   * about the last one.
   */
  const openSystemSettings = (pane: DesktopPrivacyPane) => {
    const target = view.path;
    setBoxRefusal(null);
    void api
      .openPrivacySettings(pane)
      .catch((err: unknown) => setBoxRefusal({ path: target, text: openSettingsRefused(err) }));
  };

  /** The address bar becomes a path field holding the folder on screen, ready to be typed over. */
  const editAddress = () => {
    setAddressDraft(view.listing?.path ?? view.path);
    setAddressEditing(true);
    // The sentence described the last attempt, and this field holds a path of its own now.
    setAddressRefusal(null);
    addressAttempt.current += 1;
    // The field replaces the segments and the caret before them, menu and all.
    setRootMenuOpen(false);
  };

  /** A location from the address bar's root menu: opened like a sidebar place, as a visit. */
  const openLocation = (path: string) => {
    setRootMenuOpen(false);
    setSidebarOpen(false);
    load(path);
    // The panel is gone and took focus with it; the list is where the keyboard picks up.
    listRef.current?.focus();
  };

  /** Leaves the field as it was: Escape, or focus moving elsewhere, as in Explorer. */
  const cancelAddress = () => {
    setAddressEditing(false);
    setAddressRefusal(null);
    addressAttempt.current += 1;
  };

  const commitAddress = () => {
    const target = resolveGoTo(addressDraft, homeListing?.path ?? null);
    setAddressEditing(false);
    setAddressRefusal(null);
    listRef.current?.focus();
    if (target === "" || target === view.listing?.path) return;
    const attempt = (addressAttempt.current += 1);
    load(target, {
      // A path that is not there (or not a path) keeps the finder where it was; a folder that
      // is there and refuses to be read is somewhere, and the pane says why it shows nothing.
      onError: (err) => {
        // The field is back to the old path and this answer is for text nothing holds any more:
        // the user has taken the field back or left it, and that is theirs to finish.
        if (attempt !== addressAttempt.current) return true;
        if (err instanceof ApiError && err.code === "dir_permission_denied") return false;
        // A typo is what lands here, and the field is where it is fixed: the field comes back
        // holding the text that was typed — selected, as when the field is opened — and the
        // reason stays under the bar. The list keeps the folder it did show; nothing claims the
        // one that was asked for.
        setAddressRefusal(refusalText(err));
        setAddressEditing(true);
        return true;
      },
    });
  };

  /**
   * Whether `path` on machine `m` is in that machine's Quick access. For the machine being
   * browsed that is the list the sidebar shows; another machine's defaults are unknown from
   * here (its home is not listed), so only the folders added there count.
   */
  const inQuickAccess = (path: string, m: string | null): boolean =>
    (m === machine ? quickAccess : quickAccessPlaces([], loadQuickAccess(m))).some(
      (p) => p.path === path,
    );

  const editQuickAccess = (path: string, m: string | null, add: boolean) => {
    const base = m === machine ? defaults : [];
    const current = loadQuickAccess(m);
    const next = add
      ? addToQuickAccess(current, base, path)
      : removeFromQuickAccess(current, base, path);
    if (next === current) return;
    saveQuickAccess(m, next);
    setQuickAccessVersion((v) => v + 1);
  };

  const closeMenu = () => {
    menu.close();
    setMenuTarget(null);
  };

  const runMenuItem = (item: FinderMenuItem, target: FinderMenuTarget) => {
    closeMenu();
    switch (item) {
      case "open":
        if (target.machine === machine) load(target.path);
        else switchMachine(target.machine, target.path);
        break;
      case "choose":
        onChoose(target.path, target.machine);
        return;
      case "newFolder":
        // The menu only carries this row for the folder on screen of this server (see the
        // panel's item filter), so there is nothing to re-root: the box opens where we stand.
        startNewFolder();
        break;
      case "delete":
        // Likewise this server's own folders only; what goes is the row the menu stands on —
        // the folder itself, or the folder on screen when the menu came from empty space.
        askDelete(target.path, target.machine);
        break;
      case "addToQuickAccess":
      case "removeFromQuickAccess":
        editQuickAccess(target.path, target.machine, item === "addToQuickAccess");
        break;
      case "copyPath":
        // A menu row cannot show the copy button's own feedback — the panel closes out from
        // under it — so a toast confirms, as the Files panel's copy-path row does.
        void writeClipboard(target.path).then((ok) => ok && toastSuccess(S.common.copied));
        break;
      case "refresh":
        refresh();
        break;
    }
    // The panel is gone and took focus with it; the list is where the keyboard picks up.
    listRef.current?.focus();
  };

  const menuLabel = (item: FinderMenuItem, target: FinderMenuTarget): string => {
    switch (item) {
      case "open":
        return f.open;
      case "choose":
        return target.kind === "here" ? f.chooseCurrent : f.chooseThis;
      case "newFolder":
        return f.newFolder;
      case "delete":
        return f.deleteFolder;
      case "addToQuickAccess":
        return f.addToQuickAccess;
      case "removeFromQuickAccess":
        return f.removeFromQuickAccess;
      case "copyPath":
        return f.copyPath;
      case "refresh":
        return f.refresh;
    }
  };

  /**
   * What a gesture landed on, read from the data attributes the rows, places and the list
   * itself carry. The list's own empty space stands for the folder on screen; anything else
   * (the text fields, the toolbar) resolves to nothing, so its native menu — paste, for a
   * path — is left alone.
   */
  const menuTargetAt = (
    at: EventTarget | null,
  ): { target: FinderMenuTarget; el: HTMLElement } | null => {
    // A text field keeps its own menu: the name box sits inside the list's box, so without
    // this the folder behind it would answer a right-click the field was asked.
    if (at instanceof Element && at.closest("input, textarea") !== null) return null;
    const el =
      at instanceof Element
        ? at.closest<HTMLElement>("[data-finder-path], [data-finder-here]")
        : null;
    if (el === null) return null;
    const path = el.dataset.finderPath;
    if (path === undefined) {
      const here = view.listing?.path;
      return here === undefined ? null : { target: { kind: "here", path: here, machine }, el };
    }
    const on = el.dataset.finderMachine;
    return {
      target: {
        kind: el.dataset.finderKind === "file" ? "file" : "folder",
        path,
        machine: on === undefined ? machine : on === "" ? null : on,
      },
      el,
    };
  };

  /** Secondary click, touch press-and-hold and the replayed click after it, for the whole finder. */
  const menuProps = {
    onContextMenu: (e: ReactMouseEvent) => {
      const hit = menuTargetAt(e.target);
      if (hit === null) return;
      // A list row the menu opens on becomes the selection, as in Explorer — so Choose in the
      // footer and the menu's own rows agree about which folder is meant.
      if (hit.target.kind === "folder" && hit.el.getAttribute("role") === "option") {
        setSelected(hit.target.path);
      }
      // Before the hook reads it: a keyboard-synthesized contextmenu is anchored at this box.
      menu.rowRef(hit.el);
      setMenuTarget(hit.target);
      menu.rowProps.onContextMenu(e);
    },
    onPointerDown: (e: ReactPointerEvent) => {
      // Only a press-and-hold opens from here; a mouse arrives through onContextMenu.
      if (!isLongPressPointer(e.pointerType)) return;
      const hit = menuTargetAt(e.target);
      if (hit === null) return;
      menu.rowRef(hit.el);
      setMenuTarget(hit.target);
      menu.rowProps.onPointerDown(e);
    },
    onPointerMove: menu.rowProps.onPointerMove,
    onPointerUp: menu.rowProps.onPointerUp,
    onPointerCancel: menu.rowProps.onPointerCancel,
    // A touch screen replays the held press as a click once the finger lifts, and a tap on a
    // row opens it: swallowed here so opening the menu does not also open the folder.
    onClickCapture: (e: ReactMouseEvent) => {
      if (!menu.consumeLongPressClick()) return;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  /** Shift+F10 / the menu key from the list: the selected row's menu, or the open folder's. */
  const openMenuFromList = () => {
    const row = selIndex === -1 ? null : document.getElementById(`${listId}-${selIndex}`);
    const el = row ?? listRef.current;
    if (el === null) return;
    const target: FinderMenuTarget | null =
      selectedEntry !== null
        ? { kind: isFolder(selectedEntry) ? "folder" : "file", path: selectedEntry.path, machine }
        : view.listing !== null
          ? { kind: "here", path: view.listing.path, machine }
          : null;
    if (target === null) return;
    menu.rowRef(el);
    setMenuTarget(target);
    const r = el.getBoundingClientRect();
    // A row hangs the panel off its own box; the whole list, off its top-left corner.
    menu.openAt(
      row !== null
        ? { top: r.top, bottom: r.bottom, left: r.left + 24, right: r.left + 24 }
        : { top: r.top + 8, bottom: r.top + 8, left: r.left + 24, right: r.left + 24 },
    );
  };

  const run = (action: FinderAction) => {
    switch (action) {
      case "down":
      case "up": {
        const i = stepSelection(entries, selIndex, action === "down" ? 1 : -1);
        const entry = entries[i];
        if (entry !== undefined) setSelected(entry.path);
        return;
      }
      case "first":
      case "last": {
        const entry = entries[stepSelection(entries, -1, action === "first" ? 1 : -1)];
        if (entry !== undefined) setSelected(entry.path);
        return;
      }
      case "open":
        if (selectedEntry !== null && isFolder(selectedEntry)) openEntry(selectedEntry.path);
        return;
      case "parent":
        goParent();
        return;
      case "back":
        step(-1);
        return;
      case "forward":
        step(1);
        return;
      case "goto":
        if (addressEditing) {
          cancelAddress();
          listRef.current?.focus();
        } else editAddress();
        return;
      case "choose":
        choose();
        return;
      case "refresh":
        refresh();
        return;
    }
  };

  const typeSelect = (ch: string) => {
    const now = Date.now();
    const prev = typed.current;
    const text = now - prev.at > TYPE_SELECT_RESET_MS ? ch : prev.text + ch;
    typed.current = { text, at: now };
    const entry = entries[typeSelectIndex(entries, text.trimStart())];
    if (entry !== undefined) setSelected(entry.path);
  };

  /**
   * One key map for the whole finder. The list owns its arrows, Enter and type-to-select; the
   * filter box steers the list with Up/Down like a combobox; the Finder chords work from
   * anywhere except that a text field keeps its own ⌘/Ctrl+arrows (they move the caret there).
   */
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    const target = e.target as HTMLElement;
    const inList = target === listRef.current;
    const action = finderKeyAction(e, isMac, inList);
    // F5 is the finder's wherever focus is in it — a typed path and a menu portaled out of it
    // included: let through, it reloads the whole app and the dialog with it.
    if (action === "refresh") {
      e.preventDefault();
      e.stopPropagation();
      run(action);
      return;
    }
    // A menu portaled to body is still a React child of the band that opened it (the address
    // bar's root menu is the toolbar's), so its keys bubble through here: its arrows and Enter
    // are the menu's, not the list's.
    if (!e.currentTarget.contains(target)) return;
    const inFilter = target === filterRef.current;
    if (inList && isContextMenuKey(e)) {
      e.preventDefault();
      openMenuFromList();
      return;
    }
    // The address field is a path being typed: only its own chords (which close it) apply.
    const inAddress = target === addressRef.current;
    if (action === null) {
      if (inList && isTypeSelectKey(e)) {
        e.preventDefault();
        typeSelect(e.key);
      }
      return;
    }
    if (inAddress && action !== "goto") return;
    const listKey = action === "up" || action === "down" || action === "first" || action === "last";
    if (listKey && !inList && !inFilter) return;
    if ((action === "open" || action === "parent") && inFilter) return;
    e.preventDefault();
    e.stopPropagation();
    run(action);
  };

  const permissionDenied =
    view.error instanceof ApiError && view.error.code === "dir_permission_denied";
  const hasRows = view.error === null && entries.length > 0;

  const sideRow = ({
    key,
    icon,
    label,
    title: fullTitle,
    active,
    onClick,
    extra,
    disabled = false,
    folder,
    onRemove,
  }: {
    key: string;
    icon: string;
    label: string;
    title: string;
    active: boolean;
    onClick: () => void;
    extra?: ReactNode;
    disabled?: boolean;
    /** The folder the row opens, and its machine: what the context menu acts on. Machine rows have none. */
    folder?: { path: string; machine: string | null };
    /** Quick access rows: the hover button that takes the row out. */
    onRemove?: () => void;
  }) => (
    <li
      key={key}
      className="group relative"
      {...(folder !== undefined
        ? {
            "data-finder-path": folder.path,
            "data-finder-kind": "folder",
            ...(folder.machine !== machine ? { "data-finder-machine": folder.machine ?? "" } : {}),
          }
        : {})}
    >
      <button
        type="button"
        data-tooltip={fullTitle}
        // A row whose hint is the path says more than the name it shows, so it opens over it.
        data-tooltip-extra={fullTitle !== label || undefined}
        disabled={disabled}
        aria-current={active ? "location" : undefined}
        data-finder-focus
        onClick={() => {
          setSidebarOpen(false);
          onClick();
        }}
        className={`flex w-full items-center ${ICON_GAP.menu} rounded-md px-2 py-1 text-left text-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
          onRemove !== undefined ? "pr-7" : ""
        } ${
          active
            ? "bg-fg/7 text-fg"
            : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800/60"
        }`}
      >
        <GlyphIcon d={icon} size={ICON_SIZE.rowLead} className="shrink-0 text-gray-400" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {extra}
      </button>
      {/* Revealed on hover and on keyboard focus; a touch screen removes through the row's
          press-and-hold menu instead, which offers the same action. */}
      {onRemove !== undefined && (
        <button
          type="button"
          aria-label={f.removeNamed(label)}
          data-tooltip={f.removeFromQuickAccess}
          onClick={onRemove}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 opacity-0 transition-opacity duration-150 hover:text-gray-800 focus-visible:opacity-100 group-hover:opacity-100 dark:text-gray-500 dark:hover:text-gray-200"
        >
          <CloseIcon size={10} />
        </button>
      )}
    </li>
  );

  const sideHeading = (text: string, action?: ReactNode) => (
    <div className="flex items-center justify-between px-2 pb-1 pt-3 first:pt-0">
      <p className="text-xs font-medium text-gray-400 dark:text-gray-500">{text}</p>
      {action}
    </div>
  );

  const placeLabel = (place: Place): string => {
    switch (place.key) {
      case "home":
      case "folder":
        return place.label;
      case "desktop":
      case "documents":
      case "downloads":
      case "pictures":
        // Finder's Chinese word for Documents is not Explorer's or Files': each machine's own.
        return place.key === "documents" && platform === "darwin"
          ? f.documentsMac
          : f.places[place.key];
      default:
        return locationName(place, f);
    }
  };

  const currentFolder = view.listing?.path ?? null;
  const canAddCurrent = currentFolder !== null && !inQuickAccess(currentFolder, machine);

  const sidebar = (
    <aside
      className={`${
        sidebarOpen ? "absolute inset-y-0 left-0 z-10 flex w-64 shadow-xl" : "hidden"
      } shrink-0 flex-col overflow-y-auto border-r border-gray-200 bg-gray-50 px-2 py-3 sm:static sm:flex sm:w-48 sm:shadow-none dark:border-gray-800 dark:bg-gray-950`}
    >
      {/* Quick access stays up, even emptied, while there is a folder on screen to add back. */}
      {(quickAccess.length > 0 || currentFolder !== null) && (
        <>
          {sideHeading(
            f.quickAccess,
            currentFolder !== null && canAddCurrent && (
              <button
                type="button"
                aria-label={f.addCurrentToQuickAccess}
                data-tooltip={f.addCurrentToQuickAccess}
                onClick={() => editQuickAccess(currentFolder, machine, true)}
                className="rounded p-0.5 text-gray-400 transition-colors duration-150 hover:text-gray-800 dark:text-gray-500 dark:hover:text-gray-200"
              >
                <GlyphIcon d={PLUS_ICON} size={ICON_SIZE.inlineGlyph} />
              </button>
            ),
          )}
          <ul className="space-y-0.5">
            {quickAccess.map((place) =>
              sideRow({
                key: `quick:${place.path}`,
                icon: PLACE_ICON[place.key],
                label: placeLabel(place),
                title: place.path,
                active: view.path === place.path,
                onClick: () => load(place.path),
                folder: { path: place.path, machine },
                onRemove: () => editQuickAccess(place.path, machine, false),
              }),
            )}
          </ul>
        </>
      )}
      {/* The machine's locations, apart from Quick access as every file manager keeps them:
          Windows' drives under This PC, a Mac's volumes or a Linux root and its mounts under
          Locations. */}
      {locations.length > 0 && (
        <>
          {sideHeading(homeListing?.platform === "win32" ? f.thisPc : f.locations)}
          <ul className="space-y-0.5">
            {locations.map((place) =>
              sideRow({
                key: `location:${place.path}`,
                icon: PLACE_ICON[place.key],
                label: placeLabel(place),
                title: place.path,
                active: view.path === place.path,
                onClick: () => load(place.path),
                folder: { path: place.path, machine },
              }),
            )}
          </ul>
        </>
      )}
      {recents.length > 0 && (
        <>
          {sideHeading(f.recent)}
          <ul className="space-y-0.5">
            {recents.map((r) =>
              sideRow({
                key: `recent:${r.machineId ?? ""}:${r.path}`,
                icon: ICONS.clock,
                label: nameOnMachine(
                  baseName(r.path),
                  r.machineId === null ? null : machineLabel(machines, r.machineId),
                ),
                title: r.path,
                active: r.machineId === machine && view.path === r.path,
                onClick: () =>
                  r.machineId === machine ? load(r.path) : switchMachine(r.machineId, r.path),
                folder: { path: r.path, machine: r.machineId },
              }),
            )}
          </ul>
        </>
      )}
      {/* Choosing a machine re-roots the finder at that machine's home: a path is only
          meaningful on the machine it is on, so carrying the current one across would be a
          path that likely does not exist there. */}
      {machineSection && (
        <>
          {sideHeading(f.machines)}
          <ul className="space-y-0.5">
            {machines.map((entry, index) =>
              sideRow({
                key: entry.selectable
                  ? `machine:${entry.id ?? "local"}`
                  : `machine-unusable:${index}`,
                icon: MACHINE_ICON,
                label: entry.label,
                title: entry.label,
                active: entry.selectable && entry.id === machine,
                onClick: () => {
                  if (entry.id !== machine) switchMachine(entry.id);
                },
                extra: entry.local ? (
                  <span className="shrink-0 text-xs text-gray-400">{S.chat.workspaceHere}</span>
                ) : entry.reason !== undefined ? (
                  // A machine that cannot be browsed says why on its own row, where the
                  // question is asked.
                  <span className="shrink-0 text-xs text-gray-400 dark:text-gray-500">
                    {S.chat.workspaceMachineWhy[entry.reason]}
                  </span>
                ) : undefined,
                disabled: !entry.selectable,
              }),
            )}
          </ul>
        </>
      )}
    </aside>
  );

  const shortcut = (mac: string, other: string) => (isMac ? mac : other);
  const editChord = shortcut("⌘⇧G", "Ctrl+Shift+G");
  const parentPath = view.listing?.parent ?? parentOf(view.path);

  /**
   * The address bar: one boxed, input-like control, so it reads as the path and not as more
   * toolbar. At rest it holds the path as segments — a segment opens that folder — and a click
   * anywhere else in it (the folder mark, the current folder, the empty stretch after it) turns
   * it into a text field holding the whole path, as Explorer's does. Enter goes there, Escape or
   * leaving the field puts the segments back. Where the machine reported its locations, a caret
   * between the folder mark and the path opens them as a menu; the field replaces it along with
   * the segments.
   */
  const addressBar = (
    <div
      className={`flex h-8 min-w-0 flex-1 items-center rounded-md border bg-white transition-colors duration-150 dark:bg-gray-900 ${
        addressEditing
          ? "border-gray-400 dark:border-gray-500"
          : "border-gray-300 hover:border-gray-400 dark:border-gray-700 dark:hover:border-gray-600"
      }`}
    >
      {addressEditing ? (
        <input
          ref={addressRef}
          autoFocus
          value={addressDraft}
          aria-label={f.address}
          placeholder={f.addressPlaceholder}
          {...noAutofill}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setAddressDraft(e.target.value)}
          onBlur={cancelAddress}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              commitAddress();
            } else if (e.key === "Escape") {
              // Puts the segments back; it does not close the finder.
              e.stopPropagation();
              cancelAddress();
              listRef.current?.focus();
            }
          }}
          className="h-full min-w-0 flex-1 rounded-md bg-transparent px-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-gray-100"
        />
      ) : (
        <>
          <button
            type="button"
            aria-label={f.editPath}
            data-tooltip={`${f.editPath} (${editChord})`}
            onClick={editAddress}
            className="flex h-full shrink-0 items-center pl-2.5 pr-1 text-gray-400 transition-colors duration-150 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-200"
          >
            <GlyphIcon d={ICONS.folder} size={ICON_SIZE.inlineGlyph} />
          </button>
          {/* The machine's locations, one click from any folder, the way Explorer's address bar
              drops its root list from the arrow at its head. It sits before the path rather
              than in it: the path scrolls to its end, so a root segment can be out of sight —
              on a phone above all, where the sidebar that also lists them is a drawer. */}
          {locations.length > 0 && (
            <Dropdown
              open={rootMenuOpen}
              setOpen={setRootMenuOpen}
              portal={{ direction: "down", align: "left" }}
              className="flex h-full shrink-0 items-center"
              menuClass="w-max min-w-40 max-w-[calc(100vw-2rem)]"
              button={
                <button
                  type="button"
                  aria-label={f.switchLocation}
                  aria-haspopup="menu"
                  aria-expanded={rootMenuOpen}
                  // Its hint would only cover the menu it names while that is open.
                  {...(rootMenuOpen ? {} : { "data-tooltip": f.switchLocation })}
                  onClick={() => setRootMenuOpen((v) => !v)}
                  className="flex h-full items-center px-1.5 text-fg-subtle transition-colors duration-150 hover:text-fg"
                >
                  <ChevronDown size={ICON_SIZE.caret} />
                </button>
              }
            >
              <Menu density="sm" label={f.switchLocation}>
                {locations.map((place) => (
                  <MenuItem
                    key={place.path}
                    glyph={PLACE_ICON[place.key]}
                    label={placeLabel(place)}
                    onSelect={() => openLocation(place.path)}
                  />
                ))}
              </Menu>
            </Dropdown>
          )}
          <nav
            ref={crumbsRef}
            aria-label={f.path}
            className="min-w-0 overflow-x-auto [scrollbar-width:none]"
          >
            <ol className="flex items-center whitespace-nowrap text-sm">
              {crumbs.map((crumb, i) => {
                const last = i === crumbs.length - 1;
                return (
                  <li key={crumb.path} className="flex items-center">
                    {i > 0 && crumb.label !== "" && (
                      <span className="px-0.5 text-gray-300 dark:text-gray-600" aria-hidden>
                        ›
                      </span>
                    )}
                    <button
                      type="button"
                      // The folder already on screen has nowhere to go: clicking it edits the
                      // path instead, like the rest of the bar.
                      onClick={last ? editAddress : () => load(crumb.path)}
                      {...(last
                        ? {
                            "aria-current": "page" as const,
                            "data-tooltip": `${f.editPath} (${editChord})`,
                            "data-tooltip-extra": true,
                          }
                        : {})}
                      className={`rounded px-1 py-0.5 transition-colors duration-150 ${
                        last
                          ? "text-gray-900 dark:text-gray-100"
                          : "text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
                      }`}
                    >
                      {crumb.label}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          {/* The empty stretch after the path: the widest click target for typing one. A
              pointer affordance only — the folder mark above is the same action for the
              keyboard, and ⌘⇧G / Ctrl+Shift+G reaches it from anywhere. */}
          <div
            aria-hidden
            data-tooltip={`${f.editPath} (${editChord})`}
            onClick={editAddress}
            className="h-full min-w-6 flex-1 cursor-text"
          />
        </>
      )}
    </div>
  );

  const toolbar = (
    <div className="flex items-center gap-2 border-b border-gray-200 px-2 py-2 dark:border-gray-800">
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          className={`${navButtonClass} sm:hidden`}
          aria-label={sidebarOpen ? f.hideSidebar : f.showSidebar}
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen((v) => !v)}
        >
          <GlyphIcon d={SIDEBAR_ICON} size={ICON_SIZE.iconButton} />
        </button>
        <button
          type="button"
          className={navButtonClass}
          disabled={!canGoBack(history)}
          data-tooltip={`${f.back} (${shortcut("⌘[", "Ctrl+[")})`}
          aria-label={f.back}
          onClick={() => step(-1)}
        >
          <GlyphIcon d={ICONS.arrowLeftCentered} size={ICON_SIZE.iconButton} />
        </button>
        <button
          type="button"
          className={navButtonClass}
          disabled={!canGoForward(history)}
          data-tooltip={`${f.forward} (${shortcut("⌘]", "Ctrl+]")})`}
          aria-label={f.forward}
          onClick={() => step(1)}
        >
          <GlyphIcon d={ICONS.arrowRightCentered} size={ICON_SIZE.iconButton} />
        </button>
        <button
          type="button"
          className={navButtonClass}
          disabled={parentPath === null}
          data-tooltip={`${f.up} (${shortcut("⌘↑", "Alt+↑")})`}
          aria-label={f.up}
          onClick={goParent}
        >
          <GlyphIcon d={UP_ICON} size={ICON_SIZE.iconButton} />
        </button>
        {/* Refresh is also on the list's context menu, which is where a phone reaches it. */}
        <button
          type="button"
          className={`${navButtonClass} hidden sm:block`}
          disabled={currentFolder === null && view.error === null}
          data-tooltip={f.refresh}
          aria-label={f.refresh}
          onClick={refresh}
        >
          <GlyphIcon d={ICONS.refresh} size={ICON_SIZE.iconButton} />
        </button>
        {/* Like Refresh, the phone reaches this from the list's context menu — the toolbar
            keeps only the navigation there, where the address bar needs the width. */}
        {canCreateFolder && (
          <button
            type="button"
            className={`${navButtonClass} hidden sm:block`}
            data-tooltip={f.newFolder}
            aria-label={f.newFolder}
            onClick={startNewFolder}
          >
            <GlyphIcon d={ICONS.folderPlus} size={ICON_SIZE.iconButton} />
          </button>
        )}
        {/* Delete sits beside it — the same filesystem work, on the row that is picked rather
            than on the folder on screen — and a phone reaches both from the list's context
            menu, where the toolbar keeps only the navigation. */}
        {deletableSelection !== null && (
          <button
            type="button"
            className={`${navButtonClass} hidden sm:block`}
            data-tooltip={f.deleteFolder}
            aria-label={f.deleteFolder}
            onClick={() => askDelete(deletableSelection, machine)}
          >
            <GlyphIcon d={ICONS.trash} size={ICON_SIZE.iconButton} />
          </button>
        )}
      </div>
      {/* The address field and the sentence it can leave behind: the sentence sits under the
          field the path was typed into, so the reason and the thing to fix are one block. It is
          clipped rather than wrapped past two lines so the toolbar keeps its height. */}
      <div className="min-w-0 flex-1">
        {addressBar}
        {addressRefusal !== null && (
          <p
            role="alert"
            data-testid="finder-address-refusal"
            data-tooltip={addressRefusal}
            data-tooltip-content="text"
            className={`mt-1 px-2.5 line-clamp-2 break-words text-xs ${toneInk.danger}`}
          >
            {addressRefusal}
          </p>
        )}
      </div>
      <label className="relative flex shrink-0 items-center">
        <GlyphIcon
          d={FILTER_ICON}
          size={ICON_SIZE.inlineGlyph}
          className="pointer-events-none absolute left-2 text-gray-400"
        />
        <input
          ref={filterRef}
          type="search"
          value={filter}
          placeholder={f.filter}
          aria-label={f.filter}
          aria-controls={listId}
          {...noAutofill}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              run("open");
            } else if (e.key === "Escape" && filter !== "") {
              // Clear first; only an empty filter lets Escape through to close the finder.
              e.stopPropagation();
              setFilter("");
            }
          }}
          className="h-8 w-20 rounded-md border border-gray-300 bg-white pl-7 pr-2 text-sm text-gray-700 placeholder:text-gray-400 focus:border-gray-400 focus:outline-none sm:w-40 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
        />
      </label>
    </div>
  );

  let body: ReactNode;
  if (view.error !== null) {
    // A refused folder says whose permission is missing and offers what can get it (see
    // deniedBox); any other failure names itself and offers Retry.
    const denied = permissionDenied
      ? deniedBox({
          platform,
          desktopShell: inShell && !shellUnreachable,
          machine,
          ask: access?.path === view.path ? access.ask : { phase: "idle" },
        })
      : null;
    const settingsPane = denied?.settings ?? null;
    body = (
      <div className="p-4">
        <NoticeStrip
          tone={denied !== null ? "attention" : "danger"}
          className="rounded-md border px-3 py-2.5 text-sm"
        >
          <p className="font-medium">{denied !== null ? f.deniedTitle : f.loadFailed}</p>
          <p className="mt-1 text-xs leading-5">
            {denied !== null ? f[denied.text] : apiErrorText(view.error)}
          </p>
          <p className="mt-1 break-all font-mono text-xs opacity-80">{view.path}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {denied !== null && denied.allow !== "none" && (
              <Button
                size="sm"
                variant="primary"
                disabled={denied.allow === "waiting" || loading}
                onClick={askAccess}
              >
                {denied.allow === "waiting" ? f.allowAccessWaiting : f.allowAccess}
              </Button>
            )}
            {settingsPane !== null && (
              <Button size="sm" variant="primary" onClick={() => openSystemSettings(settingsPane)}>
                {f.openSystemSettings}
              </Button>
            )}
            {(denied === null || denied.retry) && (
              <Button
                size="sm"
                disabled={loading}
                onClick={() => load(view.path, { record: false })}
              >
                {S.common.retry}
              </Button>
            )}
          </div>
          {denied !== null && boxRefusal?.path === view.path && (
            <p
              role="alert"
              data-testid="finder-box-refusal"
              data-tooltip={boxRefusal.text}
              data-tooltip-content="text"
              className={`mt-2 line-clamp-2 break-words text-xs ${toneInk.danger}`}
            >
              {boxRefusal.text}
            </p>
          )}
        </NoticeStrip>
      </div>
    );
  } else if (view.listing === null) {
    body = <p className="px-4 py-3 text-xs text-gray-400">{S.common.loading}</p>;
  } else if (entries.length === 0 && !newFolderOpen) {
    body = (
      <p className="px-4 py-3 text-xs text-gray-400">
        {filter.trim() !== "" ? f.noMatch(filter.trim()) : f.empty}
      </p>
    );
  } else {
    // The name box rides at the head of the list, where the folder it will make will appear, and
    // an otherwise-empty folder shows it instead of "this folder is empty". A refused name is
    // said under the box itself (`role="alert"`, danger ink, two lines at most with the whole of
    // it on hover — a server's reason runs long), inside the field's own column so it wraps
    // where the name does rather than under the folder glyph.
    const newFolderRow = newFolderOpen ? (
      <div className="flex select-none items-start gap-1 py-1 pl-3 pr-2">
        <div className="flex h-6 shrink-0 items-center">
          <GlyphIcon d={ICONS.folder} size={ICON_SIZE.rowLead} className="text-gray-400" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <input
            ref={newFolderRef}
            value={newFolderName}
            aria-label={f.newFolder}
            placeholder={f.newFolderName}
            data-tooltip={f.newFolderHint}
            disabled={creating}
            {...noAutofill}
            onChange={(e) => {
              setNewFolderName(e.target.value);
              // The sentence was about the name that was refused, and this is another one.
              setNewFolderRefusal(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                // The finder's own Enter opens the selected folder; this Enter makes the folder.
                e.stopPropagation();
                createFolder();
              } else if (e.key === "Escape") {
                // Escape closes the box, not the finder (see the wrapper's key map).
                e.preventDefault();
                e.stopPropagation();
                setNewFolderOpen(false);
              }
            }}
            // Focus moving away — to the list, to another control — abandons the new folder, the
            // way Explorer's does; a request already in flight is left to finish. The sentence
            // goes with the box: nothing was written, and nothing is left on screen claiming it
            // was.
            onBlur={() => {
              if (!creating) setNewFolderOpen(false);
            }}
            className="h-6 w-full min-w-0 rounded-sm border border-gray-300 bg-white px-1.5 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-gray-400 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
          />
          {newFolderRefusal !== null && (
            <p
              role="alert"
              data-tooltip={S.common.refused(newFolderRefusal)}
              data-tooltip-content="text"
              className={`line-clamp-2 mt-1 break-words pl-1.5 text-xs ${toneInk.danger}`}
            >
              {S.common.refused(newFolderRefusal)}
            </p>
          )}
        </div>
      </div>
    ) : null;
    body = (
      <>
        {newFolderRow}
        {entries.length === 0
          ? null
          : entries.map((entry, i) => {
              const folder = isFolder(entry);
              const isSel = i === selIndex;
              const accent = isSel && listFocused;
              return (
                <div
                  key={entry.path}
                  id={`${listId}-${i}`}
                  role="option"
                  // Named by the folder alone: the date and the enter button are the row's furniture.
                  aria-label={entry.name}
                  aria-selected={isSel}
                  aria-disabled={folder ? undefined : true}
                  data-tooltip={folder ? entry.path : f.fileNotSelectable}
                  // A file row is not selectable: that is what its hint says, and the name it
                  // shows cannot.
                  data-tooltip-extra={!folder}
                  data-finder-path={entry.path}
                  data-finder-kind={folder ? "folder" : "file"}
                  onClick={() => {
                    if (!folder) return;
                    if (isCoarsePointer()) openEntry(entry.path);
                    else setSelected(entry.path);
                  }}
                  onDoubleClick={() => folder && openEntry(entry.path)}
                  className={`flex select-none items-center ${ICON_GAP.menu} py-1 pl-3 pr-2 text-sm ${
                    !folder
                      ? "cursor-default text-gray-400 dark:text-gray-600"
                      : isSel
                        ? listFocused
                          ? "bg-accent text-accent-fg"
                          : "bg-fg/7 text-fg"
                        : "cursor-default text-gray-800 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800/60"
                  }`}
                >
                  <GlyphIcon
                    d={folder ? ICONS.folder : ICONS.file}
                    size={ICON_SIZE.rowLead}
                    className={`shrink-0 ${accent ? "" : "text-gray-400"}`}
                  />
                  <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                  <span
                    className={`hidden w-36 shrink-0 text-xs tabular-nums sm:block ${accent ? "" : "text-gray-400 dark:text-gray-500"}`}
                  >
                    {entry.mtime !== undefined
                      ? formatDateTime(new Date(entry.mtime).toISOString())
                      : "—"}
                  </span>
                  {/* A second way into a folder beside the double click — one a touch screen, a
              trackpad and a first-time user all find. Out of the tab order: the list's own
              Enter is the keyboard's way in. A file keeps the slot empty so dates line up. */}
                  {folder ? (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={f.openFolder(entry.name)}
                      data-tooltip={f.open}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEntry(entry.path);
                      }}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className={`flex w-6 shrink-0 justify-center rounded py-0.5 transition-colors duration-150 ${
                        accent
                          ? "text-current"
                          : "text-gray-400 hover:text-gray-900 dark:text-gray-500 dark:hover:text-gray-100"
                      }`}
                    >
                      <GlyphIcon d={ENTER_ICON} size={ICON_SIZE.inlineGlyph} />
                    </button>
                  ) : (
                    <span className="w-6 shrink-0" aria-hidden />
                  )}
                </div>
              );
            })}
      </>
    );
  }

  const clear = clearButton({
    offered: onClear !== undefined,
    stateDir: agentState !== null && agentState.agentId === agentId ? agentState.dir : null,
    machine,
  });

  // The key map reaches the footer's buttons too, so F5 from Choose refreshes rather than
  // reloading the app; `contents` keeps the wrapper out of the footer's own row layout.
  const footer = (
    <div className="contents" onKeyDown={onKeyDown}>
      {/* The host's "no folder" choice: a plain text button whatever is chosen now; the folder a
          temporary Workspace would get is its tooltip. */}
      {clear !== null && (
        <Button
          size="sm"
          title={clear.fullPath ?? clearTitle}
          data-tooltip-extra
          className="mr-auto min-w-0 self-center"
          onClick={() => onClear?.(machine)}
        >
          <span className="min-w-0 truncate">{clearLabel}</span>
        </Button>
      )}
      {/* The buttons keep their width; on a phone the button beside them truncates instead. */}
      <Button size="sm" className="shrink-0 self-center whitespace-nowrap" onClick={onClose}>
        {S.common.cancel}
      </Button>
      <Button
        size="sm"
        variant="primary"
        className="shrink-0 self-center whitespace-nowrap"
        disabled={chooseTarget === null || loading}
        title={chooseTarget ?? undefined}
        data-tooltip-extra
        onClick={choose}
      >
        {f.choose}
      </Button>
    </div>
  );

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      // No title bar: Cancel in the footer (and Escape, and the backdrop) is the way out, and
      // the title still names the dialog for assistive tech.
      headerless
      bare
      fullScreenOnPhone
      widthClass="sm:h-[min(36rem,85vh)] sm:max-w-3xl"
      footer={footer}
    >
      <div className="flex min-h-0 flex-1 flex-col" onKeyDown={onKeyDown} {...menuProps}>
        {toolbar}
        <div className="relative flex min-h-0 flex-1">
          {sidebar}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-2 border-b border-gray-100 py-1 pl-3 pr-2 text-xs text-gray-400 dark:border-gray-800 dark:text-gray-500">
              <span className="min-w-0 flex-1 pl-6">{f.columnName}</span>
              <span className="hidden w-36 shrink-0 sm:block">{f.columnModified}</span>
              <span className="w-6 shrink-0" aria-hidden />
            </div>
            <div
              ref={listRef}
              id={listId}
              // Its empty space is the folder on screen, for the context menu.
              data-finder-here=""
              // A listbox only while it holds rows: a message (empty, loading, an error with
              // its Retry) is not an option, and the pane stays focusable either way so the
              // keyboard chords keep working from it. The name box is not an option either, so
              // the list steps out of the role while it is up.
              role={hasRows && !newFolderOpen ? "listbox" : "region"}
              tabIndex={0}
              aria-label={crumbs[crumbs.length - 1]?.label ?? title}
              aria-busy={loading}
              {...(selIndex !== -1 ? { "aria-activedescendant": `${listId}-${selIndex}` } : {})}
              onFocus={() => setListFocused(true)}
              onBlur={() => setListFocused(false)}
              className={`min-h-0 flex-1 overflow-y-auto py-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-400/40 ${
                loading && view.listing !== null ? "opacity-60" : ""
              }`}
            >
              {body}
            </div>
          </div>
        </div>
      </div>
      {/* The context menu: `contents` keeps the wrapper out of the layout — the panel is
          portaled, and it hangs off the point the gesture landed on. */}
      {menuTarget !== null && (
        <Dropdown
          open={menu.open}
          // The target is cleared where the menu really closes (an item ran): a dismiss is not
          // always believed — a touch screen replays the held press as an outside click.
          setOpen={menu.setOpen}
          portal={{ direction: "down", align: "left" }}
          anchorRect={menu.anchor}
          anchorOwner={menu.anchorOwner}
          // A sidebar place hands Escape back to its own button; a list row, which is no
          // control of its own, to the list.
          returnFocus={() =>
            menu.anchorOwner()?.querySelector<HTMLElement>("[data-finder-focus]") ?? listRef.current
          }
          className="contents"
          menuClass="w-max min-w-40 max-w-[calc(100vw-2rem)]"
          button={null}
        >
          <Menu density="sm">
            {finderMenuItems(
              menuTarget,
              inQuickAccess(menuTarget.path, menuTarget.machine),
              // Making and removing a folder are this server's own filesystem work, so both
              // rows are dropped for a target on another machine (one browsed over ssh lists
              // folders and cannot be asked to change them).
              menuTarget.machine === null,
            ).map((item) => (
              <MenuItem
                key={item}
                glyph={MENU_ICON[item]}
                label={menuLabel(item, menuTarget)}
                onSelect={() => runMenuItem(item, menuTarget)}
              />
            ))}
          </Menu>
        </Dropdown>
      )}
      {/* Removing a folder is the finder's one irreversible action, so it is asked for and never
          assumed: the card names the folder, says the rule the server enforces (only an empty
          folder can go) and waits. It stacks over this dialog of its own accord — Modals are
          portaled to body and share one Escape stack — so one Escape closes the card and leaves
          the finder where it was browsing. The card also keeps the server's words when it
          refuses the removal (`refusal`): "not empty" is something the user fixes in the folder
          behind the card, then presses this same button again. */}
      <ConfirmModal
        open={deleteTarget !== null}
        title={f.deleteFolderTitle}
        tone="danger"
        confirmLabel={S.common.delete}
        cancelLabel={S.common.cancel}
        busy={deleting}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteRefusal(null);
        }}
        onConfirm={deleteFolder}
        {...(deleteRefusal !== null ? { refusal: S.common.refused(deleteRefusal) } : {})}
      >
        <p className="break-all text-sm text-gray-600 dark:text-gray-300">
          {deleteTarget !== null ? f.deleteFolderConfirm(baseName(deleteTarget)) : ""}
        </p>
      </ConfirmModal>
    </Modal>
  );
}
