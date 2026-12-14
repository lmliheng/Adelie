/**
 * A plugin that ships workflows (apps): the loader carries `workflows/<name>/` as payload, and
 * installPlugin writes each one into the Agent's own workflow folder — the folder the server's
 * workflow watcher loads, so an app shipped by a plugin arrives the way one written by hand
 * does. What the runtime writes is not payload: the workflow's `state.json`, dot entries and
 * `node_modules` stay out of the package, and a reinstall keeps the Agent's `state.json`.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readPluginDir, type LibraryPlugin } from "../src/plugins/index.js";
import {
  DEFAULT_AGENT_ID,
  DEFAULT_PROJECT_ID,
  WORKFLOW_PLUGIN_MARKER,
  agentDir,
  installPlugin,
  listInstalledWorkflows,
} from "../src/state/index.js";

let tmpRoot: string;
let pluginDir: string;

beforeEach(async () => {
  tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "penguin-plugin-workflows-"));
  pluginDir = path.join(tmpRoot, "plugin-src");
});

afterEach(async () => {
  await fs.rm(tmpRoot, { recursive: true, force: true });
});

/** Writes one file of the plugin source, creating its directories. */
async function write(rel: string, text: string): Promise<void> {
  const file = path.join(pluginDir, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, text);
}

/** A plugin directory holding a manifest and the files given (path → text, relative to pluginDir). */
async function makePlugin(files: Record<string, string>): Promise<void> {
  await write(
    "plugin.json",
    JSON.stringify({ description: "demo plugin", version: "2026.12.14.1" }),
  );
  for (const [rel, text] of Object.entries(files)) await write(rel, text);
}

const read = (): LibraryPlugin => readPluginDir("demo", pluginDir, "user");

/** The installed workflow's folder in the Agent's own workflow directory. */
const installedDir = (name: string): string =>
  path.join(agentDir(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID), "workflows", name);

describe("readPluginDir workflows", () => {
  it("reads each workflows/<name>/ as payload, skipping state.json, dot entries and node_modules", async () => {
    await makePlugin({
      "workflows/demo/package.json": '{"name":"demo"}',
      "workflows/demo/index.ts": "export default { modules: {} };",
      "workflows/demo/ui/index.html": "<p>hello</p>",
      // The runtime's own files: never carried in from the package.
      "workflows/demo/state.json": '{"draft":true}',
      "workflows/demo/.build/main.js": "compiled",
      "workflows/demo/ui/node_modules/x/index.js": "dep",
      // Another workflow, and a stray file directly under workflows/ — neither is an app.
      "workflows/second/index.ts": "export default {};",
      "workflows/notes.md": "not a workflow",
    });
    const plugin = read();
    expect(plugin.workflows?.map((w) => w.name)).toEqual(["demo", "second"]);
    const demo = plugin.workflows!.find((w) => w.name === "demo")!;
    expect(Object.keys(demo.files).sort()).toEqual(["index.ts", "package.json", "ui/index.html"]);
    expect(demo.files["index.ts"]).toBe("export default { modules: {} };");
  });

  it("leaves workflows out of a plugin that ships none, and skips a folder with no files", async () => {
    await makePlugin({});
    expect(read().workflows).toBeUndefined();

    await fs.mkdir(path.join(pluginDir, "workflows", "empty"), { recursive: true });
    expect(read().workflows).toBeUndefined();
  });
});

describe("installPlugin workflows", () => {
  it("writes each workflow into <agentDir>/workflows/<name>/", async () => {
    await makePlugin({
      "workflows/demo/package.json": '{"name":"demo"}',
      "workflows/demo/ui/index.html": "<p>hello</p>",
    });
    await installPlugin(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID, read());

    const dir = installedDir("demo");
    expect(await fs.readFile(path.join(dir, "package.json"), "utf8")).toBe('{"name":"demo"}');
    expect(await fs.readFile(path.join(dir, "ui/index.html"), "utf8")).toBe("<p>hello</p>");
    // The runtime's file is not written by the install: it appears when the workflow runs.
    await expect(fs.access(path.join(dir, "state.json"))).rejects.toThrow();
  });

  it("keeps the Agent's state.json and drops files an older version had", async () => {
    await makePlugin({
      "workflows/demo/index.ts": "old",
      "workflows/demo/removed.ts": "gone after the update",
    });
    await installPlugin(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID, read());

    const dir = installedDir("demo");
    await fs.writeFile(path.join(dir, "state.json"), '{"draft":"kept"}');

    await fs.rm(pluginDir, { recursive: true, force: true });
    await makePlugin({ "workflows/demo/index.ts": "new" });
    await installPlugin(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID, read());

    expect(await fs.readFile(path.join(dir, "state.json"), "utf8")).toBe('{"draft":"kept"}');
    expect(await fs.readFile(path.join(dir, "index.ts"), "utf8")).toBe("new");
    await expect(fs.access(path.join(dir, "removed.ts"))).rejects.toThrow();
  });

  it("refuses a file path that would leave the workflow's folder", async () => {
    await makePlugin({});
    const plugin: LibraryPlugin = {
      ...read(),
      workflows: [{ name: "demo", files: { "../escape.ts": "x" } }],
    };
    await expect(
      installPlugin(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID, plugin),
    ).rejects.toThrow(/Invalid workflow file path/);
    await expect(fs.access(path.join(tmpRoot, "escape.ts"))).rejects.toThrow();
  });

  it("leaves a marker beside the workflow saying which plugin and version wrote it", async () => {
    await makePlugin({ "workflows/demo/index.ts": "x" });
    await installPlugin(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID, read());
    const marker = JSON.parse(
      await fs.readFile(path.join(installedDir("demo"), WORKFLOW_PLUGIN_MARKER), "utf8"),
    );
    expect(marker).toEqual({ name: "demo", version: "2026.12.14.1" });
  });
});

describe("listInstalledWorkflows", () => {
  it("reads each folder's marker, and calls a hand-written folder plugin-less", async () => {
    await makePlugin({
      "workflows/from-plugin/index.ts": "x",
      "workflows/second/index.ts": "y",
      // Also marks the loader as writing folders in the Agent's order, not the plugin's.
      "workflows/aaa/index.ts": "z",
    });
    await installPlugin(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID, read());

    const workflowsDir = path.join(
      agentDir(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID),
      "workflows",
    );
    await fs.mkdir(path.join(workflowsDir, "by-hand"), { recursive: true });
    await fs.writeFile(path.join(workflowsDir, "by-hand", "index.ts"), "hand");
    // A dot entry beside the workflows is the install's own bookkeeping, not a workflow.
    await fs.mkdir(path.join(workflowsDir, ".history"), { recursive: true });

    expect(await listInstalledWorkflows(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID)).toEqual([
      { id: "aaa", plugin: { name: "demo", version: "2026.12.14.1" } },
      { id: "by-hand", plugin: null },
      { id: "from-plugin", plugin: { name: "demo", version: "2026.12.14.1" } },
      { id: "second", plugin: { name: "demo", version: "2026.12.14.1" } },
    ]);
  });

  it("is empty before anything is installed, and calls an unreadable marker plugin-less", async () => {
    expect(await listInstalledWorkflows(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID)).toEqual([]);

    const dir = installedDir("broken");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, WORKFLOW_PLUGIN_MARKER), "{not json");
    expect(await listInstalledWorkflows(tmpRoot, DEFAULT_PROJECT_ID, DEFAULT_AGENT_ID)).toEqual([
      { id: "broken", plugin: null },
    ]);
  });
});
