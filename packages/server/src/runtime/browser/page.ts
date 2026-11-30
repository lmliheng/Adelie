/**
 * One page in the server's browser, driven over CDP: go somewhere, read it, click it, type into
 * it, and take a picture of it.
 *
 * The primitives are deliberately few. What this exists for is signing a person into a site
 * whose login page is a QR code: load the page, find the code, hand the pixels back, and later
 * ask whether the page has moved on. Everything else a caller might want — a full scraping API,
 * a screencast — is what the deleted server browser tried to be, and the part of it that hurt
 * was the stream, not the page.
 *
 * A page is a `Target` of its own, attached flattened (see cdp.ts), so one connection can drive
 * several pages and none of them is the browser's own blank window.
 */
import { CdpError, type CdpConnection } from "./cdp.js";

/** How long a navigation may take before it counts as failed. */
const NAVIGATE_TIMEOUT_MS = 45_000;
/** How long a page gets to reach `readyState === "complete"` after the navigation was accepted. */
const LOAD_TIMEOUT_MS = 30_000;
/** Poll interval while waiting for the page to settle. */
const LOAD_POLL_MS = 250;

/** A rectangle in CSS pixels, relative to the viewport's top-left. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageSize {
  width: number;
  height: number;
}

/** A page that could not be reached at all: DNS, TLS, a refused connection. */
export class PageLoadError extends Error {
  constructor(
    readonly url: string,
    message: string,
  ) {
    super(message);
    this.name = "PageLoadError";
  }
}

export class BrowserPage {
  /** Default execution contexts by frame: a child frame's document is reachable HERE, even
   * when it is cross-origin, which `Page.createIsolatedWorld` cannot promise (it refuses the
   * frame with "No frame for given id found" — the QQ and 126 login pages both do this). */
  private readonly contexts = new Map<string, number>();
  private readonly unsubscribe: () => void;

  private constructor(
    private readonly cdp: CdpConnection,
    readonly targetId: string,
    private readonly sessionId: string,
  ) {
    this.unsubscribe = cdp.onEvent((event) => {
      if (event.sessionId !== this.sessionId) return;
      if (event.method === "Runtime.executionContextCreated") {
        const context = event.params["context"] as {
          id: number;
          auxData?: { frameId?: string; isDefault?: boolean };
        };
        const frameId = context.auxData?.frameId;
        if (frameId === undefined) return;
        // Only the document's own context: an isolated world would answer with the same DOM,
        // and keeping both would make "which one" depend on arrival order.
        if (context.auxData?.isDefault === false) return;
        this.contexts.set(frameId, context.id);
      } else if (event.method === "Runtime.executionContextDestroyed") {
        const id = event.params["executionContextId"];
        for (const [frameId, contextId] of this.contexts) {
          if (contextId === id) this.contexts.delete(frameId);
        }
      }
    });
  }

  /** Opens a blank page of the given size and attaches to it. */
  static async open(cdp: CdpConnection, size: PageSize): Promise<BrowserPage> {
    const { targetId } = (await cdp.call("Target.createTarget", {
      url: "about:blank",
    })) as { targetId: string };
    const { sessionId } = (await cdp.call("Target.attachToTarget", {
      targetId,
      flatten: true,
    })) as { sessionId: string };
    const page = new BrowserPage(cdp, targetId, sessionId);
    await cdp.call("Page.enable", {}, sessionId);
    await cdp.call("Runtime.enable", {}, sessionId);
    // A tab created inside the running window inherits that window's size; the override is
    // what makes the viewport a stated number rather than whatever the window happens to be.
    await cdp.call(
      "Emulation.setDeviceMetricsOverride",
      { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: false },
      sessionId,
    );
    return page;
  }

  /** The page as its own caller sees it: for tests that speak to a fake connection. */
  get target(): { targetId: string; sessionId: string } {
    return { targetId: this.targetId, sessionId: this.sessionId };
  }

  /** Loads a URL and waits for the document to finish. Throws `PageLoadError` when it cannot. */
  async goto(url: string, timeoutMs = NAVIGATE_TIMEOUT_MS): Promise<void> {
    const answer = (await this.cdp.call("Page.navigate", { url }, this.sessionId)) as {
      errorText?: string;
      frameId?: string;
    };
    if (answer.errorText !== undefined && answer.errorText !== "") {
      throw new PageLoadError(url, answer.errorText);
    }
    await this.waitForReady(LOAD_TIMEOUT_MS);
  }

  /** Waits until the document reports `complete`, or the deadline passes (a page may stream). */
  private async waitForReady(waitMs: number): Promise<void> {
    const deadline = Date.now() + waitMs;
    while (Date.now() < deadline) {
      const state = await this.evaluate("document.readyState").catch(() => "loading");
      if (state === "complete") return;
      await new Promise((r) => setTimeout(r, LOAD_POLL_MS));
    }
  }

  /** The page's address, as the browser resolved it. */
  async url(): Promise<string> {
    const { currentIndex, entries } = (await this.cdp.call(
      "Page.getNavigationHistory",
      {},
      this.sessionId,
    )) as { currentIndex: number; entries: { url: string }[] };
    return entries[currentIndex]?.url ?? "";
  }

  async title(): Promise<string> {
    const value = await this.evaluate("document.title");
    return typeof value === "string" ? value : "";
  }

