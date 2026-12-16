/**
 * On-demand translation of plugin library Markdown (SKILL.md and reference docs) for the
 * detail view's file browser. Nothing is pre-translated and nothing under `plugins/` is
 * written: a request splits the file into bounded chunks, asks the Project's default model
 * for Simplified Chinese one chunk at a time (each finished chunk is streamed back to the
 * reader), and keeps the finished translation under the data root. The cache key is the
 * source text's SHA-256, so a plugin update edits only the files whose text changed.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { atomicWriteFile } from "@adelie/core";

/** Longest source file the route accepts for translation (the longest shipped SKILL.md is ~53k). */
export const TRANSLATE_MAX_SOURCE_CHARS = 60_000;
/** Target chunk size in source characters: one answer fits comfortably in a single completion. */
export const TRANSLATE_CHUNK_TARGET = 1800;
/** Largest chunk ever sent: only a single oversized paragraph or line reaches this. */
export const TRANSLATE_CHUNK_MAX = 2400;
/** Output budget of one chunk request. */
export const TRANSLATE_MAX_TOKENS = 2048;
/** One chunk's model call must return within this, before a proxy's idle timeout cuts the stream. */
export const TRANSLATE_TIMEOUT_MS = 45_000;

/** The one-off completion the service asks for, shaped like ProjectConfigStore.completeText's outcome. */
export type TranslateComplete = (
  prompt: string,
) => Promise<
  { ok: true; text: string } | { ok: false; cause: "no_model" | "failed"; error: string }
>;

/** What one translation produced: the full text (translated or cached), or why there is none. */
export type TranslateResult =
  | { ok: true; text: string; cached: boolean }
  | { ok: false; cause: "no_model" | "failed"; error: string };

/** A file readied for translation: its frontmatter, its masked code blocks, and the prose chunks. */
export interface TranslationPlan {
  /** The leading YAML frontmatter, kept verbatim ahead of the translated body. */
  frontmatter: string;
  /** Fenced code blocks taken out before translation, restored by the placeholder number. */
  codeBlocks: string[];
  /** The remaining Markdown in chunk-sized pieces, in order. */
  chunks: string[];
}

/**
 * Splits a Markdown file into chunks the model can translate in one answer each. Fenced code
 * blocks are replaced with `@@ADELIE_CODE_BLOCK_<n>@@` placeholder lines first, so a block that
 * spans paragraphs cannot be split or translated; the leading YAML frontmatter is set aside
 * for the same reason. Chunks break at blank lines and stay under `TRANSLATE_CHUNK_TARGET`
 * unless one paragraph alone is longer, which is split at line boundaries (and hard-split only
 * at a single line longer than `TRANSLATE_CHUNK_MAX`).
 */
export function planTranslation(source: string): TranslationPlan {
  const text = source.replace(/\r\n/g, "\n");
  const fm = /^---\n[\s\S]*?\n---\n?/.exec(text);
  const frontmatter = fm?.[0] ?? "";
  const body = text.slice(frontmatter.length);
  const codeBlocks: string[] = [];
  const masked: string[] = [];
  let fence: { char: string; len: number; lines: string[] } | null = null;
  for (const line of body.split("\n")) {
    if (fence === null) {
      const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (open !== null) {
        fence = { char: open[1]![0]!, len: open[1]!.length, lines: [line] };
      } else {
        masked.push(line);
      }
      continue;
    }
    fence.lines.push(line);
    const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
    if (close !== null && close[1]![0] === fence.char && close[1]!.length >= fence.len) {
      codeBlocks.push(fence.lines.join("\n"));
      masked.push(`@@ADELIE_CODE_BLOCK_${codeBlocks.length - 1}@@`);
      fence = null;
    }
  }
  if (fence !== null) {
    // An unclosed fence runs to the end of the file and stays out of translation.
    codeBlocks.push(fence.lines.join("\n"));
    masked.push(`@@ADELIE_CODE_BLOCK_${codeBlocks.length - 1}@@`);
  }
  return { frontmatter, codeBlocks, chunks: splitChunks(masked.join("\n")) };
}

