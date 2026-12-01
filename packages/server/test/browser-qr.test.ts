/**
 * Choosing the login code on a page nobody controls, without a browser: the page object is a
 * stand-in that answers with the shapes a real page produces.
 *
 * Two properties matter and neither is visible from the code alone:
 * - a candidate found inside a frame is lifted by that frame's offset, or the cut-out picture
 *   is taken from whatever happens to be at those coordinates on the page;
 * - the app-download badge (126 draws one, named "qrcode-126-icon") is not the login code.
 *   The badge is filtered in the page's own script, which is why the stand-in returns the
 *   candidates already scored instead of raw elements.
 */
import { describe, expect, it } from "vitest";
import type { Box, BrowserPage } from "../src/runtime/browser/page.js";
import { captureQr, findQrCodes, revealLoginQr } from "../src/runtime/browser/qr.js";

interface PageAnswer {
  /** Candidates per frame id, as the in-page script would return them. */
  candidates?: Record<string, Array<{ box: Box; score: number; why: string[] }>>;
  /** Frame → offset in the page. */
  offsets?: Record<string, { x: number; y: number }>;
  /** What each switch click reports, in order; null means "no switch found". */
  switches?: Array<string | null>;
  /** The page shows its code only after a switch was pressed, as 126's does. */
  qrAfterSwitch?: boolean;
  /**
   * The first N captures are flat whites — the login card is laid out and its code is not
   * painted yet, which is what a picture taken too early looks like.
   */
  blankCaptures?: number;
}

function fakePage(answer: PageAnswer) {
  const shots: Array<{ clip?: Box; scale: number }> = [];
  const scripts: string[] = [];
  let clickIndex = 0;
  let clicked = false;
  const frames = Object.keys(answer.candidates ?? {}).map((frameId) => ({
    frameId,
    url: `https://${frameId}.example.com/`,
  }));
  const page = {
    async frames() {
      return frames;
    },
    async evaluateIn(frameId: string, expression: string) {
      scripts.push(expression);
      // The switch script returns a click result; the finder script returns candidates.
      if (expression.includes("data-adelie-qr-clicked")) {
        const label = answer.switches?.[clickIndex] ?? null;
        clickIndex += 1;
        if (label === null) return { clicked: false };
        clicked = true;
        return { clicked: true, label };
      }
      if (answer.qrAfterSwitch === true && !clicked) return [];
      return answer.candidates?.[frameId] ?? [];
    },
    async frameOffset(frameId: string) {
      return answer.offsets?.[frameId] ?? { x: 0, y: 0 };
    },
    async screenshot(clip?: Box, scale = 1) {
      shots.push({ clip, scale });
      const blank = shots.length <= (answer.blankCaptures ?? 0);
      // A real code is dense: a few kilobytes even at 300px. A flat rectangle is a few bytes.
      return blank ? Buffer.from("png") : Buffer.alloc(5_000, 7);
    },
  };
  return { page: page as unknown as BrowserPage, shots, scripts };
}

const BOX: Box = { x: 10, y: 20, width: 90, height: 90 };

describe("findQrCodes", () => {
  it("lifts a code found inside a frame into page coordinates", async () => {
    const { page } = fakePage({
      candidates: {
        main: [],
        login: [{ box: BOX, score: 100, why: ["90px"] }],
      },
      offsets: { login: { x: 400, y: 250 } },
    });
    const found = await findQrCodes(page);
    expect(found).toHaveLength(1);
    expect(found[0]?.box).toEqual({ x: 410, y: 270, width: 90, height: 90 });
    expect(found[0]?.frameUrl).toBe("https://login.example.com/");
  });

  it("orders the page's and the frames' candidates by score together", async () => {
    const { page } = fakePage({
      candidates: {
        main: [{ box: BOX, score: 10, why: ["low"] }],
        login: [{ box: BOX, score: 90, why: ["high"] }],
      },
    });
    const found = await findQrCodes(page);
    expect(found.map((c) => c.score)).toEqual([90, 10]);
  });

  it("survives a frame that cannot be read at all", async () => {
    const { page } = fakePage({
      candidates: { main: [{ box: BOX, score: 5, why: [] }] },
    });
    // A frame whose document is gone answers nothing; the page's own candidate still counts.
    await expect(findQrCodes(page)).resolves.toHaveLength(1);
  });
});

describe("captureQr", () => {
  it("scales a small code up to something a phone can read", async () => {
    const { page, shots } = fakePage({
      candidates: { main: [{ box: { x: 0, y: 0, width: 87, height: 87 }, score: 50, why: [] }] },
    });
    const shot = await captureQr(page);
    expect(shot).not.toBeNull();
    // 320 / 87 rounds up to 4.
    expect(shots[0]?.scale).toBe(4);
    expect(shots[0]?.clip).toEqual({ x: 0, y: 0, width: 87, height: 87 });
  });

  it("never scales past 8×, and never below 1×", async () => {
    const tiny = fakePage({
      candidates: { main: [{ box: { x: 0, y: 0, width: 30, height: 30 }, score: 50, why: [] }] },
    });
    await captureQr(tiny.page);
    expect(tiny.shots[0]?.scale).toBe(8);

    const big = fakePage({
      candidates: { main: [{ box: { x: 0, y: 0, width: 320, height: 320 }, score: 50, why: [] }] },
    });
    await captureQr(big.page);
    expect(big.shots[0]?.scale).toBe(1);
  });

  it("looks again at a box whose picture is not painted yet", async () => {
    const { page, shots } = fakePage({
      candidates: { main: [{ box: { x: 0, y: 0, width: 180, height: 180 }, score: 50, why: [] }] },
      blankCaptures: 1,
    });
    const shot = await captureQr(page);
    // The first look was a white square: it was taken again, and the second one is the code.
    expect(shots).toHaveLength(2);
    expect(shot?.png.length).toBe(5_000);
  });

  it("answers null when the page shows nothing square enough", async () => {
    const { page } = fakePage({ candidates: { main: [] } });
    await expect(captureQr(page)).resolves.toBeNull();
  });
});

describe("revealLoginQr", () => {
  it("returns the code straight away when the page already shows one", async () => {
    const { page, scripts } = fakePage({
      candidates: { main: [{ box: BOX, score: 50, why: [] }] },
    });
    const shot = await revealLoginQr(page);
    expect(shot?.clicks).toEqual([]);
    // Nothing was clicked: the switch script never ran.
    expect(scripts.some((s) => s.includes("data-adelie-qr-clicked"))).toBe(false);
  });

  it("clicks the scan switch and finds the code on the next look", async () => {
    // The page grows a code only after the switch is pressed, which is how 126 behaves.
    const { page } = fakePage({
      candidates: { main: [{ box: BOX, score: 60, why: ["180px"] }] },
      switches: ["扫码登录"],
      qrAfterSwitch: true,
    });
    const shot = await revealLoginQr(page, { settleMs: 0 });
    expect(shot?.clicks).toEqual(["扫码登录"]);
    expect(shot?.candidate.box).toEqual(BOX);
  });

  it("gives up when there is no switch to press", async () => {
    const { page } = fakePage({ candidates: { main: [] }, switches: [null] });
    await expect(revealLoginQr(page, { settleMs: 0 })).resolves.toBeNull();
  });
});
