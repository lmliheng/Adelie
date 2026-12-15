/**
 * The corner card that follows a message out (src/features/chat/message-upload-progress.ts),
 * against the real endpoints, the real progress store, the suite's fetch fake and its XHR fake.
 *
 * - The body size the threshold reads is measured from the parts themselves, for both a task and a
 *   steering message.
 * - A body below the threshold is left exactly as it was: the ordinary `fetch` transport, no card.
 * - A body above it goes out over XHR, and the card appears once the operation has run long enough
 *   to be worth reporting; it starts indeterminate (no reading yet) and then tracks the readings —
 *   bytes sent out of the whole body.
 * - The card closes when the send answers, whether it succeeded or not: a message that landed is its
 *   own confirmation, and a failed one is explained by the composer's refusal line.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROGRESS_REVEAL_MS, progressStore } from "@adelie/ui";
import { apiError, json, stubFetch } from "./helpers/fetch";
import { FakeXhr, stubXhr } from "./helpers/xhr";
import {
  filePartsOf,
  inputBytes,
  postSteerWithUploadProgress,
  postTaskWithUploadProgress,
  resolveComposerFiles,
  stageBytesOf,
  stageSteerImages,
  stageTaskInputImages,
  steerBytes,
  steerFileAttachmentsOf,
  UPLOAD_PROGRESS_MIN_BYTES,
} from "../src/features/chat/message-upload-progress";
import type { ResolvedComposerFile } from "../src/features/chat/message-upload-progress";
import { ApiError } from "../src/api/client";
import { rememberSessionMachine } from "../src/lib/session-machines";
import { S } from "../src/lib/strings";
import type { TaskInputPart } from "@adelie/server/api";

const card = () => progressStore.getState().items[0];
/** A data URL as long as `bytes` of base64 payload — nothing decodes it here, only its length matters. */
const dataUrl = (bytes: number) =>
  `data:application/octet-stream;base64,${"A".repeat(Math.ceil((bytes / 3) * 4))}`;
const SIZE = "\\d+(\\.\\d+)?(B|KB|MB|GB) \\/ \\d+(\\.\\d+)?(B|KB|MB|GB)";

beforeEach(() => {
  vi.useFakeTimers();
  progressStore.setState({ items: [] });
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  progressStore.setState({ items: [] });
});

describe("measuring a message's body", () => {
  it("adds up the parts' own strings", () => {
    expect(
      inputBytes([
        { type: "text", text: "12345" },
        { type: "image_url", imageUrl: "1234567" },
        { type: "video_url", videoUrl: "123456789" },
        { type: "file", fileName: "a.bin", dataUrl: "123" },
      ]),
    ).toBe(5 + 7 + 9 + 3);
  });

  it("reads a steering message's four lists", () => {
    expect(
      steerBytes({
        text: "12",
        images: ["1234"],
        videos: ["123456"],
        files: [{ fileName: "a.bin", dataUrl: "12345678" }],
      }),
    ).toBe(2 + 4 + 6 + 8);
  });

  it("counts a direct-uploaded part as nothing, because its bytes never rode the request", () => {
    // The file was already in the scratchpad when these bodies were built (see resolveComposerFiles);
    // a `path` part names it and carries no base64 at all, so it must not be measured as a body.
    expect(
      inputBytes([{ type: "file", fileName: "big.bin", path: "/x/scratchpad/s1/big.bin" }]),
    ).toBe(0);
    expect(
      steerBytes({
        text: "hi",
        files: [{ fileName: "big.bin", path: "/x/scratchpad/s1/big.bin" }],
      }),
    ).toBe(2);
  });
});