/** Groups paragraphs into chunks no longer than the target, splitting an oversized paragraph. */
export function splitChunks(text: string): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/^\n+|\n+$/g, ""))
    .filter((p) => p.trim() !== "");
  const chunks: string[] = [];
  let current = "";
  const flush = (): void => {
    if (current.trim() !== "") chunks.push(current);
    current = "";
  };
  for (const paragraph of paragraphs) {
    if (paragraph.length > TRANSLATE_CHUNK_MAX) {
      flush();
      for (const piece of splitLongParagraph(paragraph)) chunks.push(piece);
      continue;
    }
    if (current === "") current = paragraph;
    else if (current.length + 2 + paragraph.length <= TRANSLATE_CHUNK_TARGET) {
      current += `\n\n${paragraph}`;
    } else {
      flush();
      current = paragraph;
    }
  }
  flush();
  return chunks;
}

function splitLongParagraph(paragraph: string): string[] {
  const out: string[] = [];
  let current = "";
  for (const line of paragraph.split("\n")) {
    const pieces = line.length > TRANSLATE_CHUNK_MAX ? hardSplitLine(line) : [line];
    for (const piece of pieces) {
      if (current === "") current = piece;
      else if (current.length + 1 + piece.length <= TRANSLATE_CHUNK_MAX) current += `\n${piece}`;
      else {
        out.push(current);
        current = piece;
      }
    }
  }
  if (current !== "") out.push(current);
  return out;
}

function hardSplitLine(line: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < line.length; i += TRANSLATE_CHUNK_MAX) {
    out.push(line.slice(i, i + TRANSLATE_CHUNK_MAX));
  }
  return out;
}

/** What one chunk asks the model to do: translate the prose, leave Markdown syntax and code alone. */
export function translationPrompt(chunk: string): string {
  return [
    "Translate the following technical documentation into Simplified Chinese (简体中文) for the Adelie plugin marketplace.",
    "",
    "Rules:",
    "- Output only the translated Markdown — no explanation, no notes, and do not wrap the whole answer in a code fence.",
    "- Keep Markdown structure intact: heading levels, lists, tables, links, images, blockquotes, emphasis and HTML tags.",
    "- Keep code spans, commands, file paths, URLs, identifiers and placeholders like @@ADELIE_CODE_BLOCK_0@@ exactly as written; do not translate or move them.",
    "- Keep widely used English technical names where they read more clearly, and leave text that is already Chinese unchanged.",
    "",
    "Text:",
    chunk,
  ].join("\n");
}

/** Strips a code fence the model wrapped the whole answer in, and trims surrounding blank space. */
export function cleanTranslation(raw: string): string {
  let text = raw.trim();
  const wrapped = /^```(?:markdown|md)?\n([\s\S]*?)\n```$/.exec(text);
  if (wrapped !== null) text = wrapped[1]!.trim();
  return text;
}

/**
 * Restores the code blocks behind their placeholders. A model that dropped a placeholder would
 * otherwise lose the code silently, so every block expected in this chunk (`expected`, the
 * placeholders the source chunk actually carried; defaults to all blocks) that the answer did
 * not mention is appended at the end of the chunk rather than dropped.
 */
export function restoreCodeBlocks(
  text: string,
  codeBlocks: readonly string[],
  expected: readonly number[] = codeBlocks.map((_block, index) => index),
): string {
  const seen = new Set<number>();
  const restored = text.replace(/@@\s*ADELIE_CODE_BLOCK_(\d+)\s*@@/gi, (whole, digits: string) => {
    const index = Number(digits);
    const block = codeBlocks[index];
    if (block === undefined) return whole;
    seen.add(index);
    return block;
  });
  const missing = expected.filter((index) => !seen.has(index) && codeBlocks[index] !== undefined);
  if (missing.length === 0) return restored;
  return `${restored}${missing.map((index) => `\n\n${codeBlocks[index]}`).join("")}`;
}

