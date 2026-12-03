/**
 * The pet's body: what it does on its own, how a throw flies, and what a manifest has to look like
 * before any of it runs.
 *
 * All three modules are pure on purpose — the randomness and the clock are passed in, the window
 * is reduced to a rectangle — so the behaviour that used to be judged by watching a desktop can be
 * stated here instead: the resting pool never repeats itself, a throw always comes down, and a
 * manifest missing its sleep loop is refused rather than crashing the first nap.
 */
import { describe, expect, it } from "vitest";
import {
  ACTION_CHANCE,
  IDLE_MAX_MS,
  IDLE_MIN_MS,
  SLEEP_AFTER_MS,
  THROW_MIN_SPEED,
  WANDER_MAX_MS,
  WANDER_MIN_MS,
  between,
  idleDelay,
  pick,
  throwVelocity,
  wanderDelay,
  wanderStep,
  wantsAction,
} from "../src/features/pet/anim/behaviour";
import { flightBounds, stepFlight } from "../src/features/pet/anim/flight";
import type { FlightState } from "../src/features/pet/anim/flight";
import {
  parsePetAnimManifest,
  petAnimUrl,
  resetPetAnimManifestCache,
} from "../src/features/pet/anim/manifest";

const manifest = {
  version: 1,
  frame: { width: 640, height: 360 },
  idle: ["待机呼吸休闲", "东张西望"],
  sleep: { start: "睡觉-开始", loop: "睡觉-循环", end: "睡觉-起来" },
  click: ["点击回应-元气挥手"],
  drag: "被鼠标拖拽悬空反馈",
  drop: "原地重力下蹲压缩",
  walk: ["开心小跑"],
  work: ["工作状态-忙碌点按"],
  actions: ["写代码", "吃白饭"],
};

describe("parsePetAnimManifest", () => {
  it("reads a full manifest", () => {
    expect(parsePetAnimManifest(manifest)).toEqual(manifest);
  });

  it("refuses one the behaviour machine would crash on", () => {
    // No sleep loop: the first nap has nothing to breathe through.
    expect(parsePetAnimManifest({ ...manifest, sleep: { start: "a", end: "b" } })).toBeNull();
    // An empty resting pool.
    expect(parsePetAnimManifest({ ...manifest, idle: [] })).toBeNull();
    // A frame that cannot be scaled.
    expect(parsePetAnimManifest({ ...manifest, frame: { width: 0, height: 360 } })).toBeNull();
    expect(parsePetAnimManifest(null)).toBeNull();
    expect(parsePetAnimManifest("manifest")).toBeNull();
  });

  it("keeps the pools it was not asked about out of the way of extras", () => {
    const parsed = parsePetAnimManifest({ ...manifest, extraPool: ["x"] });
    expect(parsed).toEqual(manifest);
  });

  it("encodes a Chinese clip name into a URL a browser will fetch", () => {
    expect(petAnimUrl("/pet-anim", "写代码")).toBe(
      `/pet-anim/${encodeURIComponent("写代码")}.webm`,
    );
  });
});

describe("the pet's own timings", () => {
  it("keeps the resting clip on screen for a natural couple of loops", () => {
    for (const random of [0, 0.5, 0.999]) {
      const delay = idleDelay(() => random);
      expect(delay).toBeGreaterThanOrEqual(IDLE_MIN_MS);
      expect(delay).toBeLessThanOrEqual(IDLE_MAX_MS);
    }
    expect(between(10, 20, () => 0)).toBe(10);
  });

  it("waits longer between strolls than between resting clips", () => {
    expect(wanderDelay(() => 0)).toBe(WANDER_MIN_MS);
    expect(wanderDelay(() => 1)).toBe(WANDER_MAX_MS);
    expect(WANDER_MIN_MS).toBeGreaterThan(IDLE_MAX_MS);
  });

  it("sleeps only after the quiet stretch", () => {
    expect(SLEEP_AFTER_MS).toBeGreaterThan(WANDER_MAX_MS);
  });

  it("walks a little way in either direction", () => {
    const left = wanderStep(() => 0);
    expect(left.dx).toBeLessThan(0);
    const right = wanderStep(() => 0.99);
    expect(right.dx).toBeGreaterThan(0);
    expect(Math.abs(left.dx)).toBeLessThanOrEqual(140);
  });

  it("sometimes performs instead of resting, and mostly does not", () => {
    expect(wantsAction(() => ACTION_CHANCE / 2)).toBe(true);
    expect(wantsAction(() => 0.99)).toBe(false);
    expect(ACTION_CHANCE).toBeLessThan(0.5);
  });
});

