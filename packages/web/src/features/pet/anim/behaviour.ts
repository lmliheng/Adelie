/**
 * What the pet does on its own: when it changes what it is doing, when it walks somewhere, and
 * when it falls asleep. Pure — every function takes the randomness in as an argument — so the
 * timings are unit-tested rather than tuned by sitting in front of a window.
 *
 * The pace is the whole design. A companion that changes animation every two seconds is a
 * screensaver; one that sits on the same loop for a minute is a screenshot. These numbers were
 * chosen by watching the clips: a resting clip is 4–8 seconds, so 8–20 seconds on it reads as a
 * couple of natural repetitions, and an action every minute or so is a pet, not a puppet show.
 *
 * Nothing here decides what the pet looks like — the manifest names the clips and the stage plays
 * them. This module only answers "how long until the next thing".
 */

/** How long without any interaction before the pet falls asleep. */
export const SLEEP_AFTER_MS = 4 * 60_000;

/** The wait between two resting clips. */
export const IDLE_MIN_MS = 8_000;
export const IDLE_MAX_MS = 20_000;

/** The wait between two walks across the desktop. */
export const WANDER_MIN_MS = 25_000;
export const WANDER_MAX_MS = 60_000;

/** How far one walk goes, and how long it takes — a slow stroll, not a sprint across the screen. */
export const WANDER_MIN_PX = 40;
export const WANDER_MAX_PX = 140;
export const WANDER_MS = 1_600;

/**
 * How often a resting turn plays a free-form action instead of another resting clip. Kept low: the
 * actions are the reward for watching, and a pet that performs every time is exhausting.
 */
export const ACTION_CHANCE = 0.28;

/** A number in `[min, max)`, from an injected `Math.random`. */
export function between(min: number, max: number, random: () => number): number {
  return min + random() * (max - min);
}

/**
 * One entry of `pool`, never the one named `except` when there is another choice — a resting pool
 * that can repeat itself back to back looks like the animation restarted by mistake.
 */
export function pick<T>(pool: readonly T[], random: () => number, except?: T): T | null {
  if (pool.length === 0) return null;
  const choices =
    except === undefined || pool.length === 1 ? pool : pool.filter((item) => item !== except);
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))] ?? null;
}

/** How long to stay on the resting clip that just started. */
export function idleDelay(random: () => number): number {
  return between(IDLE_MIN_MS, IDLE_MAX_MS, random);
}

/** How long to wait before the pet walks somewhere. */
export function wanderDelay(random: () => number): number {
  return between(WANDER_MIN_MS, WANDER_MAX_MS, random);
}

/**
 * One stroll: which way, how far, and how long it takes. Direction is the sign of `dx`; the stage
 * mirrors the sprite to face it.
 */
export function wanderStep(random: () => number): { dx: number; durationMs: number } {
  const distance = between(WANDER_MIN_PX, WANDER_MAX_PX, random);
  return { dx: random() < 0.5 ? -distance : distance, durationMs: WANDER_MS };
}

/** Whether a resting turn should be an action rather than another resting clip. */
export function wantsAction(random: () => number): boolean {
  return random() < ACTION_CHANCE;
}

/**
 * The speed of a throw, in px per second, from the recorded pointer samples. The last `windowMs`
 * of movement is used so a drag that stopped before the release lands softly instead of flying
 * off — the hand, not the whole gesture, is what was thrown.
 */
export function throwVelocity(
  samples: readonly { x: number; y: number; t: number }[],
  windowMs = 90,
): { vx: number; vy: number } {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const last = samples[samples.length - 1];
  if (last === undefined) return { vx: 0, vy: 0 };
  let first = samples[0] ?? last;
  for (let i = samples.length - 1; i >= 0; i -= 1) {
    const sample = samples[i];
    if (sample === undefined || last.t - sample.t > windowMs) break;
    first = sample;
  }
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) return { vx: 0, vy: 0 };
  return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
}

/** Below this the hand let go of a pet that was not really moving: no flight, just a landing. */
export const THROW_MIN_SPEED = 320;
