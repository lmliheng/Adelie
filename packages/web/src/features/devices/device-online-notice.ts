/**
 * Which devices just came online — the reading half of the app's "a phone plugged in says so"
 * notice (state/use-device-online-notice.ts).
 *
 * Kept out of the hook so the rule is testable without a DOM. A device is news when it is
 * `online` now and was not `online` in the previous reading: that covers a phone waking up, a
 * bridge reconnecting after a drop, and a phone that was not in the list at all (plugged in
 * between two polls). The first reading is a baseline and never news — otherwise every page
 * load would announce the phone that was already connected.
 */
import type { DeviceView } from "@adelie/server/api";

/** A reading's device states, keyed by id — what the next reading is compared against. */
export type DeviceStates = Map<string, DeviceView["state"]>;

export function onlineTransitions(
  previous: ReadonlyMap<string, DeviceView["state"]> | null,
  devices: readonly Pick<DeviceView, "id" | "name" | "state">[],
): { names: string[]; states: DeviceStates } {
  const states: DeviceStates = new Map();
  const names: string[] = [];
  for (const device of devices) {
    states.set(device.id, device.state);
    if (previous !== null && device.state === "online" && previous.get(device.id) !== "online") {
      names.push(device.name);
    }
  }
  return { names, states };
}
