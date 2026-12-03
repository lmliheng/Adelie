/**
 * The pet's right-click menu — the shell's smallest control surface, and the one that makes a
 * companion feel like an object you own rather than a page you are looking at.
 *
 * It lives INSIDE the pet window, not in an OS popup: the window is 260px wide and the pet page is
 * what knows what it can do, so a menu drawn by the page is the only one that can offer the pet's
 * own actions. Groups (the action list, the four corners) expand in place rather than opening a
 * submenu beside the menu — there is no room beside it, and an in-place list is what keeps the
 * whole thing inside the window that drew it.
 *
 * Positioned at the pointer, clamped into the window: a right-click near the bottom-right corner is
 * the common case in a corner-dwelling pet, and a menu that opens off-screen there would be a
 * menu that does nothing.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

/** One row. A row with `children` expands inline instead of closing the menu. */
export interface PetMenuItem {
  /** Stable key; also what the expanded state is remembered by. */
  id: string;
  label: string;
  /** Trailing muted text — a shortcut, a count, "…". */
  hint?: string;
  /** What selecting it does. Absent for a group header. */
  onSelect?: () => void;
  /** Selectable, but nothing happens: the pet is asleep, or the shell has no call to start. */
  disabled?: boolean;
  children?: PetMenuItem[];
}

export interface PetMenuProps {
  items: PetMenuItem[];
  /** Where the pointer was, in the page's coordinates. */
  x: number;
  y: number;
  onClose: () => void;
}

/** A menu row's own height guess, used only to keep the very first paint on screen. */
const EDGE = 4;

export function PetMenu({ items, x, y, onClose }: PetMenuProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  // Measured after paint, so the clamp is against the menu's real size — which changes when a
  // group expands, hence `expanded` in the dependency.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const box = el.getBoundingClientRect();
    setPos({
      left: Math.max(EDGE, Math.min(x, window.innerWidth - box.width - EDGE)),
      top: Math.max(EDGE, Math.min(y, window.innerHeight - box.height - EDGE)),
    });
  }, [x, y, expanded, items]);

  // A click anywhere else, or Escape, closes it. Capture phase: the pet's own pointer handlers
  // must not also read the click that dismissed the menu.
  useEffect(() => {
    const onPointer = (event: PointerEvent): void => {
      if (
        ref.current !== null &&
        event.target instanceof Node &&
        ref.current.contains(event.target)
      )
        return;
      onClose();
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const rows = (list: PetMenuItem[]): ReactNode =>
    list.map((item) => {
      const isGroup = item.children !== undefined;
      const open = isGroup && expanded === item.id;
      return (
        <div key={item.id}>
          <button
            type="button"
            disabled={item.disabled === true}
            onClick={() => {
              if (isGroup) {
                setExpanded(open ? null : item.id);
                return;
              }
              item.onSelect?.();
              onClose();
            }}
            className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs whitespace-nowrap ${
              item.disabled === true
                ? "cursor-default text-gray-400 dark:text-gray-500"
                : "text-gray-800 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            <span>{item.label}</span>
            <span className="text-gray-400 dark:text-gray-500">
              {open ? "▾" : (item.hint ?? "")}
            </span>
          </button>
          {open && (
            <div className="ml-2 max-h-36 overflow-y-auto border-l border-gray-200 pl-1 dark:border-gray-700">
              {rows(item.children ?? [])}
            </div>
          )}
        </div>
      );
    });

  return (
    <div
      ref={ref}
      role="menu"
      className="pet-no-drag fixed z-50 max-h-[calc(100vh-8px)] w-48 overflow-y-auto rounded-lg border border-gray-200 bg-white/95 p-1 shadow-xl dark:border-gray-700 dark:bg-gray-900/95"
      style={{ left: pos.left, top: pos.top }}
    >
      {rows(items)}
    </div>
  );
}
