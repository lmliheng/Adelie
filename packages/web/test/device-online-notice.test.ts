import { describe, expect, it } from "vitest";
import { onlineTransitions } from "../src/features/devices/device-online-notice";

const device = (id: string, name: string, state: "online" | "offline" | "unauthorized") => ({
  id,
  name,
  state,
});

describe("onlineTransitions", () => {
  it("treats the first reading as a baseline: a phone already online is not news", () => {
    const first = onlineTransitions(null, [device("a", "Pixel 8", "online")]);
    expect(first.names).toEqual([]);
    expect(first.states.get("a")).toBe("online");
  });

  it("names a phone that wakes up, and only that one", () => {
    const first = onlineTransitions(null, [
      device("a", "Pixel 8", "offline"),
      device("b", "Pixel 9", "online"),
    ]);
    const second = onlineTransitions(first.states, [
      device("a", "Pixel 8", "online"),
      device("b", "Pixel 9", "online"),
    ]);
    expect(second.names).toEqual(["Pixel 8"]);
  });

  it("stays quiet while nothing changes, and when a phone goes away", () => {
    const first = onlineTransitions(null, [device("a", "Pixel 8", "online")]);
    expect(onlineTransitions(first.states, [device("a", "Pixel 8", "online")]).names).toEqual([]);
    const away = onlineTransitions(first.states, [device("a", "Pixel 8", "offline")]);
    expect(away.names).toEqual([]);
    expect(onlineTransitions(away.states, [device("a", "Pixel 8", "offline")]).names).toEqual([]);
  });

  it("names a phone that was not in the previous reading at all", () => {
    const first = onlineTransitions(null, []);
    const second = onlineTransitions(first.states, [device("c", "Pixel 10", "online")]);
    expect(second.names).toEqual(["Pixel 10"]);
  });

  it("does not name a newcomer that is not online yet", () => {
    const first = onlineTransitions(null, []);
    const second = onlineTransitions(first.states, [device("c", "Pixel 10", "unauthorized")]);
    expect(second.names).toEqual([]);
  });

  it("forgets a phone that left, so its return is news again", () => {
    const first = onlineTransitions(null, [device("a", "Pixel 8", "online")]);
    const gone = onlineTransitions(first.states, []);
    expect(gone.states.has("a")).toBe(false);
    expect(onlineTransitions(gone.states, [device("a", "Pixel 8", "online")]).names).toEqual([
      "Pixel 8",
    ]);
  });
});
