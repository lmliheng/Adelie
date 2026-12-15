/**
 * Composer upload staging on the client (src/api/upload-staging.ts): decoding the composer's
 * base64 data URL back into the bytes the staging route takes, naming the upload, and the two
 * "keep it inline" answers — a value that is not a base64 data URL, and a server with no staging
 * route.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import {
  dataUrlDecodedBytes,
  dataUrlToBlob,
  discardStagedUpload,
  stageImageDataUrl,
  stagedImageName,
} from "../src/api/upload-staging";
import { apiError, json, stubFetch } from "./helpers/fetch";
import { rememberSessionMachine } from "../src/lib/session-machines";

const png = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64")}`;

afterEach(() => {
  rememberSessionMachine("s1", null);
});

describe("decoding a composer data URL", () => {
  it("turns a base64 data URL into a Blob carrying the data URL's media type and bytes", async () => {
    const blob = dataUrlToBlob(png);
    expect(blob).not.toBeNull();
    expect(blob!.type).toBe("image/png");
    expect(blob!.size).toBe(4);
    expect([...new Uint8Array(await blob!.arrayBuffer())]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it("answers null for anything that is not a base64 data URL", () => {
    expect(dataUrlToBlob("https://example.test/cat.png")).toBeNull();
    expect(dataUrlToBlob("data:text/plain,hello")).toBeNull();
    expect(dataUrlToBlob("data:image/png;base64,@@@")).toBeNull();
  });

  it("names the upload after its media type and measures the decoded bytes", () => {
    expect(stagedImageName("image/png")).toBe("image.png");
    expect(stagedImageName("image/jpeg;charset=binary")).toBe("image.jpg");
    expect(stagedImageName("image/webp")).toBe("image.webp");
    expect(stagedImageName("image/heic")).toBe("image.bin");
    expect(dataUrlDecodedBytes(png)).toBe(4);
    expect(dataUrlDecodedBytes("https://example.test/cat.png")).toBe(0);
  });
});

describe("staging one image", () => {
  it("posts the bytes as application/octet-stream with kind, name and type in the query", async () => {
    const fetch = stubFetch(() => json({ uploadId: "up-0123456789abcdef01234567", size: 4 }, 201));
    const answer = await stageImageDataUrl(png, { server: null });
    expect(answer).toEqual({ uploadId: "up-0123456789abcdef01234567", size: 4 });
    expect(fetch.requests).toHaveLength(1);
    const request = fetch.requests[0]!;
    expect(request.method).toBe("POST");
    expect(request.path).toBe("/api/me/uploads");
    expect(request.query.get("kind")).toBe("image");
    expect(request.query.get("name")).toBe("image.png");
    expect(request.query.get("type")).toBe("image/png");
    expect(request.body).toBeInstanceOf(Blob);
  });

  it("stages on the machine that owns the Session", async () => {
    rememberSessionMachine("s1", "m1");
    const fetch = stubFetch(() => json({ uploadId: "up-0123456789abcdef01234567", size: 4 }, 201));
    await stageImageDataUrl(png, { server: "m1" });
    expect(fetch.requests[0]!.url).toBe(
      "/server/m1/api/me/uploads?kind=image&name=image.png&type=image%2Fpng",
    );
  });

  it("keeps the image inline on a server without the staging route", async () => {
    stubFetch(() => apiError(404, "not_found"));
    await expect(stageImageDataUrl(png, { server: null })).resolves.toBeNull();
  });

  it("lets a refusal through, so the send says why", async () => {
    stubFetch(() => apiError(413, "image_too_large", "too big"));
    await expect(stageImageDataUrl(png, { server: null })).rejects.toMatchObject({
      status: 413,
      code: "image_too_large",
    });
  });

  it("makes no request for a URL that is not a base64 data URL", async () => {
    const fetch = stubFetch();
    await expect(
      stageImageDataUrl("https://example.test/cat.png", { server: null }),
    ).resolves.toBeNull();
    expect(fetch.requests).toHaveLength(0);
  });

  it("drops a staged upload with DELETE on the same machine, ignoring a failure", async () => {
    const fetch = stubFetch(() => new Response(null, { status: 204 }));
    discardStagedUpload("up-0123456789abcdef01234567", "m1");
    await Promise.resolve();
    expect(fetch.requests[0]!.method).toBe("DELETE");
    expect(fetch.requests[0]!.url).toBe("/server/m1/api/me/uploads/up-0123456789abcdef01234567");
    stubFetch(() => {
      throw new ApiError(500, "internal_error", "down");
    });
    await expect(
      Promise.resolve(discardStagedUpload("up-0123456789abcdef01234567", null)),
    ).resolves.toBeUndefined();
  });
});
