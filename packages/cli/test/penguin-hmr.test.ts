/**
 * `penguin-hmr` on a root nothing was ever pushed to: it runs the CLI built into this
 * binary. The machines page asks a machine's status through this entry, so an install that
 * was never hot-updated has to answer with its own CLI — throwing "no CLI pushed" instead
 * left every machine installed from a packaged desktop unreadable.
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cli } from "../src/index.js";
import { loadPushedCli } from "../src/penguin-hmr.js";

describe("loadPushedCli", () => {
  it("falls back to the packaged CLI when nothing was pushed", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "penguin-hmr-none-"));
    try {
      expect(await loadPushedCli(root)).toBe(cli);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
