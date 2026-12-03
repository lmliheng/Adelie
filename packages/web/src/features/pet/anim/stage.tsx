/**
 * The pet itself, once the shell has animation clips to draw it with: a stage that plays them,
 * moves its own window around the desktop, and answers the hand.
 *
 * This is the part that makes the companion feel alive, and every behaviour is one of five modes:
 *
 * - `idle` — a resting clip loops; every 8–20s another one takes over, and now and then a free
 *   action from the artist's list plays instead of a resting clip.
 * - `once` — a click reaction, a chosen action or a landing squash: plays to its end, then idle.
 * - `walk` — the pet strolls itself a little way across the desktop, facing the way it goes.
 * - `sleep` — after four quiet minutes: the start clip, then the breathing loop, until touched.
 * - `drag` / `fly` — a pointer holds it (a dangling loop, the window following the hand), and a
 *   throw flies it with gravity and a bounce before the landing clip.
 *
 * The window IS the pet: a throw moves the window across the screen, a walk moves it sideways, and
 * every position is in screen pixels so the gesture, the flight and the monitor's edges all agree.
 * A browser tab can play every clip and take every click, but it cannot move itself — so the
 * desktop-only behaviours check `inShell` and quietly do without the travel.
 *
 * The rest of the page — the panel, the bubble, the call — stays in pet-page.tsx: this component
 * is the figure and what a hand can do to it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePointerDrag } from "@adelie/ui";
import { S } from "../../../lib/strings";
import { DRAG_SLOP_PX, petStep } from "../pet-motion";
import type { PetPoint } from "../pet-motion";
import {
  SLEEP_AFTER_MS,
  THROW_MIN_SPEED,
  idleDelay,
  pick,
  throwVelocity,
  wanderDelay,
  wanderStep,
  wantsAction,
} from "./behaviour";
import { flightBounds, stepFlight } from "./flight";
import { PET_ANIM_BASE } from "./manifest";
import type { PetAnimManifest } from "./manifest";
import { PetMenu } from "./menu";
import type { PetMenuItem } from "./menu";
import { PetVideo } from "./pet-video";

/** The five things the pet can be doing. See the module comment. */
type PetMode = "idle" | "once" | "walk" | "sleep" | "drag" | "fly";

/** What is on the video, and the token that makes "play this again" mean something. */
interface PetClip {
  name: string;
  loop: boolean;
  token: number;
}

/** Gap the corner commands and the "home" position keep from the work area's edges, px. */
const CORNER_MARGIN = 24;

/**
 * The work area in screen px — the display minus its taskbar. `availLeft`/`availTop` are the
 * multi-monitor offsets and are not in TypeScript's DOM lib (they are Chromium's extension of the
 * spec), so they are read through a widening cast and default to 0 on a single display.
 */
function workArea(): { x: number; y: number; width: number; height: number } {
  const screen = window.screen as Screen & { availLeft?: number; availTop?: number };
  return {
    x: screen.availLeft ?? 0,
    y: screen.availTop ?? 0,
    width: screen.availWidth,
    height: screen.availHeight,
  };
}

export interface PetStageProps {
  manifest: PetAnimManifest;
  /** The square the pet is drawn in, px — the shell sized the window around it. */
  stage: number;
  /** The page is running in the desktop shell's own window, so it may move it. */
  inShell: boolean;
  /** A real-time call can be started (the server has a key). */
  callReady: boolean;
  panelOpen: boolean;
  onTogglePanel: () => void;
  onStartCall: () => void;
  onOpenMain: () => void;
  onHide: () => void;
  onChatter: (line: string) => void;
}

