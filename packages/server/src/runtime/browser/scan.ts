/**
 * A QR sign-in handed to the person in front of the page, driven by this server's browser.
 *
 * The pieces under this file (process, page, qr) can open a site and cut its login code out of
 * the screen; what they cannot do is stay open between two requests. That is all this adds: one
 * browser per Session, kept while its sign-in is in progress, plus the one question that makes
 * the flow a flow — has the page moved on since the code was scanned?
 *
 * It is deliberately not a screenshot service and not a tab manager. The page is loaded for
 * exactly as long as a code is being scanned, an idle browser is put down, and the answers are
 * three: here is the code, it was scanned and the phone is asking, you are in (or the page
 * never showed a code at all).
 *
 * Sign-in is judged from the page itself, because every site draws its own login page and no
 * markup is stable across them: while a square code is on screen the code is the answer; the
 * words a page says when its code was scanned come next (126, 百度 and 微信 all say 已扫码 or
 * 扫描成功); a page that had a code and no longer has one, and says none of that, has moved on
 * to what it was logging into.
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { connectCdp } from "./cdp.js";
import { BrowserPage, PageLoadError } from "./page.js";
import { BrowserProcess, findBrowserBinary } from "./process.js";
import { captureQr, revealLoginQr } from "./qr.js";

/** How long an untouched browser is kept: a login code is useless long before this. */
const IDLE_MS = 10 * 60_000;
/** The window the page is laid out in; a desktop-sized page, as the site expects. */
const VIEWPORT = { width: 1280, height: 860 };

/** What the caller is told about one sign-in. */
export interface ScanStatus {
  state: "none" | "qr" | "scanned" | "signed_in" | "no_qr";
  /** The page's current address ("" while there is no page). */
  url: string;
  /** The address the caller asked for, so a reader can see where it started. */
  requestedUrl: string | null;
  /** The login code as `data:image/png;base64,…`, while one is on screen. */
  image: string | null;
  /** One line on what was found or pressed — for the panel and for a trace. */
  note: string | null;
}

/** The words a login page says once its code has been scanned, in the two languages around. */
const SCANNED = [/已扫码/, /扫描成功/, /已扫描/, /请在手机上确认/, /scan(?:ned)?\s+success/i];

interface OpenScan {
  page: BrowserPage;
  /** Puts this Session's browser down; the page is closed here as well. */
  stop: () => Promise<void>;
  requestedUrl: string;
  state: ScanStatus["state"];
  image: string | null;
  note: string | null;
  /** Whether a code was ever on screen — what makes "no code now" mean signed in. */
  hadQr: boolean;
  lastUsed: number;
}

export interface ScanServiceOptions {
  /** The server's data root; each Session's browser profile lives under it. */
  root: string;
  log?: (line: string) => void;
  /** Stands in for a real browser in tests: receives the profile directory. */
  openPage?: (profileDir: string) => Promise<{ page: BrowserPage; stop: () => Promise<void> }>;
}

/** One browser per Session, and the sign-in it is holding. */
export class ScanService {
  private readonly scans = new Map<string, OpenScan>();
  /** One serialized chain per Session: a start and a poll must not drive one page at once. */
  private readonly chains = new Map<string, Promise<unknown>>();
  private readonly log: (line: string) => void;

  constructor(private readonly options: ScanServiceOptions) {
    this.log = options.log ?? ((line: string): void => void process.stderr.write(`${line}\n`));
  }

  /** Whether this machine can run a browser at all. */
  available(): boolean {
    return this.options.openPage !== undefined || findBrowserBinary() !== null;
  }

