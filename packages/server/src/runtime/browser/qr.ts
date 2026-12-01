/**
 * Finding the login QR code on a page, and taking a picture of it.
 *
 * The page is an arbitrary third-party site, so there is nothing stable to hook: no id, no
 * class name, no framework. What every one of these login codes does share is that it is a
 * **square image a person is meant to point a phone at** — a canvas, an `<img>`, or an inline
 * `<svg>`, roughly 100–360 CSS pixels on a side, with words like 扫码 or "scan" next to it.
 * That is what this scores, and it reports its reasons so a caller can say why it picked one.
 *
 * Frames are searched too, and a hit inside one is lifted by that frame's offset (page.ts):
 * many login pages are a shell with the form in an iframe, and the code is inside it.
 */
import type { Box, BrowserPage } from "./page.js";

/** One square thing that might be the login code. */
export interface QrCandidate {
  /** Where to cut the picture, in page coordinates. */
  box: Box;
  /** Higher is more likely. Only the ordering matters, not the absolute value. */
  score: number;
  /** Why it scored what it did: `["180px", "near-qr-text", "named"]`. */
  why: string[];
  /** The frame it was found in ("" is the main frame), for the caller's log. */
  frameUrl: string;
}

/** Smallest and largest a login code is drawn: below is an icon, above is a poster. */
const MIN_SIDE = 80;
const MAX_SIDE = 360;

/** The edge a captured code is scaled up to, at least: a phone camera wants more than 90px. */
const TARGET_PX = 320;

/**
 * A capture smaller than this is one flat colour. A login page lays its card out before it
 * paints the code — a `<canvas>` that is still empty, a background image still loading — and a
 * picture taken in that window is a blank white square that looks exactly like a successful
 * capture to every caller that does not decode it. A real code at ≥300px is an order of
 * magnitude larger. So a flat capture is not taken as the answer; the box is given a moment.
 */
const FLAT_PNG_BYTES = 4_000;
/** How long a code gets to be painted, and how many times the box is looked at again. */
const PAINT_TRIES = 3;
const PAINT_WAIT_MS = 350;

/**
 * The script that runs in ONE frame and scores its square images. Kept as a string because it
 * has to execute in the page, and written as a plain function so it can be read as one.
 */
const FIND_SCRIPT = `(() => {
  const MIN = ${MIN_SIDE}, MAX = ${MAX_SIDE};
  const QR_WORDS = /扫码|扫一扫|二维码|扫一扫登录|scan\\s*(this\\s*)?(qr|code)|qr\\s*code/i;
  const out = [];
  const seen = new Set();
  const nearWords = (el) => {
    let node = el;
    for (let depth = 0; depth < 4 && node; depth += 1, node = node.parentElement) {
      const text = (node.innerText || node.textContent || "").slice(0, 600);
      if (QR_WORDS.test(text)) return true;
    }
    return false;
  };
  const named = (el) => {
    const hay = ((el.id || "") + " " + (typeof el.className === "string" ? el.className : "")).toLowerCase();
    return /qr|qrcode|qr-code|scan/.test(hay);
  };
  // An app-download badge is also a small square with a QR-ish name (126's is literally
  // "qrcode-126-icon"), and it is not a login code.
  const isBadge = (el) => {
    const hay = ((el.id || "") + " " + (typeof el.className === "string" ? el.className : "")).toLowerCase();
    return /app-icon|appcode|download|store-badge|logo/.test(hay);
  };
  const nodes = document.querySelectorAll(
    "canvas, img, svg, [class*='qr'], [id*='qr'], [class*='Qr'], [id*='Qr'], [class*='QR']"
  );
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    const w = r.width, h = r.height;
    if (w < MIN || h < MIN || w > MAX || h > MAX) continue;
    const side = Math.max(w, h);
    const square = Math.abs(w - h) / side;
    if (square > 0.08) continue;
    if (r.bottom <= 0 || r.right <= 0) continue;
    if (r.top >= innerHeight || r.left >= innerWidth) continue;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    if (Number(style.opacity) < 0.2) continue;
    if (isBadge(el)) continue;
    const key = Math.round(r.left) + ":" + Math.round(r.top) + ":" + Math.round(w) + ":" + Math.round(h);
    if (seen.has(key)) continue;
    seen.add(key);
    const why = [Math.round(side) + "px"];
    let score = 40 - square * 300;
    // A login code is drawn around 160–200px; further from that is less likely to be it.
    score += 30 - Math.abs(side - 180) / 5;
    if (nearWords(el)) { score += 45; why.push("near-qr-text"); }
    if (named(el)) { score += 20; why.push("named"); }
    out.push({ box: { x: r.left, y: r.top, width: w, height: h }, score, why });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, 6);
})()`;

/** Every frame's candidates, lifted into page coordinates and sorted. */
export async function findQrCodes(page: BrowserPage): Promise<QrCandidate[]> {
  const frames = await page.frames();
  const found: QrCandidate[] = [];
  for (const frame of frames) {
    const local = await page
      .evaluateIn<RawCandidate[]>(frame.frameId, FIND_SCRIPT)
      .catch(() => [] as RawCandidate[]);
    if (local.length === 0) continue;
    const offset = await page.frameOffset(frame.frameId).catch(() => ({ x: 0, y: 0 }));
    for (const item of local) {
      found.push({
        box: {
          x: item.box.x + offset.x,
          y: item.box.y + offset.y,
          width: item.box.width,
          height: item.box.height,
        },
        score: item.score,
        why: item.why,
        frameUrl: frame.url,
      });
    }
  }
  return found.sort((a, b) => b.score - a.score);
}

