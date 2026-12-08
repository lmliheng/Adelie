/**
 * Task-completion notifications, renderer-side only (standard Web Notification API — no
 * preload, no private IPC: the desktop window stays a plain browser environment).
 *
 * Watches the tracked Session list for active→idle transitions (lib/completion-notify)
 * and, when the window is hidden or unfocused, shows a system notification with the
 * Session's title; clicking focuses the window and opens that Session.
 *
 * Two gates, both from lib/notification-pref: the user turned the preference on, and the
 * platform grants permission at this moment. The permission is checked every time rather
 * than trusted from the moment it was granted — an OS can take it back while the app runs,
 * and a revoked permission must not be read as "show it anyway". There is no gate on the
 * desktop shell: the switch that opens this feature is the same in a browser, and the
 * permission prompt it triggers is one the user just asked for.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useNavigate } from "react-router";
import { S } from "../lib/strings";
import { createCompletionTracker } from "../lib/completion-notify";
import { MACHINE_CONNECTED_EVENT, machineConnectedIn } from "../lib/machine-events";
import {
  notificationPermission,
  notificationsEnabledVersion,
  readNotificationsEnabled,
  subscribeNotificationsEnabled,
} from "../lib/notification-pref";
import { useProject } from "./project";
import { useSessions } from "./sessions";

export function useCompletionNotifications(): void {
  const { sessions } = useSessions();
  const { setCurrentAgentId } = useProject();
  const navigate = useNavigate();

  const trackerRef = useRef(createCompletionTracker());
  // Click handlers fire long after the effect ran: read the latest helpers via refs.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const setCurrentAgentIdRef = useRef(setCurrentAgentId);
  setCurrentAgentIdRef.current = setCurrentAgentId;

  // The settings switch writes the preference; this follows it without a reload.
  useSyncExternalStore(subscribeNotificationsEnabled, notificationsEnabledVersion);
  const enabled = readNotificationsEnabled();
  useEffect(() => {
    // The tracker must see every snapshot — also while focused, and also while the
    // preference is off: completions the user watched happen, or that happened while
    // notifications were switched off, are consumed silently here instead of surfacing on
    // a later blur or replaying the moment the preference is switched back on.
    const completed = trackerRef.current.observe(
      sessions.map((s) => ({ sessionId: s.sessionId, status: s.status })),
    );
    if (!enabled) return;
    if (completed.length === 0) return;
    if (!document.hidden && document.hasFocus()) return;
    if (notificationPermission() !== "granted") {
      // Warned, not swallowed: nothing else on screen reports this state after the settings
      // switch was turned on, and a notification dropped here looks exactly like a completion
      // the tracker never saw — which is what made the Windows report impossible to narrow
      // down (task 42). The devtools console is where the desktop shell's log drawer can see it.
      console.warn(
        `[notifications] ${completed.length} task(s) finished while away, but the platform grants no notifications (${notificationPermission()})`,
      );
      return;
    }
    for (const sessionId of completed) {
      const session = sessions.find((s) => s.sessionId === sessionId);
      const title = session?.title ?? S.chat.defaultSessionTitle;
      const agentId = session?.agentId ?? null;
      try {
        const notification = new Notification(S.notify.taskCompleteTitle, {
          body: S.notify.taskCompleteBody(title),
          // One notification per Session: a newer completion replaces the stale one.
          tag: `penguin-task-${sessionId}`,
          icon: "/adelie-icon.svg",
        });
        notification.onclick = () => {
          notification.close();
          window.focus();
          // Mirrors the sidebar's openSession: the current agent follows the Session.
          if (agentId !== null) setCurrentAgentIdRef.current(agentId);
          navigateRef.current(`/chat/${sessionId}`);
        };
      } catch (err) {
        // Notification construction is best-effort; a platform refusing it must not break the
        // app — but it has to say so, or a shell that never shows one gives no clue why.
        console.warn(`[notifications] the notification for ${sessionId} was refused:`, err);
      }
    }
  }, [enabled, sessions]);

  /**
   * A machine finished installing and is connected: the same system notification, because that
   * job runs for minutes and the person who started it has almost certainly moved on. No focus
   * gate here, unlike task completion: an install finishing is one discrete event, not a
   * stream, and the machine page's card is no longer on screen once they navigated away.
   */
  useEffect(() => {
    const onConnected = (event: Event) => {
      const machine = machineConnectedIn(event);
      if (machine === null) return;
      if (!readNotificationsEnabled()) return;
      if (notificationPermission() !== "granted") {
        console.warn(
          "[notifications] a machine connected, but the platform grants no notifications",
        );
        return;
      }
      try {
        const notification = new Notification(S.notify.machineConnectedTitle, {
          body: S.notify.machineConnectedBody(machine.alias),
          // One per machine: a newer word about the same machine replaces the stale one.
          tag: `penguin-machine-${machine.machineId}`,
          icon: "/adelie-icon.svg",
        });
        notification.onclick = () => {
          notification.close();
          window.focus();
          navigateRef.current("/machines");
        };
      } catch (err) {
        console.warn("[notifications] the machine-connected notification was refused:", err);
      }
    };
    window.addEventListener(MACHINE_CONNECTED_EVENT, onConnected);
    return () => window.removeEventListener(MACHINE_CONNECTED_EVENT, onConnected);
  }, []);
}
