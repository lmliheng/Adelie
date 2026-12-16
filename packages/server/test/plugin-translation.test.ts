/**
 * Online translation of a plugin library Markdown file: the chunk plan keeps YAML frontmatter
 * and fenced code blocks out of the model's reach, long files break into bounded chunks, the
 * model's answer is reassembled with every code block restored, and a finished translation is
 * cached by the source text's SHA-256 so a second view costs no model call.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  TRANSLATE_CHUNK_MAX,
  TRANSLATE_CHUNK_TARGET,
  cleanTranslation,
  planTranslation,
  readCachedTranslation,
  restoreCodeBlocks,
  splitChunks,
  translatePluginText,
  translationCacheFile,
  translationPrompt,
  writeCachedTranslation,
} from "../src/services/plugin-translation.js";
import type { TranslateComplete } from "../src/services/plugin-translation.js";
import { makeTempRoot } from "./helpers.js";

/** Two prose paragraphs long enough to land in two chunks, with a fenced block between them. */
const FIRST_PARAGRAPH = "Read the **guide** carefully before using this skill. ".repeat(30).trim();
const SECOND_PARAGRAPH = "Then follow the steps below and keep every command unchanged. "
  .repeat(10)
  .trim();

const SOURCE = [
  "---",
  "name: demo",
  "description: A demo skill",
  "---",
  "",
  "# Demo skill",
  "",
  FIRST_PARAGRAPH,
  "",
  "```bash",
  "echo hello",
  "```",
  "",
  SECOND_PARAGRAPH,
  "",
].join("\n");

describe("planTranslation", () => {
  it("keeps the frontmatter and every fenced code block out of the prose chunks", () => {
    const plan = planTranslation(SOURCE);
    expect(plan.frontmatter).toBe("---\nname: demo\ndescription: A demo skill\n---\n");
    expect(plan.codeBlocks).toEqual(["```bash\necho hello\n```"]);
    const prose = plan.chunks.join("\n\n");
    expect(prose).toContain("# Demo skill");
    expect(prose).toContain("@@ADELIE_CODE_BLOCK_0@@");
    expect(prose).not.toContain("echo hello");
    expect(prose).not.toContain("name: demo");
  });

  it("masks tilde fences, an unclosed fence and aligns the closing fence characters", () => {
    const tilde = "~~~js\nconst x = 1;\n~~~\n\ntext after\n";
    expect(planTranslation(tilde).codeBlocks).toEqual(["~~~js\nconst x = 1;\n~~~"]);
    const unclosed = "before\n\n````\nnot closed\nstill code\n";
    const plan = planTranslation(unclosed);
    expect(plan.codeBlocks).toEqual(["````\nnot closed\nstill code\n"]);
    expect(plan.chunks.join("\n\n")).not.toContain("still code");
    // A closing run shorter than the opener does not close the block.
    const mismatch = "````\ncode\n```\nstill\n";
    expect(planTranslation(mismatch).codeBlocks).toHaveLength(1);
    expect(planTranslation(mismatch).codeBlocks[0]).toContain("still");
  });

  it("normalizes CRLF before planning", () => {
    const plan = planTranslation(SOURCE.replace(/\n/g, "\r\n"));
    expect(plan.frontmatter.startsWith("---\n")).toBe(true);
    expect(plan.codeBlocks).toEqual(["```bash\necho hello\n```"]);
  });
});

describe("splitChunks", () => {
  it("groups short paragraphs up to the target and breaks at blank lines", () => {
    const paragraphs = Array.from({ length: 30 }, (_, i) => `Paragraph ${i} ${"x".repeat(80)}.`);
    const text = paragraphs.join("\n\n");
    const chunks = splitChunks(text);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(TRANSLATE_CHUNK_TARGET);
      expect(chunk).not.toMatch(/^\n|\n$/);
    }
    expect(chunks.join("\n\n")).toBe(text);
  });

  it("splits a paragraph longer than the max at line boundaries and keeps every piece bounded", () => {
    const long = Array.from({ length: 120 }, (_, i) => `line ${i} ${"y".repeat(40)}`).join("\n");
    const chunks = splitChunks(`intro\n\n${long}\n\noutro`);
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(TRANSLATE_CHUNK_MAX);
    }
    expect(chunks.join("\n")).toContain("line 0");
    expect(chunks.join("\n")).toContain("line 119");
  });

  it("hard-splits a single line over the max so one huge line cannot reach the model whole", () => {
    const chunks = splitChunks("z".repeat(TRANSLATE_CHUNK_MAX * 2 + 10));
    expect(chunks).toHaveLength(3);
    expect(chunks.every((chunk) => chunk.length <= TRANSLATE_CHUNK_MAX)).toBe(true);
  });
});