  /**
   * Runs an expression in the page and returns its value. `awaitPromise` makes an async
   * expression usable, which is how a caller waits for something to appear without a loop of
   * its own.
   */
  async evaluate<T = unknown>(expression: string): Promise<T> {
    const answer = (await this.cdp.call(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise: true },
      this.sessionId,
    )) as { result?: { value?: unknown }; exceptionDetails?: { text?: string } };
    if (answer.exceptionDetails !== undefined) {
      throw new CdpError("refused", answer.exceptionDetails.text ?? "the page raised");
    }
    return answer.result?.value as T;
  }

  /** A PNG of the viewport, or of one rectangle of it. `scale` multiplies the output pixels:
   * a small login code captured at 4× is the same code, drawn big enough to scan. */
  async screenshot(clip?: Box, scale = 1): Promise<Buffer> {
    const answer = (await this.cdp.call(
      "Page.captureScreenshot",
      {
        format: "png",
        ...(clip === undefined
          ? {}
          : {
              clip: { ...clip, scale },
              captureBeyondViewport: true,
            }),
      },
      this.sessionId,
    )) as { data: string };
    return Buffer.from(answer.data, "base64");
  }

  /** A real mouse click at the centre of an element, after scrolling it into view. */
  async click(selector: string): Promise<boolean> {
    const box = await this.boxOf(selector);
    if (box === null) return false;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    for (const type of ["mousePressed", "mouseReleased"] as const) {
      await this.cdp.call(
        "Input.dispatchMouseEvent",
        { type, x, y, button: "left", clickCount: 1 },
        this.sessionId,
      );
    }
    return true;
  }

  /** Types into whatever has focus (click the field first). */
  async type(text: string): Promise<void> {
    await this.cdp.call("Input.insertText", { text }, this.sessionId);
  }

  /** The element's box in viewport coordinates, after scrolling it into view; null when absent. */
  async boxOf(selector: string): Promise<Box | null> {
    const script = `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      el.scrollIntoView({ block: "center", inline: "center" });
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    })()`;
    return this.evaluate<Box | null>(script);
  }

  /** Closes just this page. */
  async close(): Promise<void> {
    this.unsubscribe();
    await this.cdp.call("Target.closeTarget", { targetId: this.targetId }).catch(() => undefined);
  }

  // --- frames ------------------------------------------------------------------
  //
  // A login page is often an outer shell with the actual form in an iframe, and the QR code
  // lives inside it. Reading it means reaching that frame's document, and a picture of it
  // means the frame's offset inside the page: a frame's own coordinates start at its own
  // top-left, and every rectangle below is lifted by the boxes of the frames above it.

  /** Every frame in the page, as `{ frameId, parentId?, url }`, outermost first. */
  async frames(): Promise<{ frameId: string; parentId?: string; url: string }[]> {
    const { frameTree } = (await this.cdp.call("Page.getFrameTree", {}, this.sessionId)) as {
      frameTree: FrameTreeNode;
    };
    const flat: { frameId: string; parentId?: string; url: string }[] = [];
    const walk = (node: FrameTreeNode, parentId?: string): void => {
      flat.push({
        frameId: node.frame.id,
        ...(parentId === undefined ? {} : { parentId }),
        url: node.frame.url,
      });
      for (const child of node.childFrames ?? []) walk(child, node.frame.id);
    };
    walk(frameTree);
    return flat;
  }

  /** Runs an expression in one frame's own document and returns its value. */
  async evaluateIn<T = unknown>(frameId: string, expression: string): Promise<T> {
    const contextId = this.contexts.get(frameId);
    if (contextId === undefined) {
      throw new CdpError("refused", `frame ${frameId} has no document context yet`);
    }
    const answer = (await this.cdp.call(
      "Runtime.evaluate",
      { expression, contextId, returnByValue: true, awaitPromise: true },
      this.sessionId,
    )) as { result?: { value?: unknown }; exceptionDetails?: { text?: string } };
    if (answer.exceptionDetails !== undefined) {
      throw new CdpError("refused", answer.exceptionDetails.text ?? "the frame raised");
    }
    return answer.result?.value as T;
  }

  /**
   * Where a frame's own top-left sits in the page: its own `<iframe>` box plus the offset of
   * the frame that holds it, all the way up. Zero for the main frame, which nothing holds.
   */
  async frameOffset(frameId: string): Promise<{ x: number; y: number }> {
    const frames = await this.frames();
    const parentOf = new Map(frames.map((f) => [f.frameId, f.parentId]));
    const chain: string[] = [frameId];
    let current = parentOf.get(frameId);
    while (current !== undefined) {
      chain.push(current);
      current = parentOf.get(current);
    }
    let x = 0;
    let y = 0;
    for (const frame of chain) {
      const box = await this.frameOwnerBox(frame).catch(() => null);
      if (box !== null) {
        x += box.x;
        y += box.y;
      }
    }
    return { x, y };
  }

  /** The box of the `<iframe>` element that holds a frame, in its parent document. */
  private async frameOwnerBox(frameId: string): Promise<Box | null> {
    await this.cdp.call("DOM.getDocument", { depth: 0 }, this.sessionId).catch(() => undefined);
    const { backendNodeId } = (await this.cdp.call(
      "DOM.getFrameOwner",
      { frameId },
      this.sessionId,
    )) as { backendNodeId: number };
    const { object } = (await this.cdp.call(
      "DOM.resolveNode",
      { backendNodeId },
      this.sessionId,
    )) as { object: { objectId?: string } };
    if (object.objectId === undefined) return null;
    const answer = (await this.cdp.call(
      "Runtime.callFunctionOn",
      {
        objectId: object.objectId,
        functionDeclaration: `function () {
          const r = this.getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height };
        }`,
        returnByValue: true,
      },
      this.sessionId,
    )) as { result?: { value?: Box } };
    return answer.result?.value ?? null;
  }
}

/** One node of `Page.getFrameTree`, which is what the CDP returns verbatim. */
interface FrameTreeNode {
  frame: { id: string; url: string };
  childFrames?: FrameTreeNode[];
}
