/**
 * The arithmetic behind the pet's one pointer-driven motion: moving its window.
 *
 * It is a pure function of pointer positions, kept out of pet-page.tsx because that file is React
 * state and HTTP reads, while this is the part worth a unit test: the slop that tells a drag from a
 * click. Getting it wrong is what makes a companion annoying in both directions: a couple of pixels
 * of shake while pressing would move the window instead of opening the panel, and a drag would end
 * by opening the panel on top of wherever the pet was put.
 *
 * The frame is the screen, not the page: the window moves, and a drag measured in client
 * coordinates would feed its own movement back into the gesture (the page slides under a pointer
 * that has not moved). `screenX`/`screenY` are unaffected by the window's own position, so the
 * numbers here stay the pointer's own.
 */

/** A pointer sample in screen coordinates. */
export interface PetPoint {
  x: number;
  y: number;
}

/**
 * How far a press may travel before it is a drag, in CSS px on either axis. Four is small enough
 * that the smallest deliberate drag is read as one, and wide enough that a hand pressing the pet
 * can shake without meaning to move it — the same order Chromium's own drag slop uses.
 */
export const DRAG_SLOP_PX = 4;

/** The movement between two samples: exactly what the window is moved by. */
export function petStep(from: PetPoint, to: PetPoint): PetPoint {
  return { x: to.x - from.x, y: to.y - from.y };
}

/** Whether a press that began at `start` and has reached `at` is a drag rather than a click. */
export function petDrag(start: PetPoint, at: PetPoint): boolean {
  const step = petStep(start, at);
  return Math.max(Math.abs(step.x), Math.abs(step.y)) > DRAG_SLOP_PX;
}
