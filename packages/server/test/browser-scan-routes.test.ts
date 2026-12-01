/**
 * The scan-login flow without a browser and without a Session table: a stand-in page for the
 * state machine, and a stand-in scan service for the routes.
 *
 * The properties worth pinning are the ones a real page would hide:
 * - the three answers the panel draws come from what the page says, and "the code was scanned"
 *   must be read from VISIBLE text only — 126 and 微信 both keep 扫描成功 in a hidden element or
 *   a script, and reading those makes a fresh login page look already scanned;
 * - a page that had a code and no longer has one is a completed sign-in, not "no code";
 * - the routes refuse a missing or non-web address before they start any browser, and a Session
 *   the caller cannot see answers 404 rather than saying it exists.
 */
import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import type { AppEnv } from "../src/auth/middleware.js";
import type { SessionRow } from "../src/db/repos/sessions.js";
import { handleError } from "../src/http/errors.js";
import { browserScanRoutes } from "../src/http/routes/browser-scan.js";
import type { Access } from "../src/mechanisms/projects.js";
import type { SessionIndex } from "../src/mechanisms/sessions.js";
import { PageLoadError } from "../src/runtime/browser/page.js";
import type { Box, BrowserPage } from "../src/runtime/browser/page.js";
import { ScanService } from "../src/runtime/browser/scan.js";

/** A page whose one square code and visible words the test switches by hand. */
function standInPage() {
  const state = {
    qr: true,
    text: "微信扫一扫，选择公众平台账号登录",
    failGoto: "",
    // What a page whose browser went away does when it is asked for a picture: the frame is
    // gone, so there is no answer at all — a different thing from "this page has no code".
    failShot: "",
  };
  const page = {
    async goto(url: string) {
      // A browser that cannot open the address keeps whatever it had before — exactly what a
      // real one does, and the reason the old page's answer must not be reported for the new one.
      if (state.failGoto !== "") throw new PageLoadError(url, state.failGoto);
    },
    async url() {
      return "https://example.com/";
    },
    async frames() {
      return [{ frameId: "main", url: "https://example.com/" }];
    },
    async frameOffset() {
      return { x: 0, y: 0 };
    },
    async evaluateIn(_frameId: string, expression: string) {
      if (expression.includes("data-adelie-qr-clicked")) return { clicked: false };
      if (expression.includes("createTreeWalker")) return state.text;
      if (!state.qr) return [];
      return [
        {
          box: { x: 10, y: 10, width: 180, height: 180 },
          score: 80,
          why: ["180px", "near-qr-text"],
        },
      ];
    },
    async screenshot(_clip?: Box, _scale = 1) {
      if (state.failShot !== "") throw new Error(state.failShot);
      return Buffer.from("not-a-real-png");
    },
    async close() {},
  };
  return { state, page: page as unknown as BrowserPage };
}

