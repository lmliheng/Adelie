/**
 * "That machine is installed and connected", from the user channel to whoever is listening.
 *
 * The server announces it (api/types.ts `machine_connected`) because the install outlives the
 * page it was started from: a job runs for minutes, the person moves on, and the machine's own
 * card is no longer on screen. The Sessions store owns the user-channel subscription, so it
 * hands the event on through `window` — the same shape the workflow tab strip uses — and the
 * notification hook (state/use-completion-notifications.ts) is the one listener.
 */
import type { ServerEvent } from "@adelie/server/api";

export const MACHINE_CONNECTED_EVENT = "adelie:machine-connected";

/** The event's own body, narrowed from the union. */
export type MachineConnectedEvent = Extract<ServerEvent, { type: "machine_connected" }>;

/** Hands one machine-connected event to the page's listeners. */
export function publishMachineConnected(event: MachineConnectedEvent): void {
  window.dispatchEvent(new CustomEvent(MACHINE_CONNECTED_EVENT, { detail: event }));
}

/** The body of a `MACHINE_CONNECTED_EVENT`, or null for anything else on the window. */
export function machineConnectedIn(event: Event): MachineConnectedEvent | null {
  if (!(event instanceof CustomEvent)) return null;
  const detail = event.detail as Partial<MachineConnectedEvent> | null;
  if (detail === null || typeof detail !== "object") return null;
  if (detail.type !== "machine_connected" || typeof detail.alias !== "string") return null;
  return detail as MachineConnectedEvent;
}