describe("resolving a draft's files", () => {
  it("uploads each large file on its own and passes the rest through untouched", async () => {
    stubFetch();
    stubXhr();
    const file = new File([new Uint8Array(16)], "big.bin", { type: "application/octet-stream" });
    const running = resolveComposerFiles("s1", [
      { kind: "inline", name: "small.txt", size: 3, dataUrl: "data:text/plain;base64,AAAA" },
      { kind: "direct", name: "big.bin", size: 16, file },
    ]);
    const xhr = FakeXhr.last();
    expect(xhr.method).toBe("POST");
    expect(xhr.url).toBe("/api/sessions/s1/attachments?name=big.bin");
    // The File itself is the body — never read into a string on the way out.
    expect(xhr.body).toBe(file);
    xhr.respond(
      201,
      JSON.stringify({ fileName: "big.bin", path: "/x/scratchpad/s1/big.bin", bytes: 16 }),
    );
    await expect(running).resolves.toEqual([
      { kind: "inline", name: "small.txt", size: 3, dataUrl: "data:text/plain;base64,AAAA" },
      { kind: "uploaded", name: "big.bin", size: 16, path: "/x/scratchpad/s1/big.bin" },
    ]);
  });

  it("does nothing at all when no file has to be uploaded", async () => {
    stubXhr();
    const already: ResolvedComposerFile[] = [
      { kind: "uploaded", name: "x", size: 1, path: "/p/x" },
    ];
    await expect(resolveComposerFiles("s1", already)).resolves.toEqual(already);
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it("closes the card and lets a refusal through when an upload fails", async () => {
    stubFetch();
    stubXhr();
    const file = new File([new Uint8Array(16)], "big.bin");
    const running = resolveComposerFiles("s1", [
      { kind: "direct", name: "big.bin", size: 16, file },
    ]);
    FakeXhr.last().respond(
      413,
      JSON.stringify({ error: { code: "file_too_large", message: "too big" } }),
    );
    await expect(running).rejects.toMatchObject({ status: 413, code: "file_too_large" });
  });
});

describe("the parts a resolved draft contributes", () => {
  it("names an inline file by its data URL and a direct-uploaded one by its path", () => {
    const resolved: ResolvedComposerFile[] = [
      { kind: "inline", name: "small.txt", size: 3, dataUrl: "data:text/plain;base64,AAAA" },
      { kind: "uploaded", name: "big.bin", size: 9, path: "/x/scratchpad/s1/big.bin" },
    ];
    expect(filePartsOf(resolved)).toEqual([
      { type: "file", fileName: "small.txt", dataUrl: "data:text/plain;base64,AAAA" },
      { type: "file", fileName: "big.bin", path: "/x/scratchpad/s1/big.bin" },
    ]);
    // The steer body's `files` list is the same two shapes under its own key names.
    expect(steerFileAttachmentsOf(resolved)).toEqual([
      { fileName: "small.txt", dataUrl: "data:text/plain;base64,AAAA" },
      { fileName: "big.bin", path: "/x/scratchpad/s1/big.bin" },
    ]);
  });
});

describe("the card", () => {
  it("is not raised for a body that is over before it could be read", async () => {
    const fetch = stubFetch(() => json({ sessionId: "s1" }));
    stubXhr();
    const ok = await postTaskWithUploadProgress("s1", {
      input: [{ type: "text", text: "hello" }],
    });
    expect(ok.sessionId).toBe("s1");
    // The ordinary transport, untouched: no request object, no card.
    expect(fetch.requests).toHaveLength(1);
    expect(FakeXhr.instances).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(PROGRESS_REVEAL_MS + 100);
    expect(progressStore.getState().items).toHaveLength(0);
  });

  it("follows a big body out on the XHR transport and closes when it answers", async () => {
    stubFetch(() => json({ sessionId: "s1" }));
    stubXhr();
    const body = {
      input: [{ type: "file" as const, fileName: "big.bin", dataUrl: dataUrl(3 * 1024 * 1024) }],
    };
    expect(inputBytes(body.input)).toBeGreaterThan(UPLOAD_PROGRESS_MIN_BYTES);

    const sent = postTaskWithUploadProgress("s1", body);
    const xhr = FakeXhr.last();
    expect(xhr.url).toBe("/api/sessions/s1/tasks");

    // Raised, but not shown yet: the card appears only once the operation has run 600ms.
    expect(card()?.shown).toBe(false);
    await vi.advanceTimersByTimeAsync(PROGRESS_REVEAL_MS);
    expect(card()?.title).toBe(S.chat.uploadingMessage);
    // Nothing reading yet: an indeterminate bar, not a 0% one.
    expect(card()?.value).toBeUndefined();

    xhr.progress(1024 * 1024, 4 * 1024 * 1024);
    expect(card()?.value).toBe(1024 * 1024);
    expect(card()?.max).toBe(4 * 1024 * 1024);
    expect(card()?.detail).toMatch(new RegExp(`^${SIZE}$`));

    xhr.respond(200, JSON.stringify({ sessionId: "s1" }));
    await expect(sent).resolves.toEqual({ sessionId: "s1" });
    expect(card()?.leaving).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(progressStore.getState().items).toHaveLength(0);
  });

  it("closes on a refusal and lets the refusal through", async () => {
    stubFetch(() => apiError(413, "file_too_large"));
    stubXhr();
    const sent = postTaskWithUploadProgress("s1", {
      input: [{ type: "file", fileName: "big.bin", dataUrl: dataUrl(3 * 1024 * 1024) }],
    });
    const xhr = FakeXhr.last();
    await vi.advanceTimersByTimeAsync(PROGRESS_REVEAL_MS);
    expect(card()?.shown).toBe(true);

    xhr.respond(413, JSON.stringify({ error: { code: "file_too_large", message: "too big" } }));
    await expect(sent).rejects.toBeInstanceOf(ApiError);
    await expect(sent).rejects.toMatchObject({ status: 413, code: "file_too_large" });
    expect(card()?.leaving).toBe(true);
  });

  it("carries a steering message's body the same way", async () => {
    const fetch = stubFetch(() => new Response(null, { status: 204 }));
    stubXhr();
    const steer = postSteerWithUploadProgress("s1", {
      text: "look at this",
      files: [{ fileName: "big.bin", dataUrl: dataUrl(3 * 1024 * 1024) }],
    });
    const xhr = FakeXhr.last();
    expect(xhr.url).toBe("/api/sessions/s1/steer");
    await vi.advanceTimersByTimeAsync(PROGRESS_REVEAL_MS);
    expect(card()?.title).toBe(S.chat.uploadingMessage);
    xhr.progress(2048, 4096);
    expect(card()?.value).toBe(2048);

    xhr.respond(204, "");
    await expect(steer).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(1000);
    expect(progressStore.getState().items).toHaveLength(0);
    expect(fetch.requests).toHaveLength(0); // never fell back to fetch
  });
});

describe("staging the images of a message", () => {
  const image = (byte: number) => `data:image/png;base64,${Buffer.from([byte]).toString("base64")}`;
  const uploadId = (n: number) => `up-${n.toString(16).padStart(24, "0")}`;

  afterEach(() => {
    rememberSessionMachine("s1", null);
  });

  it("uploads each base64 image on its own and posts the task naming their uploadIds", async () => {
    let n = 0;
    const fetch = stubFetch((request) => {
      if (request.path === "/api/me/uploads")
        return json({ uploadId: uploadId(++n), size: 1 }, 201);
      return json({ sessionId: "s1" });
    });
    const ok = await postTaskWithUploadProgress("s1", {
      input: [
        { type: "text", text: "look" },
        { type: "image_url", imageUrl: image(1) },
        { type: "image_url", imageUrl: "https://example.test/cat.png" },
        { type: "image_url", imageUrl: image(2) },
      ],
    });
    expect(ok.sessionId).toBe("s1");
    expect(fetch.requests.map((r) => r.path)).toEqual([
      "/api/me/uploads",
      "/api/me/uploads",
      "/api/sessions/s1/tasks",
    ]);
    const task = fetch.requests[2]!.body as { input: unknown[] };
    // Base64 is replaced by references; an http(s) image and the text stay as they were.
    expect(task.input).toEqual([
      { type: "text", text: "look" },
      { type: "image_url", uploadId: uploadId(1) },
      { type: "image_url", imageUrl: "https://example.test/cat.png" },
      { type: "image_url", uploadId: uploadId(2) },
    ]);
  });

  it("sends inline images when the server has no staging route", async () => {
    const fetch = stubFetch((request) =>
      request.path === "/api/me/uploads" ? apiError(404, "not_found") : json({ sessionId: "s1" }),
    );
    await postTaskWithUploadProgress("s1", {
      input: [{ type: "image_url", imageUrl: image(3) }],
    });
    const task = fetch.requests.at(-1)!.body as { input: unknown[] };
    expect(task.input).toEqual([{ type: "image_url", imageUrl: image(3) }]);
  });

  it("stages a steering message's images the same way", async () => {
    const fetch = stubFetch((request) =>
      request.path === "/api/me/uploads"
        ? json({ uploadId: uploadId(7), size: 1 }, 201)
        : new Response(null, { status: 204 }),
    );
    await postSteerWithUploadProgress("s1", {
      text: "also this",
      images: [image(4), "https://example.test/dog.png"],
    });
    const steer = fetch.requests.at(-1)!.body as { images: unknown[] };
    expect(steer.images).toEqual([{ uploadId: uploadId(7) }, "https://example.test/dog.png"]);
  });

  it("stages on the machine that owns the Session", async () => {
    rememberSessionMachine("s1", "m1");
    const fetch = stubFetch((request) =>
      request.path === "/api/me/uploads"
        ? json({ uploadId: uploadId(5), size: 1 }, 201)
        : json({ sessionId: "s1" }),
    );
    await postTaskWithUploadProgress("s1", {
      input: [{ type: "image_url", imageUrl: image(5) }],
    });
    expect(fetch.requests[0]!.url).toBe(
      "/server/m1/api/me/uploads?kind=image&name=image.png&type=image%2Fpng",
    );
    expect(fetch.requests[1]!.url).toBe("/server/m1/api/sessions/s1/tasks");
  });

  it("lets a staging refusal through without posting the message", async () => {
    const fetch = stubFetch(() => apiError(413, "image_too_large", "too big"));
    await expect(
      postTaskWithUploadProgress("s1", {
        input: [{ type: "image_url", imageUrl: image(6) }],
      }),
    ).rejects.toMatchObject({ status: 413, code: "image_too_large" });
    expect(fetch.requests).toHaveLength(1);
  });

  it("measures only base64 image data URLs, and leaves a staged message's array untouched when none need it", async () => {
    expect(stageBytesOf([image(1), "https://example.test/cat.png"])).toBe(1);
    const input: TaskInputPart[] = [{ type: "text", text: "plain" }];
    await expect(stageTaskInputImages(input, null)).resolves.toBe(input);
    const images = ["https://example.test/cat.png", { uploadId: uploadId(9) }];
    await expect(stageSteerImages(images, null)).resolves.toBe(images);
  });
});