export function PetStage({
  manifest,
  stage,
  inShell,
  callReady,
  panelOpen,
  onTogglePanel,
  onStartCall,
  onOpenMain,
  onHide,
  onChatter,
}: PetStageProps) {
  const [clip, setClip] = useState<PetClip>({ name: manifest.idle[0] ?? "", loop: true, token: 0 });
  const [facing, setFacing] = useState<1 | -1>(1);
  const [asleep, setAsleep] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  const mode = useRef<PetMode>("idle");
  const mounted = useRef(true);
  const token = useRef(0);
  const clipName = useRef(clip.name);
  clipName.current = clip.name;
  const manifestRef = useRef(manifest);
  manifestRef.current = manifest;
  const asleepRef = useRef(false);
  asleepRef.current = asleep;
  /** When the last interaction happened; the sleep timer counts from it. */
  const touchedAt = useRef(Date.now());
  const nextIdleAt = useRef(Date.now() + 12_000);
  const nextWanderAt = useRef(Date.now() + 30_000);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);

  /** Puts one clip on screen; a fresh token is what makes asking twice a restart. */
  const show = useCallback((name: string, loop: boolean) => {
    if (name === "") return;
    token.current += 1;
    setClip({ name, loop, token: token.current });
  }, []);

  const goIdle = useCallback(() => {
    mode.current = "idle";
    setAsleep(false);
    const m = manifestRef.current;
    const name = pick(m.idle, Math.random, clipName.current) ?? m.idle[0];
    if (name !== undefined) show(name, true);
    nextIdleAt.current = Date.now() + idleDelay(Math.random);
  }, [show]);

  /** One clip, then back to resting. */
  const playOnce = useCallback(
    (name: string) => {
      mode.current = "once";
      setFacing(1);
      show(name, false);
    },
    [show],
  );

  const startSleep = useCallback(() => {
    if (mode.current === "sleep" || mode.current === "fly") return;
    mode.current = "sleep";
    setAsleep(true);
    show(manifestRef.current.sleep.start, false);
  }, [show]);

  const wake = useCallback(() => {
    touchedAt.current = Date.now();
    if (mode.current !== "sleep") return;
    mode.current = "once";
    setAsleep(false);
    show(manifestRef.current.sleep.end, false);
  }, [show]);

  /** The click: a reaction clip, and a line of chatter now and then. */
  const react = useCallback(() => {
    touchedAt.current = Date.now();
    if (justWoke.current) {
      justWoke.current = false;
      return;
    }
    if (mode.current === "sleep") {
      wake();
      return;
    }
    if (panelOpen) {
      onTogglePanel();
      return;
    }
    const m = manifestRef.current;
    const name = pick(m.click, Math.random);
    if (name !== null) playOnce(name);
    if (Math.random() < 0.35) onChatter(pick(S.pet.chatterLines, Math.random) ?? "");
  }, [onChatter, onTogglePanel, panelOpen, playOnce, wake]);

  /** A throw: integrate the flight at frame rate, moving the window, until it comes down. */
  const fly = useCallback(
    (vx: number, vy: number) => {
      const m = manifestRef.current;
      mode.current = "fly";
      show(m.drag, true);
      const bounds = flightBounds(workArea(), {
        width: window.innerWidth,
        height: window.innerHeight,
      });
      let state = {
        x: window.screenX,
        y: window.screenY,
        vx,
        vy,
      };
      let last = performance.now();
      const step = (now: number): void => {
        if (!mounted.current) return;
        const dt = (now - last) / 1000;
        last = now;
        const next = stepFlight(state, dt, bounds);
        state = next.state;
        window.moveTo(Math.round(state.x), Math.round(state.y));
        if (next.landed) {
          mode.current = "once";
          show(manifestRef.current.drop, false);
          return;
        }
        frame.current = requestAnimationFrame(step);
      };
      frame.current = requestAnimationFrame(step);
    },
    [show],
  );

  /** A stroll: walk the clip while the window slides sideways, then stop. */
  const wander = useCallback(() => {
    if (!inShell) return;
    const m = manifestRef.current;
    const name = pick(m.walk, Math.random);
    if (name === null) return;
    const { dx, durationMs } = wanderStep(Math.random);
    const area = workArea();
    const work = { left: area.x, right: area.x + area.width - window.innerWidth };
    const from = window.screenX;
    const target = Math.max(work.left, Math.min(work.right, from + dx));
    const travel = target - from;
    mode.current = "walk";
    setFacing(travel < 0 ? -1 : 1);
    show(name, true);
    nextWanderAt.current = Date.now() + wanderDelay(Math.random);
    if (Math.abs(travel) < 4) {
      goIdle();
      return;
    }
    const y = window.screenY;
    const started = performance.now();
    const step = (now: number): void => {
      if (!mounted.current || mode.current !== "walk") return;
      const t = Math.min(1, (now - started) / durationMs);
      window.moveTo(Math.round(from + travel * t), y);
      if (t < 1) frame.current = requestAnimationFrame(step);
      else goIdle();
    };
    frame.current = requestAnimationFrame(step);
  }, [goIdle, inShell, show]);

  const rotate = useCallback(() => {
    const m = manifestRef.current;
    if (wantsAction(Math.random)) {
      const name = pick(m.actions, Math.random);
      if (name !== null) {
        playOnce(name);
        return;
      }
    }
    goIdle();
  }, [goIdle, playOnce]);

  // The one clock: sleep, the next resting clip, the next stroll. One interval rather than three
  // timeouts, because all three are "when nothing else is happening" — and one place that reads
  // the mode means an interaction can never be forgotten by a stale timer.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!mounted.current || mode.current !== "idle") return;
      const now = Date.now();
      if (now - touchedAt.current >= SLEEP_AFTER_MS) {
        startSleep();
        return;
      }
      if (inShell && now >= nextWanderAt.current) {
        wander();
        return;
      }
      if (now >= nextIdleAt.current) rotate();
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [inShell, rotate, startSleep, wander]);

  // What plays when a clip ends: sleep falls into its breathing loop, everything else back to
  // resting. A looping clip never fires this.
  const onEnded = useCallback(() => {
    if (!mounted.current) return;
    if (mode.current === "sleep") {
      show(manifestRef.current.sleep.loop, true);
      return;
    }
    if (mode.current === "once") goIdle();
  }, [goIdle, show]);

  // --- the hand ------------------------------------------------------------
  const pressAt = useRef<PetPoint | null>(null);
  const samples = useRef<{ x: number; y: number; t: number }[]>([]);
  const holding = useRef(false);
  /**
   * The press that just woke the pet. Waking is the answer to it — a click reaction on top would
   * cut the stretch-and-yawn clip off after a frame, so the click that woke it says nothing more.
   */
  const justWoke = useRef(false);

  const dragProps = usePointerDrag<Record<string, never>>({
    threshold: DRAG_SLOP_PX,
    begin: (event) => {
      touchedAt.current = Date.now();
      justWoke.current = asleepRef.current;
      if (asleepRef.current) wake();
      setMenu(null);
      pressAt.current = { x: event.screenX, y: event.screenY };
      samples.current = [{ x: event.screenX, y: event.screenY, t: performance.now() }];
      holding.current = false;
      return {};
    },
    onMove: (event) => {
      const last = pressAt.current;
      if (last === null) return;
      const at = { x: event.screenX, y: event.screenY };
      pressAt.current = at;
      if (!holding.current) {
        holding.current = true;
        mode.current = "drag";
        show(manifestRef.current.drag, true);
      }
      const step = petStep(last, at);
      if (step.x !== 0 || step.y !== 0) window.moveBy(step.x, step.y);
      samples.current.push({ x: at.x, y: at.y, t: performance.now() });
      if (samples.current.length > 24) samples.current.shift();
    },
    onEnd: (_payload, dragged) => {
      pressAt.current = null;
      holding.current = false;
      touchedAt.current = Date.now();
      if (!dragged) {
        react();
        return;
      }
      const velocity = throwVelocity(samples.current);
      const speed = Math.hypot(velocity.vx, velocity.vy);
      if (inShell && speed >= THROW_MIN_SPEED) fly(velocity.vx, velocity.vy);
      else if (mode.current === "drag") goIdle();
    },
    onCancel: () => {
      pressAt.current = null;
      holding.current = false;
      if (mode.current === "drag") goIdle();
    },
  });

  /** Moves the window to a corner of the work area — the "显示位置" commands. */
  const moveToCorner = useCallback((horizontal: "left" | "right", vertical: "top" | "bottom") => {
    const area = workArea();
    const x =
      horizontal === "left"
        ? area.x + CORNER_MARGIN
        : area.x + area.width - window.innerWidth - CORNER_MARGIN;
    const y =
      vertical === "top"
        ? area.y + CORNER_MARGIN
        : area.y + area.height - window.innerHeight - CORNER_MARGIN;
    window.moveTo(Math.round(x), Math.round(y));
  }, []);

  const items = useMemo<PetMenuItem[]>(() => {
    const m = manifestRef.current;
    return [
      { id: "open", label: S.pet.menuOpen, onSelect: onOpenMain },
      {
        id: "call",
        label: S.pet.menuCall,
        hint: callReady ? "" : S.pet.menuDisabled,
        disabled: !callReady,
        onSelect: onStartCall,
      },
      { id: "panel", label: S.pet.menuPanel, onSelect: onTogglePanel },
      {
        id: "chatter",
        label: S.pet.menuChatter,
        onSelect: () => onChatter(pick(S.pet.chatterLines, Math.random) ?? ""),
      },
      {
        id: "sleep",
        label: asleep ? S.pet.menuWake : S.pet.menuSleep,
        onSelect: () => (asleep ? wake() : startSleep()),
      },
      {
        id: "actions",
        label: S.pet.menuActions,
        children: m.actions.map((name) => ({
          id: `act-${name}`,
          label: name,
          onSelect: () => playOnce(name),
        })),
      },
      {
        id: "corner",
        label: S.pet.menuCorner,
        children: [
          {
            id: "br",
            label: S.pet.cornerBottomRight,
            onSelect: () => moveToCorner("right", "bottom"),
          },
          {
            id: "bl",
            label: S.pet.cornerBottomLeft,
            onSelect: () => moveToCorner("left", "bottom"),
          },
          { id: "tr", label: S.pet.cornerTopRight, onSelect: () => moveToCorner("right", "top") },
          { id: "tl", label: S.pet.cornerTopLeft, onSelect: () => moveToCorner("left", "top") },
        ],
      },
      { id: "home", label: S.pet.menuHome, onSelect: () => moveToCorner("right", "bottom") },
      { id: "reload", label: S.pet.menuReload, onSelect: () => window.location.reload() },
      { id: "hide", label: S.pet.menuHide, onSelect: onHide },
    ];
  }, [
    asleep,
    callReady,
    moveToCorner,
    onChatter,
    onHide,
    onOpenMain,
    onStartCall,
    onTogglePanel,
    playOnce,
    startSleep,
    wake,
  ]);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={S.pet.open}
        {...dragProps}
        onContextMenu={(event) => {
          event.preventDefault();
          touchedAt.current = Date.now();
          if (asleepRef.current) wake();
          setMenu({ x: event.clientX, y: event.clientY });
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          react();
        }}
        style={{ width: stage, height: stage }}
        className="pet-no-drag relative block shrink-0 cursor-grab touch-none overflow-hidden outline-none select-none active:cursor-grabbing"
      >
        <PetVideo
          base={PET_ANIM_BASE}
          name={clip.name}
          loop={clip.loop}
          token={clip.token}
          mirrored={facing === -1}
          onEnded={onEnded}
          stage={stage}
        />
      </div>
      {menu !== null && (
        <PetMenu items={items} x={menu.x} y={menu.y} onClose={() => setMenu(null)} />
      )}
    </>
  );
}