describe("the sign-in state machine", () => {
  it("hands back the code, then reports the scan, then the completed sign-in", async () => {
    const { state, page } = standInPage();
    const scan = new ScanService({
      root: "/tmp/scan-test",
      openPage: async () => ({ page, stop: async () => {} }),
    });

    const started = await scan.start("s1", "https://example.com/");
    expect(started.state).toBe("qr");
    expect(started.image?.startsWith("data:image/png;base64,")).toBe(true);
    expect(started.requestedUrl).toBe("https://example.com/");

    // The phone scanned it: the page now says so, and the code is still drawn.
    state.text = "已扫码\n请在手机上确认登录";
    expect((await scan.poll("s1")).state).toBe("scanned");

    // The phone confirmed: the page moved past its login screen.
    state.qr = false;
    state.text = "收件箱";
    const done = await scan.poll("s1");
    expect(done.state).toBe("signed_in");
    expect(done.image).toBeNull();

    await scan.close("s1");
    expect((await scan.poll("s1")).state).toBe("none");
  });

  it("does not mistake a page's hidden 扫描成功 for a scan", async () => {
    const { page } = standInPage();
    const scan = new ScanService({
      root: "/tmp/scan-test",
      openPage: async () => ({ page, stop: async () => {} }),
    });
    // The stand-in returns the visible words only, which is the point: a hidden copy of the
    // same words is what the real pages carry, and it never reaches this answer.
    expect((await scan.start("s2", "https://example.com/")).state).toBe("qr");
    expect((await scan.poll("s2")).state).toBe("qr");
  });

  it("says the page showed no code instead of pretending it is signed in", async () => {
    const { state, page } = standInPage();
    state.qr = false;
    const scan = new ScanService({
      root: "/tmp/scan-test",
      openPage: async () => ({ page, stop: async () => {} }),
    });
    const status = await scan.start("s3", "https://example.com/");
    expect(status.state).toBe("no_qr");
    expect(status.image).toBeNull();
  });

  it("puts the browser down when a new address cannot be opened, rather than reading the old page", async () => {
    const { state, page } = standInPage();
    let stopped = 0;
    const scan = new ScanService({
      root: "/tmp/scan-test",
      openPage: async () => ({ page, stop: async () => void (stopped += 1) }),
    });

    // A first address that works: the page holds a code, which is what makes "no code now"
    // read as a completed sign-in on the next poll.
    expect((await scan.start("s4", "https://example.com/")).state).toBe("qr");

    // A second address that cannot be opened. The browser still draws the first site's page,
    // so its emptiness would be reported as this address's sign-in unless it is put down.
    state.failGoto = "net::ERR_NAME_NOT_RESOLVED";
    const failed = await scan.start("s4", "https://nowhere.invalid/");
    expect(failed.state).toBe("no_qr");
    expect(failed.image).toBeNull();
    expect(failed.note).toContain("打不开");

    // Nothing answers from the old page afterwards, and the browser it was drawn in is gone.
    expect((await scan.poll("s4")).state).toBe("none");
    expect(stopped).toBe(1);
    expect(failed.url).toBe("https://nowhere.invalid/");
  });

  it("does not read a page that cannot be looked at as a finished sign-in", async () => {
    const { state, page } = standInPage();
    let stopped = 0;
    const scan = new ScanService({
      root: "/tmp/scan-test",
      openPage: async () => ({ page, stop: async () => void (stopped += 1) }),
    });

    // A code is on screen, so the next poll that finds none would read as "the phone confirmed".
    expect((await scan.start("s5", "https://example.com/")).state).toBe("qr");

    // The browser goes away (killed, crashed, CDP dropped): every question about the page now
    // fails. That is not an answer about signing in — reporting it as one says "you are in"
    // while nothing is in.
    state.failShot = "Target closed";
    const answer = await scan.poll("s5");
    expect(answer.state).toBe("no_qr");
    expect(answer.note).toContain("读不到页面");
    expect(answer.note).toContain("Target closed");
    expect(answer.image).toBeNull();

    // That browser is put down, so the next poll says there is no sign-in rather than the same
    // stale answer; the next attempt starts from an empty browser.
    expect(stopped).toBe(1);
    expect((await scan.poll("s5")).state).toBe("none");
  });

  it("answers that the page cannot be read when the code cannot even be looked for", async () => {
    const { state, page } = standInPage();
    let stopped = 0;
    const scan = new ScanService({
      root: "/tmp/scan-test",
      openPage: async () => ({ page, stop: async () => void (stopped += 1) }),
    });

    // The address opens, but the page cannot be looked at from the first moment — the same
    // failure as above, only earlier, and it must not escape as a 500 with a browser kept.
    state.failShot = "Session closed";
    const answer = await scan.start("s6", "https://example.com/");
    expect(answer.state).toBe("no_qr");
    expect(answer.note).toContain("读不到页面");
    expect(answer.requestedUrl).toBe("https://example.com/");
    expect(stopped).toBe(1);
    expect((await scan.poll("s6")).state).toBe("none");
  });
});

