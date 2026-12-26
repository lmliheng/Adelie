/**
 * The level slider: a toolbar trigger that opens a card with a title, a one-line description and
 * a pill track whose stops are the levels — the shape the owner asked for on 2026-12-25 (a
 * "cup of coffee" gauge: lightning mark, coloured heading, a dotted gradient bar with a draggable
 * thumb, and an ∞ button for the unlimited tier).
 *
 * It is the same contract as `MenuSelect` (a `ToolbarTrigger` opening a `Dropdown` panel, closed
 * on Escape or a click outside), with a body of the slider instead of rows:
 * - Each stop is a real button named by its caller (`aria-label` carries the full choice name,
 *   so a test or a screen reader can still pick a level by name); the thumb sits over the active
 *   stop and the fill runs up to it.
 * - `levels` are the finite stops along the track; `max` (optional) is the ∞ button at the right —
 *   picking it fills the whole track and lights the button.
 * - The top row has the leading mark, the centred heading (small caption over the coloured level
 *   name and its description) and, when `resetTo` is given, a reset button.
 * - Clicking a stop, the ∞ button or the reset button picks and closes; dragging on the track
 *   snaps to the nearest stop and keeps the card open so the heading can follow the drag.
 * - Pointer drag snaps to the nearest stop; Left/Right/Home/End move between the stops, and the
 *   buttons stay in the tab order as well.
 *
 * Colours arrive as CSS colour values (token references, e.g. `var(--ui-tone-info-fg)`), never
 * as literals: every theme repaints the control through its own tokens.
 */
import { useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { ICON_SIZE } from "../../../icon-scale";
import { usePrefersReducedMotion } from "../../../motion/use-reduced-motion";
import { GlyphIcon } from "../../icons/glyph-icon/glyph-icon";
import { ICONS } from "../../icons/icons";
import { Dropdown } from "../../overlays/dropdown/dropdown";
import { ToolbarTrigger } from "../composer/toolbar-trigger";
import type { ToolbarTriggerProps } from "../composer/toolbar-trigger";

/** One finite stop on the track. */
export interface LevelStop<V extends string> {
  value: V;
  /** Short name shown as the big coloured heading when this stop is active. */
  label: string;
  /** One line under the heading saying what the level does. */
  description: string;
  /** Accessible name of the stop button (e.g. `高 (high)`), and the trigger's tooltip text. */
  ariaLabel: string;
  /** CSS colour for the heading tint and the fill; a token reference. */
  color: string;
  /** Optional second colour of the fill's gradient (the unlimited tier's glow). */
  colorTo?: string;
}

/** The ∞ end of the track: picked as a level of its own. */
export interface LevelMax<V extends string> {
  value: V;
  label: string;
  description: string;
  ariaLabel: string;
  color: string;
  colorTo?: string;
}

export function LevelSlider<V extends string>({
  trigger,
  caption,
  levels,
  max,
  value,
  onChange,
  resetTo,
  resetLabel,
  resetTooltip,
  fallback,
  direction = "up",
  align = "right",
  panelClass = "w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-overlay p-0 shadow-[var(--ui-shadow-modal)]",
}: {
  /** The toolbar button (`expanded` and `onClick` are the control's own). */
  trigger: Omit<ToolbarTriggerProps, "expanded" | "onClick">;
  /** The small line over the heading naming the control (e.g. 思考等级). */
  caption: string;
  levels: readonly LevelStop<V>[];
  max?: LevelMax<V>;
  /** The active level, or "" / null when nothing is chosen yet. */
  value: V | null;
  onChange: (value: V) => void;
  /** When given, the top-right button returns to this level. */
  resetTo?: V;
  /** The reset button's aria-label and tooltip. */
  resetLabel?: string;
  resetTooltip?: string;
  /** Heading shown when the value is set but is none of the stops (e.g. a stored legacy tier). */
  fallback?: { label: string; description?: string; color?: string };
  direction?: "up" | "down";
  align?: "left" | "right";
  panelClass?: string;
}) {
  const [open, setOpen] = useState(false);
  /** True while a pointer drags the track; the thumb tracks the pointer without easing then. */
  const [dragging, setDragging] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const activeIndex = value === null ? -1 : levels.findIndex((stop) => stop.value === value);
  const atMax = value !== null && max !== undefined && value === max.value;
  const current: { label: string; description: string; color: string; colorTo?: string } | null =
    atMax && max
      ? max
      : activeIndex >= 0
        ? levels[activeIndex]!
        : value !== null && value !== "" && fallback
          ? {
              label: fallback.label,
              description: fallback.description ?? "",
              color: fallback.color ?? "var(--ui-fg-muted)",
            }
          : null;
  const fillColor = current?.color ?? "var(--ui-fg-subtle)";
  const fillTo = current?.colorTo ?? fillColor;
  const titleColor = `color-mix(in srgb, ${fillColor} 72%, var(--ui-fg))`;
  /** Fraction of the track filled, 0–1. */
  const progress = atMax ? 1 : activeIndex <= 0 ? 0 : activeIndex / (levels.length - 1);
  /** Centre of stop `index`, as a percentage of the inner track. */
  const stopLeft = (index: number): string =>
    `${levels.length <= 1 ? 50 : (index / (levels.length - 1)) * 100}%`;
  /**
   * Width of the fill from the track's very LEFT edge to the thumb's centre (the capsule ends
   * are 0.5rem = 12px inside the track's own edge at either end): width = p% of the track plus
   * the 12px shift of both ends — `calc(p% + 12px·(1−2p))`. At ∞ the whole pill fills.
   */
  const fillWidth = atMax
    ? "100%"
    : `calc(${(progress * 100).toFixed(2)}% + ${(12 * (1 - 2 * progress)).toFixed(1)}px)`;
  /** Easing on the thumb and the fill; off while dragging, and for reduced-motion readers. */
  const slide = (property: "width" | "left" | "opacity"): string =>
    reducedMotion || (dragging && property !== "opacity")
      ? "none"
      : `${property} var(--ui-dur-base) var(--ui-ease-out)`;

  /** Pick a level: the card stays open so the fill and thumb glide to the pick. */
  const pick = (next: V): void => {
    onChange(next);
  };

  const stopAt = (clientX: number): void => {
    const track = trackRef.current;
    if (!track || levels.length === 0) return;
    const rect = track.getBoundingClientRect();
    // Stops sit inside the track's px-3 inset, matching the inner layer the fill and thumb use.
    const inset = 12;
    const usable = Math.max(1, rect.width - inset * 2);
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left - inset) / usable));
    const index = Math.round(fraction * (levels.length - 1));
    const picked = levels[index];
    if (picked !== undefined && picked.value !== value) onChange(picked.value);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    // The track owns the whole gesture, a press on a stop or on the thumb included: it picks
    // the stop under the pointer at once, and only a real move switches the easing off.
    e.currentTarget.setPointerCapture(e.pointerId);
    stopAt(e.clientX);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (!dragging) setDragging(true);
    stopAt(e.clientX);
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  };
  const onTrackKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (levels.length === 0) return;
    const at = activeIndex < 0 ? 0 : activeIndex;
    let next = at;
    if (e.key === "ArrowRight") next = Math.min(levels.length - 1, at + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, at - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = levels.length - 1;
    else return;
    e.preventDefault();
    const picked = levels[next];
    if (picked !== undefined && picked.value !== value) onChange(picked.value);
  };

  const stopButton = (stop: LevelStop<V>, index: number) => {
    const chosen = stop.value === value;
    return (
      <button
        key={stop.value}
        type="button"
        aria-label={stop.ariaLabel}
        aria-pressed={chosen}
        // A pointer press is already picked by the track's pointerdown (and may become a drag);
        // only a keyboard / assistive click (`detail` 0) needs this handler.
        onClick={(e) => {
          if (e.detail === 0) pick(stop.value);
        }}
        style={{ left: stopLeft(index) }}
        className="pointer-events-auto absolute top-1/2 flex h-8 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-none"
      >
        <span
          aria-hidden
          className={`block h-1.5 w-1.5 rounded-full ${chosen ? "bg-surface" : "bg-surface/60"}`}
        />
      </button>
    );
  };

  return (
    <Dropdown
      open={open}
      setOpen={setOpen}
      portal={{ direction, align }}
      // Placement is measured from the trigger: drop the in-flow default classes (`top-full`,
      // `left-0`, `w-64`), which would otherwise fight the inline `bottom` when opening upward.
      menuClass=""
      panelClass={panelClass}
      button={<ToolbarTrigger {...trigger} expanded={open} onClick={() => setOpen(!open)} />}
    >
      <div className="px-4 pb-4 pt-2">
        <div className="relative flex items-start justify-center pt-1">
          <span
            aria-hidden
            className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full text-fg-muted"
          >
            <GlyphIcon d={ICONS.bolt} size={ICON_SIZE.iconButton} />
          </span>
          <div className="flex min-w-0 flex-col items-center px-6 text-center">
            <span className="text-xs text-fg-muted">{caption}</span>
            <span
              className="mt-0.5 text-base font-semibold transition-colors duration-150"
              style={current ? { color: titleColor } : undefined}
            >
              {current?.label ?? "—"}
            </span>
            <span className="mt-0.5 line-clamp-1 text-xs text-fg-muted">
              {current?.description ?? ""}
            </span>
          </div>
          {resetTo !== undefined && (
            <button
              type="button"
              aria-label={resetLabel}
              data-tooltip={resetTooltip ?? resetLabel}
              data-tooltip-extra
              disabled={value === resetTo}
              onClick={() => pick(resetTo)}
              className="absolute right-0 top-0 flex h-7 w-7 items-center justify-center rounded-full text-fg-muted transition-colors duration-150 hover:bg-surface-muted hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
            >
              <GlyphIcon d={ICONS.rotateCw} size={ICON_SIZE.caretDense} />
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label={caption}
            aria-valuemin={1}
            aria-valuemax={levels.length + (max ? 1 : 0)}
            aria-valuenow={
              atMax ? levels.length + 1 : activeIndex >= 0 ? activeIndex + 1 : undefined
            }
            aria-valuetext={current?.label}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={() => setDragging(false)}
            onKeyDown={onTrackKeyDown}
            className="relative h-8 min-w-0 flex-1 cursor-pointer touch-none select-none rounded-full bg-fill-neutral focus-visible:outline-none"
          >
            {/* The fill runs from the track's very left edge to the thumb's centre, and the
                whole pill at ∞ — never a sliver of track left unfilled at either end. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden rounded-full"
              style={{
                width: fillWidth,
                backgroundImage: `radial-gradient(circle, color-mix(in srgb, var(--ui-surface) 70%, transparent) 1.5px, transparent 2px), linear-gradient(90deg, ${fillColor}, ${fillTo})`,
                backgroundSize: "1.5rem 100%, 100% 100%",
                backgroundPosition: "0.75rem 50%, 0 0",
                opacity: atMax || activeIndex >= 0 ? 1 : 0,
                transition: slide("width"),
              }}
            />
            <div className="pointer-events-none absolute inset-x-3 inset-y-0">
              {levels.map(stopButton)}
              {value !== null && activeIndex >= 0 && (
                <span
                  aria-hidden
                  className="absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-fg shadow-sm"
                  style={{ left: stopLeft(activeIndex), transition: slide("left") }}
                >
                  <GlyphIcon d={ICONS.hand} size={ICON_SIZE.caretDense} />
                </span>
              )}
            </div>
          </div>
          {max !== undefined && (
            <button
              type="button"
              aria-label={max.ariaLabel}
              aria-pressed={atMax}
              onClick={() => pick(max.value)}
              style={
                atMax
                  ? {
                      color: `color-mix(in srgb, ${max.color} 72%, var(--ui-fg))`,
                      borderColor: max.color,
                      backgroundColor: `color-mix(in srgb, ${max.color} 14%, transparent)`,
                    }
                  : undefined
              }
              data-tooltip={max.ariaLabel}
              data-tooltip-extra
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg-muted transition-colors duration-150 hover:bg-surface-muted hover:text-fg"
            >
              <span aria-hidden className="text-base leading-none">
                ∞
              </span>
            </button>
          )}
        </div>
      </div>
    </Dropdown>
  );
}