/** The code-block placeholder numbers a chunk carries, in order of appearance. */
function placeholderIndexes(chunk: string): number[] {
  const indexes: number[] = [];
  for (const match of chunk.matchAll(/@@ADELIE_CODE_BLOCK_(\d+)@@/g)) {
    indexes.push(Number(match[1]));
  }
  return indexes;
}

/** Where one translation of a source text is cached (the plugin and locale are directory levels). */
export function translationCacheFile(root: string, plugin: string, source: string): string {
  const hash = crypto.createHash("sha256").update(source, "utf8").digest("hex").slice(0, 32);
  return path.join(root, "plugin-translations", plugin, "zh-CN", `${hash}.json`);
}

/** The cached translation, or null when there is none (or the file is unreadable). */
export async function readCachedTranslation(file: string): Promise<string | null> {
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf8")) as { text?: unknown };
    return typeof parsed.text === "string" && parsed.text.trim() !== "" ? parsed.text : null;
  } catch {
    return null;
  }
}

/** Stores a finished translation; a cache write that fails is ignored (the answer was already delivered). */
export async function writeCachedTranslation(file: string, text: string): Promise<void> {
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await atomicWriteFile(file, `${JSON.stringify({ text })}\n`);
  } catch {
    // The cache is an optimization: never fail a delivered translation over it.
  }
}

export interface TranslatePluginTextOptions {
  source: string;
  cacheFile: string;
  complete: TranslateComplete;
  /** Called once per chunk, in order, with the translated chunk and its 1-based position. */
  onChunk?: (chunk: string, index: number, total: number) => void | Promise<void>;
}

/**
 * Translates a Markdown source into Simplified Chinese, chunk by chunk, streaming each finished
 * chunk through `onChunk` and caching the joined result under `cacheFile`. A cached source is
 * answered in one chunk and costs no model call. A chunk with nothing Latin to translate
 * (placeholders, punctuation, already-Chinese prose) is kept as it is, and an answer that comes
 * back empty falls back to the source chunk rather than erasing it. A failed model call ends the
 * walk with the provider's reason; nothing partial is cached.
 */
export async function translatePluginText(
  options: TranslatePluginTextOptions,
): Promise<TranslateResult> {
  const cached = await readCachedTranslation(options.cacheFile);
  if (cached !== null) {
    await options.onChunk?.(cached, 1, 1);
    return { ok: true, text: cached, cached: true };
  }
  const plan = planTranslation(options.source);
  if (plan.chunks.length === 0) {
    await options.onChunk?.(options.source, 1, 1);
    return { ok: true, text: options.source, cached: false };
  }
  const total = plan.chunks.length;
  const translated: string[] = [];
  const emit = async (index: number, text: string): Promise<void> => {
    const withFrontmatter = index === 1 ? `${plan.frontmatter}${text}` : text;
    translated.push(withFrontmatter);
    await options.onChunk?.(withFrontmatter, index, total);
  };
  for (const [i, chunk] of plan.chunks.entries()) {
    const index = i + 1;
    const expectedBlocks = placeholderIndexes(chunk);
    const prose = chunk.replace(/@@ADELIE_CODE_BLOCK_\d+@@/g, "");
    if (!/[A-Za-z]/.test(prose)) {
      await emit(index, restoreCodeBlocks(chunk, plan.codeBlocks, expectedBlocks));
      continue;
    }
    const answer = await options.complete(translationPrompt(chunk));
    if (!answer.ok) {
      return { ok: false, cause: answer.cause, error: answer.error };
    }
    const cleaned = cleanTranslation(answer.text);
    const translatedChunk = restoreCodeBlocks(
      cleaned === "" ? chunk : cleaned,
      plan.codeBlocks,
      expectedBlocks,
    );
    await emit(index, translatedChunk);
  }
  const full = translated.join("\n\n");
  await writeCachedTranslation(options.cacheFile, full);
  return { ok: true, text: full, cached: false };
}
