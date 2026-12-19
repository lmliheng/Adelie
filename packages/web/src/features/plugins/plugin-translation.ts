/**
 * The browser side of the plugin detail's on-demand translation: the server answers a POST as
 * an SSE stream (`chunk` events in order, then `done` or `error`), so the body is read with a
 * reader and split on SSE frames rather than through an EventSource. The pure frame parser and
 * event interpretation live here so they can be unit tested without a DOM.
 */
import { ApiError } from "../../api/client";
import { translatePluginFile } from "../../api/endpoints";
import { apiErrorText } from "../../lib/api-error";
import { S } from "../../lib/strings";

/** One translated section of the file, as a `chunk` event carries it. */
export interface PluginTranslationChunk {
  /** The translated section, Markdown and code blocks restored. */
  text: string;
  /** 1-based position of the section in the file. */
  index: number;
  /** How many sections the file was split into (1 for a cached answer). */
  total: number;
}

/** The server's `error` event: a code the UI can localize, and the provider's own words. */
export interface PluginTranslationError {
  code: string;
  message: string;
}

/** One parsed Server-Sent Event: its name (default "message") and joined `data` text. */
export interface PluginSseEvent {
  event: string;
  data: string;
}

/** What one event means for the translation stream. */
export type PluginTranslationOutcome =
  | { kind: "chunk"; chunk: PluginTranslationChunk }
  | { kind: "done" }
  | { kind: "error"; error: PluginTranslationError }
  | { kind: "ignore" };

/**
 * Splits an SSE buffer into complete events and returns the remainder for the next read. Frames
 * end at a blank line; `event:` names the event (default "message") and `data:` lines join with
 * a newline. Comment lines and unknown fields are ignored. Normalizing CRLF here is safe across
 * a split boundary: a trailing `\r` stays in the remainder and pairs with the next `\n`.
 */
export function takePluginSseEvents(buffer: string): {
  events: PluginSseEvent[];
  rest: string;
} {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const frames = normalized.split("\n\n");
  const rest = frames.pop() ?? "";
  const events: PluginSseEvent[] = [];
  for (const frame of frames) {
    let event = "message";
    const data: string[] = [];
    for (const line of frame.split("\n")) {
      if (line === "" || line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      let value = colon === -1 ? "" : line.slice(colon + 1);
      if (value.startsWith(" ")) value = value.slice(1);
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    if (data.length > 0) events.push({ event, data: data.join("\n") });
  }
  return { events, rest };
}

/** Reads the meaning of one event; a malformed or unrelated frame is ignored rather than fatal. */
export function interpretPluginTranslationEvent(evt: PluginSseEvent): PluginTranslationOutcome {
  if (evt.event === "ping") return { kind: "ignore" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(evt.data);
  } catch {
    return { kind: "ignore" };
  }
  const record =
    parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  if (evt.event === "chunk") {
    if (record !== null && typeof record.text === "string") {
      return {
        kind: "chunk",
        chunk: {
          text: record.text,
          index: typeof record.index === "number" ? record.index : 1,
          total: typeof record.total === "number" ? record.total : 1,
        },
      };
    }
    return { kind: "ignore" };
  }
  if (evt.event === "done") return { kind: "done" };
  if (evt.event === "error") {
    return {
      kind: "error",
      error: {
        code: record !== null && typeof record.code === "string" ? record.code : "failed",
        message: record !== null && typeof record.message === "string" ? record.message : "",
      },
    };
  }
  return { kind: "ignore" };
}

/**
 * A failure's display text: known codes localize (no translation model — either spelling — the
 * stream's `no_model`, and network), others say why.
 */
export function pluginTranslationErrorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "no_translation_model" || err.code === "no_default_model") {
      return S.plugins.translateNoModel;
    }
    // The stream's own `no_model` (ProjectConfigService.completeText): the Project's default
    // model is not in its model list. A configuration state, not a failed call, so it reads as
    // an instruction rather than under the translate-failed prefix.
    if (err.code === "no_model") {
      return S.plugins.translateDefaultMissing;
    }
    const text = apiErrorText(err);
    if (err.code === "network_error") return text;
    return S.plugins.translateFailed(text);
  }
  return S.plugins.translateFailed(S.common.unknownError);
}

/**
 * Streams the translation of one Markdown file, calling `onChunk` for each section as it lands.
 * Resolves when the server sends `done`; rejects with an `ApiError` on an `error` event, a
 * refused request, an aborted signal, or a stream that ends without `done`.
 */
export async function translatePluginMarkdown(
  plugin: string,
  projectId: string,
  path: string,
  handlers: {
    onChunk: (chunk: PluginTranslationChunk) => void;
    signal?: AbortSignal;
  },
): Promise<void> {
  const res = await translatePluginFile(plugin, { projectId, path }, handlers.signal);
  const body = res.body;
  if (body === null) {
    throw new ApiError(0, "network_error", S.errors.networkError);
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let ended = false;
  /** Feeds parsed events to the caller; returns what to do next (stop on done/error). */
  const consume = (
    events: readonly PluginSseEvent[],
  ): { stop: "done" } | { stop: "error"; error: PluginTranslationError } | null => {
    for (const event of events) {
      const outcome = interpretPluginTranslationEvent(event);
      if (outcome.kind === "ignore") continue;
      if (outcome.kind === "chunk") handlers.onChunk(outcome.chunk);
      else if (outcome.kind === "done") return { stop: "done" };
      else return { stop: "error", error: outcome.error };
    }
    return null;
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parsed = takePluginSseEvents(buffer);
    buffer = parsed.rest;
    const next = consume(parsed.events);
    if (next !== null) {
      await reader.cancel();
      if (next.stop === "done") {
        ended = true;
        break;
      }
      throw new ApiError(0, next.error.code, next.error.message);
    }
  }
  if (!ended) {
    buffer += decoder.decode();
    if (buffer.trim() !== "") {
      const next = consume(takePluginSseEvents(`${buffer}\n\n`).events);
      if (next !== null) {
        if (next.stop === "error") throw new ApiError(0, next.error.code, next.error.message);
        ended = true;
      }
    }
  }
  if (!ended) {
    throw new ApiError(0, "network_error", S.errors.networkError);
  }
}