  /** Loads a site and hands back its login code (or says why there is none). */
  async start(sessionId: string, rawUrl: string): Promise<ScanStatus> {
    const url = httpUrl(rawUrl);
    return this.run(sessionId, async () => {
      await this.sweep();
      const scan = await this.open(sessionId);
      scan.requestedUrl = url;
      scan.lastUsed = Date.now();
      try {
        await scan.page.goto(url);
      } catch (err) {
        // The browser is still drawing the site it was on before: that page's code is the old
        // site's code, and "a code was here and now is gone" — the test for a finished sign-in —
        // would report this address as signed in. Put the browser down so the next attempt
        // starts empty, and answer with the address that failed rather than the one still drawn.
        const failed: ScanStatus = {
          state: "no_qr",
          url,
          requestedUrl: url,
          image: null,
          note:
            err instanceof PageLoadError
              ? `打不开 ${url}：${err.message}`
              : `打不开 ${url}：${String(err)}`,
        };
        await this.putDown(sessionId, scan);
        return failed;
      }
      let found: Awaited<ReturnType<typeof revealLoginQr>>;
      try {
        found = await revealLoginQr(scan.page, { attempts: 3, settleMs: 1_500 });
      } catch (err) {
        // The address opened, but the page cannot be looked at at all (the browser was killed,
        // crashed, or lost its CDP connection). That is not "this page has no code": leaving
        // this browser in the map would let the next poll answer from a page nothing can read.
        const failed = unreadable(url, err);
        await this.putDown(sessionId, scan);
        return failed;
      }
      if (found === null) {
        scan.state = "no_qr";
        scan.image = null;
        scan.hadQr = false;
        scan.note = "页面上没找到登录二维码";
        return this.statusOf(scan);
      }
      scan.state = "qr";
      scan.image = pngUrl(found.png);
      scan.hadQr = true;
      const side = Math.round(Math.max(found.candidate.box.width, found.candidate.box.height));
      scan.note =
        found.clicks.length === 0
          ? `二维码 ${side}px，页面默认就是扫码登录`
          : `点了「${found.clicks.join("」「")}」切到扫码，二维码 ${side}px`;
      return this.statusOf(scan);
    });
  }

  /** Where the sign-in has got to. Cheap enough to poll every couple of seconds. */
  async poll(sessionId: string): Promise<ScanStatus> {
    return this.run(sessionId, async () => {
      const scan = this.scans.get(sessionId);
      if (scan === undefined) return emptyStatus();
      scan.lastUsed = Date.now();
      try {
        await this.probe(scan);
      } catch (err) {
        // Nothing could be read from the page: the browser is gone. "No code now" only means a
        // finished sign-in after a code was seen on a page that could be read; answering
        // `signed_in` here would tell the person they are in while nothing is in. Put the
        // browser down so the next attempt starts empty, and say what happened.
        const failed = unreadable(scan.requestedUrl, err);
        await this.putDown(sessionId, scan);
        return failed;
      }
      return this.statusOf(scan);
    });
  }

  /** Puts the Session's browser down. Safe to call when there is none. */
  async close(sessionId: string): Promise<void> {
    await this.run(sessionId, async () => {
      const scan = this.scans.get(sessionId);
      if (scan === undefined) return;
      this.scans.delete(sessionId);
      await stopScan(scan, this.log);
    });
  }

  /** Puts every browser down: the server is going away, or a Session was deleted. */
  async closeAll(): Promise<void> {
    const ids = [...this.scans.keys()];
    await Promise.all(ids.map((id) => this.close(id).catch(() => undefined)));
  }

  /** Forgets this Session's browser and puts it down, wherever the flow gave up on it. */
  private async putDown(sessionId: string, scan: OpenScan): Promise<void> {
    this.scans.delete(sessionId);
    await stopScan(scan, this.log);
  }

  private async probe(scan: OpenScan): Promise<void> {
    // Deliberately not caught into null: "the page has no code" and "the page cannot be read"
    // are different answers, and only the first one may move the sign-in forward (see poll).
    const shot = await captureQr(scan.page);
    if (await scannedWords(scan.page)) {
      scan.state = "scanned";
      scan.note = "已扫码，等手机确认";
      return;
    }
    if (shot !== null) {
      scan.state = "qr";
      scan.image = pngUrl(shot.png);
      scan.hadQr = true;
      return;
    }
    scan.image = null;
    scan.state = scan.hadQr ? "signed_in" : "no_qr";
    scan.note = scan.hadQr ? "登录成功，登录态留在服务器的这份浏览器里" : "页面上没找到登录二维码";
  }

  /** The Session's browser, started on first use. */
  private async open(sessionId: string): Promise<OpenScan> {
    const existing = this.scans.get(sessionId);
    if (existing !== undefined) return existing;
    const profileDir = path.join(this.options.root, "browser-scan", safeName(sessionId));
    const scan: OpenScan =
      this.options.openPage !== undefined
        ? {
            ...(await this.options.openPage(profileDir)),
            requestedUrl: "",
            state: "none",
            image: null,
            note: null,
            hadQr: false,
            lastUsed: Date.now(),
          }
        : await this.startRealBrowser(profileDir);
    this.scans.set(sessionId, scan);
    this.log(`[browser-scan] ${sessionId} started`);
    return scan;
  }