/** The routes' view of a Session: one visible Session in one Project. */
function authSetup() {
  const sessionsRepo = {
    findById: (id: string) =>
      id === "s1" ? ({ sessionId: "s1", projectId: "p1" } as SessionRow) : null,
  } as unknown as SessionIndex;
  const access = {
    requireProjectAccess: (_userId: string, projectId: string) => {
      if (projectId !== "p1") throw new Error("no access");
    },
  } as unknown as Access;
  return { sessionsRepo, access };
}

function testApp(scan: ScanService) {
  const { sessionsRepo, access } = authSetup();
  const app = new Hono<AppEnv>();
  // The gate the real assembly puts in front of every authenticated group, and the handler
  // that turns a thrown HttpError into its status and code.
  app.use("*", async (c, next) => {
    c.set("user", { userId: "u1", isAdmin: false } as never);
    await next();
  });
  app.onError((err, c) => handleError(err, c));
  app.route("/api/sessions", browserScanRoutes({ scan, sessionsRepo, access }));
  return app;
}

/** A scan service that answers without a browser; `available` says whether one exists. */
function stubScan(available = true) {
  const calls: string[] = [];
  const scan = {
    available: () => available,
    start: async (sessionId: string, url: string) => {
      calls.push(`start:${sessionId}:${url}`);
      return {
        state: "qr" as const,
        url,
        requestedUrl: url,
        image: "data:image/png;base64,AAAA",
        note: null,
      };
    },
    poll: async () => ({
      state: "none" as const,
      url: "",
      requestedUrl: null,
      image: null,
      note: null,
    }),
    close: async (sessionId: string) => {
      calls.push(`close:${sessionId}`);
    },
  };
  return { scan: scan as unknown as ScanService, calls };
}

const post = (app: Hono<AppEnv>, path: string, body: unknown) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("the scan routes", () => {
  it("loads the address and answers with the code", async () => {
    const { scan, calls } = stubScan();
    const app = testApp(scan);
    const res = await post(app, "/api/sessions/s1/browser/qr", {
      url: "https://mp.weixin.qq.com/",
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { state: string; image: string; available: boolean };
    expect(body.state).toBe("qr");
    expect(body.available).toBe(true);
    expect(body.image).toContain("base64");
    expect(calls).toEqual(["start:s1:https://mp.weixin.qq.com/"]);
  });

  it("refuses a missing or non-web address before starting a browser", async () => {
    const { scan, calls } = stubScan();
    const app = testApp(scan);
    const empty = await post(app, "/api/sessions/s1/browser/qr", { url: " " });
    expect(empty.status).toBe(400);
    expect(((await empty.json()) as { error: { code: string } }).error.code).toBe("url_required");
    const file = await post(app, "/api/sessions/s1/browser/qr", { url: "file:///etc/passwd" });
    expect(file.status).toBe(400);
    expect(((await file.json()) as { error: { code: string } }).error.code).toBe("bad_url");
    expect(calls).toEqual([]);
  });

  it("says so when the machine has no browser instead of failing inside the start", async () => {
    const { scan, calls } = stubScan(false);
    const app = testApp(scan);
    const res = await post(app, "/api/sessions/s1/browser/qr", { url: "https://example.com/" });
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("no_browser");
    expect(calls).toEqual([]);
  });

  it("answers 404 for a Session the caller cannot see, on every verb", async () => {
    const { scan } = stubScan();
    const app = testApp(scan);
    for (const [method, path] of [
      ["POST", "/api/sessions/nope/browser/qr"],
      ["GET", "/api/sessions/nope/browser/qr"],
      ["DELETE", "/api/sessions/nope/browser/qr"],
    ] as const) {
      const res =
        method === "POST"
          ? await post(app, path, { url: "https://example.com/" })
          : await app.request(path, { method });
      expect(res.status).toBe(404);
    }
  });

  it("puts the browser down on DELETE", async () => {
    const { scan, calls } = stubScan();
    const app = testApp(scan);
    const res = await app.request("/api/sessions/s1/browser/qr", { method: "DELETE" });
    expect(res.status).toBe(200);
    expect(calls).toEqual(["close:s1"]);
  });
});
