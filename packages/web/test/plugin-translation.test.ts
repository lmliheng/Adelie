/**
 * The plugin detail's online-translation stream, on the browser side: SSE frames split across
 * reads, chunk/done/error events interpreted, and the stream helper ending on `done`, throwing
 * the server's reason on `error` and treating an early close as a network failure.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/client";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";

const translatePluginFile = vi.fn();

vi.mock("../src/api/endpoints", () => ({
  translatePluginFile: (...args: unknown[]) =>
    (translatePluginFile as (...a: unknown[]) => unknown)(...args),
}));

import {
  interpretPluginTranslationEvent,
  pluginTranslationErrorText,
  takePluginSseEvents,
  translatePluginMarkdown,
} from "../src/features/plugins/plugin-translation";

/** A 200 SSE response whose body streams the given pieces and closes. */
function sseResponse(pieces: readonly string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece));
      controller.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("takePluginSseEvents", () => {
  it("parses named events, joins multi-line data and keeps an incomplete frame as the rest", () => {
    const first = takePluginSseEvents(
      'event: chunk\ndata: {"text":"第一段","index":1,"total":2}\n\nevent: chunk\ndata: {"text":"第二',
    );
    expect(first.events).toHaveLength(1);
    expect(first.events[0]?.event).toBe("chunk");
    expect(JSON.parse(first.events[0]!.data)).toEqual({ text: "第一段", index: 1, total: 2 });
    expect(first.rest).toBe('event: chunk\ndata: {"text":"第二');

    const second = takePluginSseEvents(
      `${first.rest}段","index":2,"total":2}\n\nevent: done\ndata: {}\n\n`,
    );
    expect(second.events.map((e) => e.event)).toEqual(["chunk", "done"]);
    expect(JSON.parse(second.events[0]!.data).text).toBe("第二段");
    expect(second.rest).toBe("");
  });

  it("tolerates CRLF, comments, default event names and frames without data", () => {
    const parsed = takePluginSseEvents(
      ": keep-alive\r\nevent: done\r\ndata: {}\r\n\r\nno-data-frame\r\n\r\n",
    );
    expect(parsed.events).toEqual([{ event: "done", data: "{}" }]);
  });
});

describe("interpretPluginTranslationEvent", () => {
  it("reads a chunk, defaults a missing position, and ignores pings and malformed data", () => {
    expect(
      interpretPluginTranslationEvent({
        event: "chunk",
        data: JSON.stringify({ text: "译文", index: 2, total: 3 }),
      }),
    ).toEqual({ kind: "chunk", chunk: { text: "译文", index: 2, total: 3 } });
    expect(
      interpretPluginTranslationEvent({ event: "chunk", data: JSON.stringify({ text: "译文" }) }),
    ).toEqual({ kind: "chunk", chunk: { text: "译文", index: 1, total: 1 } });
    expect(interpretPluginTranslationEvent({ event: "ping", data: "{}" })).toEqual({
      kind: "ignore",
    });
    expect(interpretPluginTranslationEvent({ event: "chunk", data: "not json" })).toEqual({
      kind: "ignore",
    });
    expect(interpretPluginTranslationEvent({ event: "unknown", data: "{}" })).toEqual({
      kind: "ignore",
    });
  });

  it("reads done and error, defaulting an error's missing code and message", () => {
    expect(interpretPluginTranslationEvent({ event: "done", data: "{}" })).toEqual({
      kind: "done",
    });
    expect(
      interpretPluginTranslationEvent({
        event: "error",
        data: JSON.stringify({ code: "failed", message: "provider timeout" }),
      }),
    ).toEqual({ kind: "error", error: { code: "failed", message: "provider timeout" } });
    expect(interpretPluginTranslationEvent({ event: "error", data: "{}" })).toEqual({
      kind: "error",
      error: { code: "failed", message: "" },
    });
  });
});