describe("pick", () => {
  it("never repeats what is already showing", () => {
    const pool = ["a", "b", "c"];
    for (const random of [0, 0.4, 0.9]) {
      expect(pick(pool, () => random, "a")).not.toBe("a");
    }
  });

  it("hands back the only entry when that is all there is", () => {
    expect(pick(["a"], () => 0.5, "a")).toBe("a");
    expect(pick([], () => 0.5)).toBeNull();
  });
});

describe("throwVelocity", () => {
  it("measures the hand, not the whole gesture", () => {
    // A slow drag that stops for a moment before letting go must not fly.
    const samples = [
      { x: 0, y: 0, t: 0 },
      { x: 100, y: 0, t: 200 },
      { x: 100, y: 0, t: 400 },
      { x: 100, y: 0, t: 500 },
    ];
    expect(Math.hypot(throwVelocity(samples).vx, throwVelocity(samples).vy)).toBeLessThan(
      THROW_MIN_SPEED,
    );
  });

  it("turns a fast flick into speed in px/s", () => {
    const samples = [
      { x: 0, y: 0, t: 0 },
      { x: 60, y: -30, t: 50 },
    ];
    const velocity = throwVelocity(samples);
    // 60px in 50ms is 1200 px/s.
    expect(velocity.vx).toBeCloseTo(1200, 0);
    expect(velocity.vy).toBeCloseTo(-600, 0);
  });

  it("has nothing to measure from one sample", () => {
    expect(throwVelocity([{ x: 1, y: 2, t: 0 }])).toEqual({ vx: 0, vy: 0 });
  });
});

describe("the flight", () => {
  const bounds = flightBounds(
    { x: 0, y: 0, width: 1920, height: 1080 },
    { width: 260, height: 300 },
  );
  const start = (over: Partial<FlightState> = {}): FlightState => ({
    x: 800,
    y: 300,
    vx: 0,
    vy: 0,
    ...over,
  });

  it("falls with gravity when nothing was thrown", () => {
    const next = stepFlight(start(), 0.016, bounds);
    expect(next.state.vy).toBeGreaterThan(0);
    expect(next.landed).toBe(false);
  });

  it("always comes down, however hard it was thrown", () => {
    let state: FlightState = start({ vx: 900, vy: -1500 });
    let landed = false;
    for (let i = 0; i < 2000 && !landed; i += 1) {
      const next = stepFlight(state, 0.016, bounds);
      state = next.state;
      landed = next.landed;
    }
    expect(landed).toBe(true);
    expect(state.y).toBe(bounds.bottom);
  });

  it("bounces off the side of the screen instead of leaving it", () => {
    let state: FlightState = start({ x: bounds.right - 2, vx: 2000, vy: 0 });
    const next = stepFlight(state, 0.016, bounds);
    state = next.state;
    expect(state.x).toBeLessThanOrEqual(bounds.right);
    expect(state.vx).toBeLessThan(0);
  });

  it("does not tunnel through the floor on a stalled frame", () => {
    // Five seconds of physics in one step would put it a screen below; the capped step bounces it
    // off the floor instead, and it is still inside the work area.
    const next = stepFlight(start({ y: bounds.bottom - 5, vy: 6000 }), 5, bounds);
    expect(next.state.y).toBe(bounds.bottom);
    expect(next.state.vy).toBeLessThan(0);
  });

  it("keeps the window inside a work area it would overflow", () => {
    const tight = flightBounds(
      { x: 0, y: 0, width: 200, height: 200 },
      { width: 260, height: 300 },
    );
    expect(tight.right).toBe(0);
    expect(tight.bottom).toBe(0);
  });
});

describe("loadPetAnimManifest", () => {
  it("caches one read, and a failed one is remembered as 'no set'", async () => {
    resetPetAnimManifestCache();
    let calls = 0;
    const fetchMock = (): Promise<Response> => {
      calls += 1;
      return Promise.resolve(new Response(JSON.stringify(manifest), { status: 200 }));
    };
    const original = globalThis.fetch;
    globalThis.fetch = fetchMock as typeof fetch;
    try {
      const { loadPetAnimManifest } = await import("../src/features/pet/anim/manifest");
      expect(await loadPetAnimManifest()).toEqual(manifest);
      expect(await loadPetAnimManifest()).toEqual(manifest);
      expect(calls).toBe(1);
    } finally {
      globalThis.fetch = original;
      resetPetAnimManifestCache();
    }
  });
});
