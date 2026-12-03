/**
 * The video the pet is drawn on: two <video> elements that cross-fade, so changing what the pet is
 * doing never blinks through an empty frame.
 *
 * One element could hold one clip, and switching clips would mean setting `src` on it — which
 * clears the picture until the new file has decoded. That gap is what makes a video pet look like
 * a slideshow. Instead the incoming clip loads in the hidden element, and only once it has a frame
 * is it brought forward; the outgoing one is paused and released just after the fade.
 *
 * The clips carry an alpha channel (VP9), so the window's transparency shows between the character
 * and the desktop — nothing here composites or crops. The stage sizes the box; `object-contain`
 * keeps the 16:9 frame inside whatever box that is.
 */
import { useEffect, useRef, useState } from "react";
import { petClipBox } from "../pet-size";
import { petAnimUrl } from "./manifest";

/** How long the cross-fade runs, ms. Has to match the class on the elements below. */
const FADE_MS = 150;

export interface PetVideoProps {
  /** The base the clips are served under (manifest.ts's PET_ANIM_BASE). */
  base: string;
  /** Clip name, from the manifest. Empty draws nothing yet. */
  name: string;
  /** Whether this clip loops. */
  loop: boolean;
  /**
   * Bumped by the stage every time it asks for a clip — asking for the same clip again (a second
   * click, a second nap) restarts it instead of being read as "already showing".
   */
  token: number;
  /** Draw it facing left. The clips are drawn facing the viewer's right. */
  mirrored: boolean;
  /** The front clip played to its end (never fires for a looping clip). */
  onEnded: () => void;
  /** The square the pet is drawn in, px (pet-size.ts's petStagePx). */
  stage: number;
}

export function PetVideo({ base, name, loop, token, mirrored, onEnded, stage }: PetVideoProps) {
  const slotA = useRef<HTMLVideoElement | null>(null);
  const slotB = useRef<HTMLVideoElement | null>(null);
  const slotOf = (index: 0 | 1) => (index === 0 ? slotA : slotB);
  const [front, setFront] = useState<0 | 1>(0);
  const frontRef = useRef<0 | 1>(0);
  /** The generation of the newest load: a slower, older load must not be promoted over it. */
  const generation = useRef(0);
  /** What the front element currently holds, so "same clip again" can restart rather than reload. */
  const showing = useRef<{ name: string; token: number }>({ name: "", token: -1 });
  const ended = useRef(onEnded);
  ended.current = onEnded;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (name === "") return;
    const frontEl = slotOf(frontRef.current).current;
    if (showing.current.name === name && showing.current.token === token) {
      // The same clip asked for again: start it over where it is.
      if (frontEl !== null) {
        frontEl.currentTime = 0;
        void frontEl.play().catch(() => {});
      }
      return;
    }
    const back: 0 | 1 = frontRef.current === 0 ? 1 : 0;
    const el = slotOf(back).current;
    if (el === null) return;
    const mine = generation.current + 1;
    generation.current = mine;
    el.src = petAnimUrl(base, name);
    const promote = (): void => {
      if (!mounted.current || mine !== generation.current) return;
      void el.play().catch(() => {});
      const previous = frontRef.current;
      frontRef.current = back;
      setFront(back);
      showing.current = { name, token };
      // Retire the outgoing element once the fade is over — not immediately, or the cross-fade
      // would be a cut. Releasing `src` is what stops the browser from decoding it forever.
      const retire = slotOf(previous).current;
      window.setTimeout(() => {
        if (frontRef.current === previous || retire === null) return;
        retire.pause();
        retire.removeAttribute("src");
        retire.load();
      }, FADE_MS + 80);
    };
    if (el.readyState >= 2) promote();
    else el.addEventListener("loadeddata", promote, { once: true });
    return () => el.removeEventListener("loadeddata", promote);
    // `loop` is deliberately absent: it is a live attribute on both elements (see the JSX), and
    // re-running this effect for it would restart the clip whenever the stage changed its mind.
  }, [base, name, token]);

  // The whole 640×360 frame, scaled and offset so the crop square fills the stage; the stage
  // clips it. See pet-size.ts's petClipBox for why it is a crop and not the frame.
  const box = petClipBox(stage);

  return (
    <>
      {[0, 1].map((slot) => (
        <video
          key={slot}
          ref={slotOf(slot as 0 | 1)}
          muted
          playsInline
          preload="auto"
          loop={loop}
          aria-hidden="true"
          onEnded={() => {
            if (frontRef.current === slot) ended.current();
          }}
          className="pointer-events-none absolute max-w-none transition-opacity"
          style={{
            width: box.width,
            height: box.height,
            left: box.left,
            top: box.top,
            opacity: front === slot ? 1 : 0,
            transitionDuration: `${FADE_MS}ms`,
            transform: mirrored ? "scaleX(-1)" : undefined,
          }}
        />
      ))}
    </>
  );
}
