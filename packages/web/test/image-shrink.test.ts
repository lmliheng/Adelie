/**
 * Preparing images for the composer (features/chat/image-shrink.ts): what gets re-encoded, the
 * size it is scaled to, and the concurrency that keeps a batch from stalling the browser's
 * decoders. The canvas and bitmap calls themselves are browser APIs and are exercised by hand;
 * the decisions around them are pure and tested here.
 */
import { describe, expect, it } from "vitest";
import {
  MAX_EDGE,
  MIN_BYTES_TO_REENCODE,
  STAGE_CONCURRENCY,
  fitWithin,
  mapWithLimit,
  shrinkPlan,
} from "../src/features/chat/image-shrink";

const big = (type: string) => ({ type, size: MIN_BYTES_TO_REENCODE + 1 });

describe("shrinkPlan", () => {
  it("re-encodes the three bitmap formats a canvas writes, once they are worth it", () => {
    expect(shrinkPlan(big("image/jpeg"))).toEqual({ kind: "reencode" });
    expect(shrinkPlan(big("image/png"))).toEqual({ kind: "reencode" });
    expect(shrinkPlan(big("image/webp"))).toEqual({ kind: "reencode" });
  });

  it("keeps a GIF's animation, an SVG's vectors, and a format the canvas cannot write", () => {
    expect(shrinkPlan(big("image/gif"))).toEqual({ kind: "keep" });
    expect(shrinkPlan(big("image/svg+xml"))).toEqual({ kind: "keep" });
    expect(shrinkPlan(big("image/avif"))).toEqual({ kind: "keep" });
    expect(shrinkPlan(big("image/heic"))).toEqual({ kind: "keep" });
  });

  it("keeps a small file and anything that is not an image at all", () => {
    expect(shrinkPlan({ type: "image/jpeg", size: 120 * 1024 })).toEqual({ kind: "keep" });
    expect(shrinkPlan({ type: "application/pdf", size: 5 * 1024 * 1024 })).toEqual({
      kind: "keep",
    });
  });
});

describe("fitWithin", () => {
  it("scales the long edge down to the cap and keeps the ratio", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: MAX_EDGE, height: 1536 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1536, height: MAX_EDGE });
  });

  it("leaves an image already within the cap, and a degenerate one, alone", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(MAX_EDGE, 100)).toEqual({ width: MAX_EDGE, height: 100 });
    expect(fitWithin(0, 0)).toEqual({ width: 0, height: 0 });
  });
});

describe("mapWithLimit", () => {
  it("answers in input order whatever finishes first", async () => {
    const out = await mapWithLimit([30, 5, 20, 1], 2, async (ms) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      return ms * 2;
    });
    expect(out).toEqual([60, 10, 40, 2]);
  });

  it("never runs more than the limit at once", async () => {
    let running = 0;
    let peak = 0;
    await mapWithLimit([1, 2, 3, 4, 5, 6], STAGE_CONCURRENCY, async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 10));
      running -= 1;
      return null;
    });
    expect(peak).toBe(STAGE_CONCURRENCY);
  });

  it("an empty batch runs nothing", async () => {
    expect(await mapWithLimit([], 2, async () => 1)).toEqual([]);
  });
});