describe("model prompt and answer cleanup", () => {
  it("names the target language, keeps Markdown and keeps placeholders untouched", () => {
    const prompt = translationPrompt("# Title\n\n@@ADELIE_CODE_BLOCK_0@@");
    expect(prompt).toContain("Simplified Chinese");
    expect(prompt).toContain("Output only the translated Markdown");
    expect(prompt).toContain("Keep Markdown structure intact");
    expect(prompt).toContain("@@ADELIE_CODE_BLOCK_0@@");
    expect(prompt).toContain("# Title");
  });

  it("unwraps a whole-answer code fence and trims", () => {
    expect(cleanTranslation("```markdown\n# 标题\n```")).toBe("# 标题");
    expect(cleanTranslation("```\n# 标题\n```")).toBe("# 标题");
    expect(cleanTranslation("  # 标题  ")).toBe("# 标题");
    // A fence around part of the answer is content, not a wrapper.
    expect(cleanTranslation("前言\n```js\nx\n```\n后记")).toBe("前言\n```js\nx\n```\n后记");
  });

  it("restores placeholders and appends a block the model dropped instead of losing it", () => {
    const blocks = ["```bash\necho hello\n```", "```json\n{}\n```"];
    expect(
      restoreCodeBlocks(
        "把 @@ADELIE_CODE_BLOCK_0@@ 跑一下，再看 @@ADELIE_CODE_BLOCK_1@@。",
        blocks,
      ),
    ).toBe("把 ```bash\necho hello\n``` 跑一下，再看 ```json\n{}\n```。");
    // Spacing or case around the placeholder must not break the restore.
    expect(restoreCodeBlocks("a @@adelie_code_block_0 @@ b", blocks)).toBe(
      "a ```bash\necho hello\n``` b\n\n```json\n{}\n```",
    );
  });
});