  private async startRealBrowser(profileDir: string): Promise<OpenScan> {
    const browser = await BrowserProcess.start({
      profileDir,
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      log: this.log,
    });
    try {
      const cdp = await connectCdp(browser.endpoint);
      const page = await BrowserPage.open(cdp, VIEWPORT);
      return {
        page,
        stop: async () => {
          await page.close().catch(() => undefined);
          cdp.close();
          await browser.stop().catch(() => undefined);
        },
        requestedUrl: "",
        state: "none",
        image: null,
        note: null,
        hadQr: false,
        lastUsed: Date.now(),
      };
    } catch (err) {
      await browser.stop().catch(() => undefined);
      throw err;
    }
  }

  /** Closes browsers nobody has asked about for a while. */
  private async sweep(): Promise<void> {
    const now = Date.now();
    for (const [sessionId, scan] of this.scans) {
      if (now - scan.lastUsed < IDLE_MS) continue;
      this.scans.delete(sessionId);
      void stopScan(scan, this.log);
    }
  }

  /** The answer, read at the moment it is asked: the page may have moved on since the start. */
  private async statusOf(scan: OpenScan): Promise<ScanStatus> {
    const url = await scan.page.url().catch(() => scan.requestedUrl);
    return {
      state: scan.state,
      url: url === "" ? scan.requestedUrl : url,
      requestedUrl: scan.requestedUrl === "" ? null : scan.requestedUrl,
      image: scan.image,
      note: scan.note,
    };
  }

  private run<T>(sessionId: string, work: () => Promise<T>): Promise<T> {
    const previous = this.chains.get(sessionId) ?? Promise.resolve();
    const next = previous.then(work, work);
    const settled = next.catch(() => undefined);
    this.chains.set(sessionId, settled);
    void settled.then(() => {
      if (this.chains.get(sessionId) === settled) this.chains.delete(sessionId);
    });
    return next;
  }
}

async function stopScan(scan: OpenScan, log: (line: string) => void): Promise<void> {
  await scan.stop().catch(() => undefined);
  log("[browser-scan] a browser was put down");
}

/**
 * The page's own visible words. A login page keeps every state's copy in the document at once
 * and shows one of them, so neither `innerText` nor `textContent` is enough: WeChat's connect
 * frame carries its whole client in inline `<script>`s whose source names 扫描成功, and 126
 * keeps 扫描成功 in a hidden `<div>` — reading either reports "scanned" the moment the page
 * loads. Only text whose element is actually laid out counts.
 */
const VISIBLE_TEXT = `(() => {
  if (!document.body) return "";
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walk.nextNode())) {
    const el = node.parentElement;
    if (!el) continue;
    const tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "TEMPLATE") continue;
    if (el.getClientRects().length === 0) continue;
    const text = node.nodeValue;
    if (text && text.trim() !== "") out.push(text.trim());
  }
  return out.join("\\n");
})()`;

/** Whether any frame of the page says its code was scanned and is waiting on the phone. */
async function scannedWords(page: BrowserPage): Promise<boolean> {
  const frames = await page.frames().catch(() => []);
  const texts = await Promise.all(
    frames.map((frame) => page.evaluateIn<string>(frame.frameId, VISIBLE_TEXT).catch(() => "")),
  );
  return texts.some((text) => typeof text === "string" && SCANNED.some((re) => re.test(text)));
}

function emptyStatus(): ScanStatus {
  return { state: "none", url: "", requestedUrl: null, image: null, note: null };
}

/**
 * The answer when the page cannot be looked at at all — the browser was killed, crashed, or
 * lost its CDP connection, so neither its code nor its words can be asked for. It is `no_qr`
 * with the reason, never `signed_in`: a finished sign-in is "a code was on screen and is gone
 * now", and that cannot be told from a page nobody can read.
 */
function unreadable(url: string, err: unknown): ScanStatus {
  return {
    state: "no_qr",
    url,
    requestedUrl: url === "" ? null : url,
    image: null,
    note: `读不到页面：${err instanceof Error ? err.message : String(err)}`,
  };
}

function pngUrl(png: Buffer): string {
  return `data:image/png;base64,${png.toString("base64")}`;
}

/** A Session id as a directory name: ids are UUID-shaped, but nothing here trusts that. */
function safeName(sessionId: string): string {
  return sessionId.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/** The requested address, refused unless it is a plain web page. */
export function httpUrl(raw: string): string {
  const url = new URL(raw.trim());
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("只支持 http(s) 地址");
  }
  return url.toString();
}

/** Removes a Session's profile once its Session is gone. */
export async function removeProfile(root: string, sessionId: string): Promise<void> {
  await rm(path.join(root, "browser-scan", safeName(sessionId)), { recursive: true, force: true });
}