interface RawCandidate {
  box: Box;
  score: number;
  why: string[];
}

/**
 * The best candidate, cut out of the page as a PNG. Null when the page shows nothing that
 * looks like a login code — which for this feature is a normal answer, not an error.
 */
export async function captureQr(
  page: BrowserPage,
): Promise<{ png: Buffer; candidate: QrCandidate } | null> {
  const candidates = await findQrCodes(page);
  const best = candidates[0];
  if (best === undefined) return null;
  // A login code is often drawn around 90px; at that size a phone camera has to be held very
  // still. Scaling the capture up is free for a code (it is flat black and white) and makes
  // the difference between "scan it" and "lean in and squint".
  const side = Math.max(best.box.width, best.box.height);
  const scale = Math.min(8, Math.max(1, Math.ceil(TARGET_PX / side)));
  let png = await page.screenshot(best.box, scale);
  // The box is there but its picture may not be yet (see FLAT_PNG_BYTES): look again rather
  // than hand back a white square as if it were a code.
  for (let attempt = 1; attempt < PAINT_TRIES && png.length < FLAT_PNG_BYTES; attempt += 1) {
    await new Promise((r) => setTimeout(r, PAINT_WAIT_MS));
    png = await page.screenshot(best.box, scale);
  }
  return { png, candidate: best };
}

/**
 * The switch that turns a password form into a QR one. Clicking the wrong thing is the risk
 * here, so the net is narrow: an element that SAYS 扫码/scan, or is named like a QR control,
 * and is big enough to be a control but small enough not to be a panel. Each element is
 * marked as clicked so a second round cannot toggle the same switch back.
 *
 * The match goes to the smallest label that matched, not the first in document order: a login
 * card usually wraps both tabs ("使用账号登录" beside "微信扫一扫…") in one element, and clicking
 * that wrapper is a coin flip between the two forms — 微信公众平台's card is exactly this.
 */
const REVEAL_SCRIPT = `(() => {
  const words = /扫码|扫一扫|二维码|二维码登录|scan\\s*(this\\s*)?(qr|code)|qr\\s*code|scan\\s*to\\s*(log\\s*in|sign\\s*in)/i;
  const hits = [];
  for (const el of document.querySelectorAll("a, button, div, span, li, i")) {
    const text = (el.innerText || el.textContent || "").trim();
    const hay = ((el.id || "") + " " + (typeof el.className === "string" ? el.className : "") +
      " " + (el.getAttribute("title") || "") + " " + (el.getAttribute("aria-label") || "")).toLowerCase();
    const says = words.test(text) || /qr|scan/.test(hay);
    if (!says) continue;
    if (el.hasAttribute("data-adelie-qr-clicked")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || r.width > 480 || r.height > 480) continue;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    hits.push({ el, label: (text || hay).replace(/\\s+/g, " ").slice(0, 40), length: text.length });
  }
  if (hits.length === 0) return { clicked: false };
  // The innermost match: nothing below it also matched, so the click lands on one label.
  const inner = hits.filter((a) => !hits.some((b) => b !== a && a.el.contains(b.el)));
  const target = (inner.length > 0 ? inner : hits).sort((a, b) => a.length - b.length)[0];
  target.el.setAttribute("data-adelie-qr-clicked", "1");
  target.el.click();
  return { clicked: true, label: target.label };
})()`;

/** Clicks one QR switch anywhere in the page; the human-readable label, or null. */
async function clickQrSwitch(page: BrowserPage): Promise<string | null> {
  for (const frame of await page.frames()) {
    const hit = await page
      .evaluateIn<{ clicked: boolean; label?: string }>(frame.frameId, REVEAL_SCRIPT)
      .catch(() => null);
    if (hit?.clicked === true) return hit.label ?? "qr-switch";
  }
  return null;
}

/**
 * The login code, switching the page over to its scan form first when it opens on a password
 * form. 126 does exactly that: the QR only exists after its corner toggle is clicked, and a
 * search before that click finds the app-download badge instead.
 *
 * `clicks` is what was pressed to get there, so a caller can say why the page changed.
 */
export async function revealLoginQr(
  page: BrowserPage,
  opts: { attempts?: number; settleMs?: number } = {},
): Promise<{ png: Buffer; candidate: QrCandidate; clicks: string[] } | null> {
  const attempts = opts.attempts ?? 2;
  const settleMs = opts.settleMs ?? 1_200;
  const clicks: string[] = [];
  // Look before pressing anything: a login page commonly paints its card before its code, and
  // pressing a switch in that window is how the wrong tab gets chosen — 微信公众平台's card puts
  // the password toggle beside the scan label, so a click there can flip the very form we want.
  for (const wait of [0, 400, 800]) {
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const shot = await captureQr(page);
    if (shot !== null) return { ...shot, clicks };
  }
  for (let round = 0; round < attempts; round += 1) {
    const label = await clickQrSwitch(page);
    if (label === null) break;
    clicks.push(label);
    await new Promise((r) => setTimeout(r, settleMs));
    const shot = await captureQr(page);
    if (shot !== null) return { ...shot, clicks };
  }
  return null;
}