describe("translatePluginText", () => {
  let root: string;

  beforeEach(async () => {
    root = await makeTempRoot();
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  const scripted = (
    answers: Array<
      { ok: true; text: string } | { ok: false; cause: "no_model" | "failed"; error: string }
    >,
  ) => {
    const prompts: string[] = [];
    const complete: TranslateComplete = async (prompt) => {
      prompts.push(prompt);
      return answers.shift() ?? { ok: true, text: "译文" };
    };
    return { prompts, complete };
  };

  it("translates chunk by chunk, streams every chunk, restores code and caches the result", async () => {
    const { prompts, complete } = scripted([
      { ok: true, text: "# 演示技能\n\n使用前请仔细阅读指南。\n\n@@ADELIE_CODE_BLOCK_0@@" },
      { ok: true, text: "然后照下面的步骤做。" },
    ]);
    const cacheFile = translationCacheFile(root, "demo", SOURCE);
    const chunks: Array<{ text: string; index: number; total: number }> = [];
    const result = await translatePluginText({
      source: SOURCE,
      cacheFile,
      complete,
      onChunk: (text, index, total) => {
        chunks.push({ text, index, total });
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cached).toBe(false);
    // One model call per prose chunk, each prompt carrying only that chunk.
    expect(prompts).toHaveLength(chunks.length);
    expect(prompts.every((prompt) => prompt.includes("Simplified Chinese"))).toBe(true);
    expect(chunks.at(-1)?.total).toBe(chunks.length);
    expect(chunks.map((chunk) => chunk.index)).toEqual(chunks.map((_, i) => i + 1));
    expect(prompts).toHaveLength(2);
    // The frontmatter leads the first chunk, and the code block was masked in the prompt and
    // restored in the emitted chunk rather than sent to the model.
    expect(chunks[0]?.text.startsWith("---\nname: demo\n")).toBe(true);
    expect(chunks[0]?.text).toContain("```bash\necho hello\n```");
    expect(prompts[0]).not.toContain("echo hello");
    expect(prompts[0]).toContain("@@ADELIE_CODE_BLOCK_0@@");
    expect(result.text).toContain("```bash\necho hello\n```");
    expect(result.text).not.toContain("@@ADELIE_CODE_BLOCK_0@@");
    expect(result.text).toContain("然后照下面的步骤做。");

    // A second view reads the cache: no model call, one chunk carrying the whole text.
    const again = scripted([]);
    const cachedChunks: string[] = [];
    const second = await translatePluginText({
      source: SOURCE,
      cacheFile,
      complete: again.complete,
      onChunk: (text) => {
        cachedChunks.push(text);
      },
    });
    expect(second).toEqual({ ok: true, text: result.text, cached: true });
    expect(again.prompts).toEqual([]);
    expect(cachedChunks).toEqual([result.text]);
  });

  it("skips a chunk with nothing Latin to translate, keeping its code block and text", async () => {
    const source = "---\nname: x\n---\n\n```bash\nrm -rf /tmp/x\n```\n\n请保持原样。\n";
    const { prompts, complete } = scripted([]);
    const chunks: string[] = [];
    const result = await translatePluginText({
      source,
      cacheFile: translationCacheFile(root, "demo", source),
      complete,
      onChunk: (text) => {
        chunks.push(text);
      },
    });
    expect(prompts).toEqual([]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toContain("---\nname: x\n---\n");
    expect(chunks[0]).toContain("```bash\nrm -rf /tmp/x\n```");
    expect(chunks[0]).toContain("请保持原样。");
    expect(result).toEqual({ ok: true, text: chunks[0], cached: false });
  });

  it("falls back to the source chunk when the model answers with no text", async () => {
    const source = "Hello world.\n";
    const { prompts, complete } = scripted([{ ok: true, text: "   \n" }]);
    const chunks: string[] = [];
    const result = await translatePluginText({
      source,
      cacheFile: translationCacheFile(root, "demo", source),
      complete,
      onChunk: (text) => {
        chunks.push(text);
      },
    });
    expect(prompts).toHaveLength(1);
    expect(chunks).toEqual(["Hello world."]);
    expect(result).toEqual({ ok: true, text: "Hello world.", cached: false });
  });

  it("ends with the model's reason on failure and caches nothing", async () => {
    const source = `${"Hello world. ".repeat(200)}\n\nSecond paragraph here.\n`;
    const { complete } = scripted([
      { ok: true, text: "第一段" },
      { ok: false, cause: "failed", error: "upstream refused the request" },
    ]);
    const cacheFile = translationCacheFile(root, "demo", source);
    const result = await translatePluginText({ source, cacheFile, complete });
    expect(result).toEqual({
      ok: false,
      cause: "failed",
      error: "upstream refused the request",
    });
    expect(await readCachedTranslation(cacheFile)).toBeNull();
  });
});

describe("translation cache", () => {
  let root: string;

  beforeEach(async () => {
    root = await makeTempRoot();
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it("keys the cache file by plugin and the source hash, so an edited file misses", () => {
    const a = translationCacheFile(root, "demo", "hello");
    const b = translationCacheFile(root, "demo", "hello!");
    const other = translationCacheFile(root, "other", "hello");
    expect(a).not.toBe(b);
    expect(a).not.toBe(other);
    expect(a).toBe(path.join(root, "plugin-translations", "demo", "zh-CN", `${path.basename(a)}`));
    expect(a.endsWith(".json")).toBe(true);
  });

  it("writes, reads back, and treats a missing or malformed file as a miss", async () => {
    const file = translationCacheFile(root, "demo", "source");
    expect(await readCachedTranslation(file)).toBeNull();
    await writeCachedTranslation(file, "中文译文");
    expect(await readCachedTranslation(file)).toBe("中文译文");
    await fs.writeFile(file, "not json", "utf8");
    expect(await readCachedTranslation(file)).toBeNull();
    await fs.writeFile(file, JSON.stringify({ text: "   " }), "utf8");
    expect(await readCachedTranslation(file)).toBeNull();
  });
});
