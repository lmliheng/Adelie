/**
 * The notification opt-ins, and the OS permission they depend on.
 *
 * Two separate kinds of notification, each with its own switch and its own stored preference:
 *
 * - **Task completion** (`penguin.notifications`) — a conversation's run ended while the window
 *   was hidden or unfocused, or a remote machine finished connecting
 *   (state/use-completion-notifications.ts).
 * - **To-do completion** (`penguin.todoNotifications`) — one entry of this conversation's
 *   `TODO.json` list was just marked done, whether the reader ticked it or the Agent wrote it
 *   (features/account/session-todos.tsx).
 *
 * Two separate facts decide whether a notification can be shown, and neither implies the
 * other: the user asked for that kind of notification (stored here, registered as browser
 * preferences in lib/install-scope.ts), and the platform granted permission to show them. A
 * browser reports the second as `Notification.permission`, and it starts at "default" — no
 * code path grants it, and on macOS a window that never calls `requestPermission()` is not
 * even listed in System Settings → Notifications.
 *
 * THE PROMPT IS TIED TO THE SWITCH, never to a page load. `requestPermission()` opens the
 * system dialog, an unexpected dialog is reflexively dismissed, and a dismissal is not a
 * question the platform asks twice: once denied, later calls resolve "denied" without
 * prompting and the only way back is the system's own settings. So permission is asked for
 * at the moment the user turns a preference on — an action that already says yes — and the
 * preference is stored only if that request came back granted.
 *
 * The stores follow features/dock/dock-launcher-state.ts: a module-level version counter
 * read through `useSyncExternalStore`, with the value itself read separately, so the
 * settings rows and the app-wide readers stay in step without either owning the state.
 */

/** localStorage key of the task-completion opt-in; only NOTIFICATIONS_ON counts as on. */
export const NOTIFICATIONS_KEY = "penguin.notifications";
/** localStorage key of the to-do-completion opt-in; only NOTIFICATIONS_ON counts as on. */
export const TODO_NOTIFICATIONS_KEY = "penguin.todoNotifications";
const NOTIFICATIONS_ON = "1";
const NOTIFICATIONS_OFF = "0";

/** The storage this preference reads and writes — localStorage, or a stub in tests. */
export type NotificationStorage = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): NotificationStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null; // the accessor itself throws where site data is blocked
  }
}

/** A platform's answer, plus the case where it has no Notification API to answer with. */
export type NotificationAccess = NotificationPermission | "unsupported";

/** What the platform currently allows, read live — the OS may revoke it between renders. */
export function notificationPermission(): NotificationAccess {
  try {
    return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
  } catch {
    return "unsupported";
  }
}

/**
 * Asks the platform for permission, which prompts the user only while the answer is still
 * "default"; an earlier grant or denial resolves immediately with that answer.
 *
 * The resolved value is checked against the live permission because the API has two
 * shapes — the promise of modern browsers and an older callback form that resolves
 * undefined — and a platform that hands back neither still leaves `Notification.permission`
 * correct.
 */
export async function requestNotificationPermission(): Promise<NotificationAccess> {
  if (typeof Notification === "undefined") return "unsupported";
  try {
    const answer = await Notification.requestPermission();
    return answer === "granted" || answer === "denied" || answer === "default"
      ? answer
      : notificationPermission();
  } catch {
    return notificationPermission();
  }
}

/** One notification opt-in store, bound to its own localStorage key. */
interface NotificationPref {
  subscribe(listener: () => void): () => void;
  version(): number;
  read(storage?: NotificationStorage | null): boolean;
  write(enabled: boolean, storage?: NotificationStorage | null): void;
  enable(storage?: NotificationStorage | null): Promise<NotificationAccess>;
}

