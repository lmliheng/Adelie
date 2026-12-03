/**
 * The pet's flight after a throw: gravity, a bounce off the desktop's edges, and the moment it
 * lands. Pure integration over the window's position, so the whole trajectory is unit-tested
 * without an Electron window.
 *
 * Coordinates are the window's top-left corner in screen CSS pixels — the stage moves the window,
 * not the sprite inside it, so "where the pet is" and "where the window is" are the same point.
 * `bounds` is therefore the range that corner may take: `right` is the work area's right edge
 * minus the window's width, `bottom` its bottom edge minus the window's height.
 *
 * Landing is not "the first time it touches the floor": a bounced throw touches several times. It
 * is the touch that is slow enough to be a rest, and the clip that plays then is the one with the
 * squash — the same sentence the hand said when it let go.
 */

/** Where the window corner may be. */
export interface FlightBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A point on the flight and its velocity, px and px/s. */
export interface FlightState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** How hard a throw falls, px/s². Chunky: the pet is small and the desktop is short. */
export const FLIGHT_GRAVITY = 2_600;

/** How much speed a bounce keeps. Under 1 so every throw settles. */
export const FLIGHT_RESTITUTION = 0.42;

/** How much sideways speed a floor bounce eats — the pet skids a little, then stops. */
export const FLIGHT_SKID = 0.78;

/** Slower than this at the floor and the pet is down, not bouncing. */
export const FLIGHT_LAND_VY = 260;

/** The largest step integrated in one frame, s. A stalled window must not tunnel through the floor. */
export const FLIGHT_MAX_DT = 0.05;

/**
 * One integration step. Returns the new state and whether the pet has come down.
 *
 * The edges are walls, not platforms: hitting the side of the screen reverses the sideways speed
 * (the pet bounces off a monitor edge as if it were a wall), and the ceiling does the same to the
 * vertical one. Nothing here clamps the top-left to a minimum beyond the work area, because a
 * window taller than the screen has no room left to be inside.
 */
export function stepFlight(
  state: FlightState,
  dtSec: number,
  bounds: FlightBounds,
): { state: FlightState; landed: boolean } {
  const dt = Math.max(0, Math.min(dtSec, FLIGHT_MAX_DT));
  let { x, y, vx, vy } = state;
  vy += FLIGHT_GRAVITY * dt;
  x += vx * dt;
  y += vy * dt;
  if (x < bounds.left) {
    x = bounds.left;
    vx = Math.abs(vx) * FLIGHT_RESTITUTION;
  }
  if (x > bounds.right) {
    x = bounds.right;
    vx = -Math.abs(vx) * FLIGHT_RESTITUTION;
  }
  if (y < bounds.top) {
    y = bounds.top;
    vy = Math.abs(vy) * FLIGHT_RESTITUTION;
  }
  if (y > bounds.bottom) {
    y = bounds.bottom;
    if (vy > FLIGHT_LAND_VY) {
      vy = -vy * FLIGHT_RESTITUTION;
      vx *= FLIGHT_SKID;
    } else {
      return { state: { x, y, vx: 0, vy: 0 }, landed: true };
    }
  }
  return { state: { x, y, vx, vy }, landed: false };
}

/** The bounds a window of `width`×`height` may take inside a display's work area. */
export function flightBounds(
  workArea: { x: number; y: number; width: number; height: number },
  windowSize: { width: number; height: number },
): FlightBounds {
  return {
    left: workArea.x,
    top: workArea.y,
    right: Math.max(workArea.x, workArea.x + workArea.width - windowSize.width),
    bottom: Math.max(workArea.y, workArea.y + workArea.height - windowSize.height),
  };
}