describe("pluginTranslationErrorText", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  it("shows the localized no-translation-model sentence without the failure prefix", () => {
    expect(
      pluginTranslationErrorText(
        new ApiError(400, "no_translation_model", "No translation model is configured."),
      ),
    ).toBe(S.plugins.translateNoModel);
    // The earlier server spelling still lands on the same sentence.
    expect(
      pluginTranslationErrorText(
        new ApiError(400, "no_default_model", "This Project has no default model yet."),
      ),
    ).toBe(S.plugins.translateNoModel);
  });

  it("wraps any other server reason in the translate-failed sentence", () => {
    const text = pluginTranslationErrorText(new ApiError(0, "failed", "upstream refused"));
    expect(text).toBe(S.plugins.translateFailed("upstream refused"));
    expect(pluginTranslationErrorText(new Error("boom"))).toBe(
      S.plugins.translateFailed(S.common.unknownError),
    );
  });

  it("says in the app's own words that the project's default model is missing from its list", () => {
    // The SSE stream answers `no_model` (ProjectConfigService.completeText) when the Project's
    // default model points at an entry its model list no longer has, with the model id in the
    // English wire text. Both locales show the instruction, not the wire sentence.
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const err = new ApiError(
        0,
        "no_model",
        "The default model deepseek/removed is not in this Project's model list.",
      );
      const text = pluginTranslationErrorText(err);
      expect(text).toBe(dict.plugins.translateDefaultMissing);
      expect(text).not.toContain("is not in this Project's model list");
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
      else expect(text).toMatch(/default model/i);
    }
  });

  it("says in the app's own words that the file is no longer part of the plugin", () => {
    // The server answers 404 `unknown_file` with an English sentence naming the path; the pane
    // shows the code's own sentence (wrapped in the failure prefix), not the wire text.
    const text = pluginTranslationErrorText(
      new ApiError(404, "unknown_file", "File is not part of the plugin: skills/demo/guide.md"),
    );
    expect(text).toBe(S.plugins.translateFailed(S.errors.byCode.unknown_file));
    expect(text).not.toContain("is not part of the plugin");
  });
});

describe("translatePluginMarkdown", () => {
  beforeEach(() => {
    translatePluginFile.mockReset();
  });

  it("delivers chunks in order and resolves on done", async () => {
    translatePluginFile.mockResolvedValue(
      sseResponse([
        'event: chunk\ndata: {"text":"第一段","index":1,"total":2}\n\n',
        'event: chunk\ndata: {"text":"第二段","index":2,"total":2}\n\nevent: done\ndata: {}\n\n',
      ]),
    );
    const chunks: string[] = [];
    const controller = new AbortController();
    await translatePluginMarkdown("demo", "p1", "skills/demo/SKILL.md", {
      signal: controller.signal,
      onChunk: (chunk) => chunks.push(chunk.text),
    });
    expect(chunks).toEqual(["第一段", "第二段"]);
    expect(translatePluginFile).toHaveBeenCalledWith(
      "demo",
      { projectId: "p1", path: "skills/demo/SKILL.md" },
      controller.signal,
    );
  });

  it("rejects with the server's error code and message on an error event", async () => {
    translatePluginFile.mockResolvedValue(
      sseResponse(['event: error\ndata: {"code":"no_default_model","message":"no model"}\n\n']),
    );
    await expect(
      translatePluginMarkdown("demo", "p1", "skills/demo/SKILL.md", { onChunk: () => {} }),
    ).rejects.toMatchObject({ code: "no_default_model", message: "no model" });
  });

  it("rejects as a network failure when the stream closes without done", async () => {
    translatePluginFile.mockResolvedValue(
      sseResponse(['event: chunk\ndata: {"text":"半段","index":1,"total":2}\n\n']),
    );
    await expect(
      translatePluginMarkdown("demo", "p1", "skills/demo/SKILL.md", { onChunk: () => {} }),
    ).rejects.toMatchObject({ code: "network_error" });
  });
});