function createPref(key: string): NotificationPref {
  let version = 0;
  const listeners = new Set<() => void>();
  /**
   * The live value, read from storage once and kept in memory afterwards: the hook that reads
   * it sits in the app layout, which re-renders on every streamed token, and that is no place
   * for a synchronous storage read. As with the launcher's preference, a change made in
   * another tab is not seen until a reload.
   */
  let cache: boolean | null = null;

  const enabledIn = (storage: NotificationStorage | null): boolean => {
    try {
      return storage?.getItem(key) === NOTIFICATIONS_ON;
    } catch {
      return false;
    }
  };

  /** Stores the opt-in and tells everything rendering from it. Never touches OS permission. */
  const write = (enabled: boolean, storage?: NotificationStorage | null): void => {
    const target = storage === undefined ? defaultStorage() : storage;
    try {
      target?.setItem(key, enabled ? NOTIFICATIONS_ON : NOTIFICATIONS_OFF);
    } catch {
      // Private-mode storage failures only cost persistence; this session still updates.
    }
    if (storage === undefined) cache = enabled;
    version += 1;
    for (const listener of listeners) listener();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    version() {
      return version;
    },
    /**
     * Off unless the stored value is exactly "1" — absent, stale or hand-edited all read as
     * off, because turning this on is what triggers a system permission prompt and nothing but
     * an explicit choice should. An explicit storage bypasses the cache.
     */
    read(storage) {
      if (storage !== undefined) return enabledIn(storage);
      if (cache === null) cache = enabledIn(defaultStorage());
      return cache;
    },
    write,
    /**
     * Turning the preference on: permission first, storage only on "granted". Anything else —
     * a denial, a dismissed prompt (which leaves "default"), a platform without the API — is
     * returned for the caller to explain, and leaves the preference off, so the switch never
     * latches on over a notification that cannot be shown.
     */
    async enable(storage) {
      const access = await requestNotificationPermission();
      if (access === "granted") write(true, storage);
      return access;
    },
  };
}

const completionPref = createPref(NOTIFICATIONS_KEY);
const todoPref = createPref(TODO_NOTIFICATIONS_KEY);

export function subscribeNotificationsEnabled(listener: () => void): () => void {
  return completionPref.subscribe(listener);
}

export function notificationsEnabledVersion(): number {
  return completionPref.version();
}

export function readNotificationsEnabled(storage?: NotificationStorage | null): boolean {
  return completionPref.read(storage);
}

export function writeNotificationsEnabled(
  enabled: boolean,
  storage?: NotificationStorage | null,
): void {
  completionPref.write(enabled, storage);
}

export function enableNotifications(
  storage?: NotificationStorage | null,
): Promise<NotificationAccess> {
  return completionPref.enable(storage);
}

export function subscribeTodoNotificationsEnabled(listener: () => void): () => void {
  return todoPref.subscribe(listener);
}

export function todoNotificationsEnabledVersion(): number {
  return todoPref.version();
}

export function readTodoNotificationsEnabled(storage?: NotificationStorage | null): boolean {
  return todoPref.read(storage);
}

export function writeTodoNotificationsEnabled(
  enabled: boolean,
  storage?: NotificationStorage | null,
): void {
  todoPref.write(enabled, storage);
}

export function enableTodoNotifications(
  storage?: NotificationStorage | null,
): Promise<NotificationAccess> {
  return todoPref.enable(storage);
}

/** What the settings rows have to say under the switch, or null when nothing needs saying. */
export type NotificationHint = "unsupported" | "denied" | "dismissed" | null;

/**
 * The hint for a platform state. `asked` is whether a request has answered in this session,
 * and it is what separates the two meanings of "default": a platform that was never asked —
 * where every first visit starts, and nothing to report — from a prompt closed without an
 * answer, which is a request that failed and has to say so. Without that line the switch
 * springs back to off with no explanation, which reads as a control that does nothing.
 */
export function notificationHintFor(access: NotificationAccess, asked: boolean): NotificationHint {
  if (access === "unsupported") return "unsupported";
  if (access === "denied") return "denied";
  return access === "default" && asked ? "dismissed" : null;
}
