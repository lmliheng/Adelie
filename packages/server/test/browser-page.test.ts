/**
 * The page primitives that can be tested without a browser: which frame a rectangle belongs
 * to, and where that frame sits.
 *
 * The CDP connection is a fake that answers by method name, so nothing here opens a socket.
 * The rectangle arithmetic is the part worth pinning: a login code inside an iframe inside
 * another iframe is reported by the browser in ITS OWN coordinates, and a capture cut with
 * those numbers lands somewhere else entirely on the page.
 */
import { describe, expect, it } from "vitest";
import type { CdpConnection } from "../src/runtime/browser/cdp.js";
import { BrowserPage } from "../src/runtime/browser/page.js";

interface Call {
  method: string;
  params: Record<string, unknown>;
  sessionId?: string;
}

/** A CDP connection that answers the handful of methods `open` and the frame helpers use. */
function fakeCdp(answers: {
  tree?: unknown;
  ownerRects?: Record<string, { x: number; y: number; width: number; height: number }>;
}) {
  const calls: Call[] = [];
  const cdp = {
    call: async (method: string, params: Record<string, unknown> = {}, sessionId?: string) => {
      calls.push({ method, params, ...(sessionId === undefined ? {} : { sessionId }) });
      switch (method) {
        case "Target.createTarget":
          return { targetId: "target-1" };
        case "Target.attachToTarget":
          return { sessionId: "session-1" };
        case "Page.getFrameTree":
          return { frameTree: answers.tree };
        case "DOM.getFrameOwner":
          // The main frame has no owner: nothing holds it.
          if (params["frameId"] === "main")
            throw new Error("Frame with the given id does not belong to the target.");
          return { backendNodeId: params["frameId"] === "child" ? 11 : 12 };
        case "DOM.resolveNode":
          return { object: { objectId: `obj-${String(params["backendNodeId"])}` } };
        case "Runtime.callFunctionOn": {
          const rect = answers.ownerRects?.[String(params["objectId"])] ?? null;
          return { result: { value: rect } };
        }
        case "Page.captureScreenshot":
          return { data: Buffer.from("png").toString("base64") };
        default:
          return {};
      }
    },
    onEvent: () => () => {},
    close: () => {},
  };
  return { cdp: cdp as unknown as CdpConnection, calls };
}

const TREE = {
  frame: { id: "main", url: "https://example.com/" },
  childFrames: [
    {
      frame: { id: "child", url: "https://login.example.com/" },
      childFrames: [{ frame: { id: "grandchild", url: "https://qr.example.com/" } }],
    },
  ],
};

describe("BrowserPage frames", () => {
  it("flattens the frame tree, keeping each frame's parent", async () => {
    const { cdp } = fakeCdp({ tree: TREE });
    const page = await BrowserPage.open(cdp, { width: 800, height: 600 });
    await expect(page.frames()).resolves.toEqual([
      { frameId: "main", url: "https://example.com/" },
      { frameId: "child", url: "https://login.example.com/", parentId: "main" },
      { frameId: "grandchild", url: "https://qr.example.com/", parentId: "child" },
    ]);
  });

  it("adds up the boxes of every frame above, and reports zero for the page itself", async () => {
    const { cdp } = fakeCdp({
      tree: TREE,
      ownerRects: {
        // The main frame's <iframe> for `child`, and `child`'s <iframe> for `grandchild`.
        "obj-11": { x: 40, y: 100, width: 300, height: 200 },
        "obj-12": { x: 5, y: 0, width: 360, height: 318 },
      },
    });
    const page = await BrowserPage.open(cdp, { width: 800, height: 600 });
    await expect(page.frameOffset("main")).resolves.toEqual({ x: 0, y: 0 });
    await expect(page.frameOffset("child")).resolves.toEqual({ x: 40, y: 100 });
    await expect(page.frameOffset("grandchild")).resolves.toEqual({ x: 45, y: 100 });
  });

  it("treats a frame whose owner cannot be measured as sitting at the page origin", async () => {
    // A detached or cross-process frame the DOM domain will not hand over is not a reason to
    // lose the code inside it: the box is then the frame's own coordinates, which is right
    // whenever the frame is at the origin and merely approximate otherwise.
    const { cdp } = fakeCdp({ tree: TREE, ownerRects: {} });
    const page = await BrowserPage.open(cdp, { width: 800, height: 600 });
    await expect(page.frameOffset("grandchild")).resolves.toEqual({ x: 0, y: 0 });
  });
});

describe("BrowserPage screenshots", () => {
  it("asks for the rectangle it was given, at the scale it was given", async () => {
    const { cdp, calls } = fakeCdp({ tree: TREE });
    const page = await BrowserPage.open(cdp, { width: 800, height: 600 });
    await page.screenshot({ x: 10, y: 20, width: 90, height: 90 }, 4);
    const call = calls.find((c) => c.method === "Page.captureScreenshot");
    expect(call?.params).toEqual({
      format: "png",
      clip: { x: 10, y: 20, width: 90, height: 90, scale: 4 },
      captureBeyondViewport: true,
    });
  });

  it("captures the whole viewport when no rectangle was asked for", async () => {
    const { cdp, calls } = fakeCdp({ tree: TREE });
    const page = await BrowserPage.open(cdp, { width: 800, height: 600 });
    await page.screenshot();
    const call = calls.find((c) => c.method === "Page.captureScreenshot");
    expect(call?.params).toEqual({ format: "png" });
  });
});
