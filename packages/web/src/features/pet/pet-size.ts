/**
 * How big the pet is drawn, on this side of the shell.
 *
 * The size is the shell's preference (packages/desktop/src/pet-window.ts): it sizes the resting
 * window to fit the pet, and reports the chosen size back on the pet's status push so this page
 * can draw the figure at matching pixels. The numbers here therefore mirror the shell's
 * `PET_PET_PX` and `petStagePx` — the two have to move together, one reserving the room and the
 * other filling it — and the panel's own cap is derived from them rather than hard-coded.
 *
 * Two kinds of pet live here: the static figure (a drawing or the reader's image, drawn square at
 * `PET_SIZE_PX`) and the animated stage (a video, drawn in a square cropped out of its 16:9 frame
 * — see the clip constants below). Only one is ever on screen.
 */
import type { DesktopPetSize } from "@adelie/server/api";

/** The three sizes, as the shell names them on the wire. */
export type PetSize = DesktopPetSize;

/** The sizes in the order the settings row offers them, smallest first. */
export const PET_SIZES: readonly PetSize[] = ["small", "medium", "large"];

/** The static figure's own pixels, per size — the shell's `PET_PET_PX`, kept in step by hand. */
export const PET_SIZE_PX: Record<PetSize, number> = { small: 56, medium: 72, large: 96 };

/**
 * The animated stage, px. The clips are drawn on a 640×360 frame with the character standing in
 * the middle third of it (measured across all 114 of them: every frame's ink fits inside
 * x 162–449, y 46–332), so the stage crops to that square instead of drawing the whole frame.
 * The player scales the video so this square is filled — the character comes out as tall as the
 * stage is wide, which is where the size above turns into a pet a person can actually see: 91px
 * of character in a 16:9 box becomes ~210px here, for a window that is no wider.
 */
export const PET_STAGE_MAX = 252;

/** The widest this page draws the stage: the window's 260 less its 8px padding. */
export function petStagePx(petPx: number): number {
  return Math.min(PET_STAGE_MAX, Math.round(petPx * 2.9));
}

/** What the clips were drawn at, and the square of it the character lives in. */
export const PET_CLIP_FRAME = { width: 640, height: 360 } as const;
export const PET_CLIP_CROP = { x: 145, y: 29, size: 320 } as const;

/**
 * The video element's box for a stage of `stage` px: the whole 640×360 frame, scaled so the crop
 * square is exactly the stage, and offset by the crop's corner. The stage clips it with
 * `overflow: hidden`.
 */
export function petClipBox(stage: number): {
  width: number;
  height: number;
  left: number;
  top: number;
} {
  const scale = stage / PET_CLIP_CROP.size;
  return {
    width: PET_CLIP_FRAME.width * scale,
    height: PET_CLIP_FRAME.height * scale,
    left: -PET_CLIP_CROP.x * scale,
    top: -PET_CLIP_CROP.y * scale,
  };
}

/**
 * The room the panel may not take, in px, for a stage of `stage` px: the gap between the panel
 * and the pet plus the pet itself.
 */
export function petPanelReservePx(stage: number): number {
  return 4 + stage;
}
