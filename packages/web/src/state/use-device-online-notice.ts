/**
 * "A phone just came online" — the device bridge's one unprompted word, wherever the reader is.
 *
 * The bridge samples its devices every 5 s and their readings every 15 s; the Devices page
 * follows that same 15 s beat because the server's list is the only view of it. This follows the
 * list on that beat too, but from the app layout rather than one page: plugging in a phone is
 * the kind of thing that should say so while the reader is in a conversation, not only when they
 * are already looking at the device cards.
 *
 * A toast reports a change, never a state: the first list read after the app opens (or after a
 * Project switch) is a baseline, so the phone that was already connected does not announce
 * itself on every reload. A reading that fails — a member the Project grants no devices to, a
 * server hiccup — says nothing here; the Devices page is where a failed list is explained.
 *
 * A hidden window does not poll, and its first reading after coming back is compared with the
 * last one it saw: a phone that connected while the window was in the background is news when
 * the reader returns, which is the moment they can act on it.
 */
import { useEffect, useRef } from "react";
import { toastInfo } from "@adelie/ui";
import * as api from "../api/endpoints";
import { S } from "../lib/strings";
import { useProject } from "./project";
import { onlineTransitions } from "../features/devices/device-online-notice";
import type { DeviceStates } from "../features/devices/device-online-notice";

/** The bridge's readings cadence, and the Devices page's poll: one beat for both. */
const POLL_MS = 15_000;

export function useDeviceOnlineNotice(): void {
  const { currentProject } = useProject();
  const projectId = currentProject?.projectId ?? "";
  const previous = useRef<DeviceStates | null>(null);

  useEffect(() => {
    // Another Project is another list: its first read is a baseline again.
    previous.current = null;
    if (projectId === "") return;
    let stopped = false;
    let timer: number | undefined;

    const tick = async (): Promise<void> => {
      if (document.visibilityState === "visible") {
        try {
          const list = await api.listDevices(projectId, { record: false });
          if (stopped) return;
          const { names, states } = onlineTransitions(previous.current, list.devices);
          previous.current = states;
          for (const name of names) toastInfo(S.devices.onlineNotice(name));
        } catch {
          // Not news: a list this account may not read is the Devices page's sentence to say.
        }
      }
      if (!stopped) timer = window.setTimeout(() => void tick(), POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [projectId]);
}
