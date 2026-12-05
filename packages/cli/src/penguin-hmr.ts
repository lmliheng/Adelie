/**
 * `penguin-hmr`: the CLI currently pushed to this machine's HMR store, instead of the
 * one built into this binary. A root nothing was ever pushed to runs the built-in one,
 * so this entry answers for every install — pushed or not.
 */
// First import on purpose, as in penguin.ts: the pushed CLI bundle this entry loads
// reaches node:sqlite the same way (see warnings.ts).
import "./warnings.js";
import "dotenv/config";
import { pathToFileURL } from "node:url";
import { resolveRoot } from "@adelie/core";
import { readPushedCli } from "@adelie/server/hmr/manifest";
import { cli } from "./index.js";

export async function loadPushedCli(root: string): Promise<(argv: string[]) => Promise<number>> {
  const pushed = await readPushedCli(root);
  // A root that pushed no CLI is an install that was never hot-updated — the ordinary
  // packaged machine. Its own CLI is what runs there, so that is what answers. Throwing
  // here made such a machine unreadable to the side that manages it: the machines page
  // could install it and then never probe, start or connect it (`server status` came back
  // as "no CLI pushed"), which is every machine installed from a packaged desktop.
  if (pushed.kind === "none") return cli;
  // A record naming a bundle that cannot be produced is a different problem, and running
  // the packaged CLI would hide it rather than fix it.
  if (pushed.kind === "broken")
    throw new Error(`the CLI pushed to ${root} is unusable: ${pushed.reason}`);
  const bundlePath = pushed.file;
  // Cache-busted: a re-push writes a new file, but the same path may be reused.
  const mod = (await import(`${pathToFileURL(bundlePath).href}?v=${Date.now()}`)) as {
    cli?: (argv: string[]) => Promise<number>;
  };
  if (typeof mod.cli !== "function") throw new Error(`${bundlePath} does not export 'cli'`);
  return mod.cli;
}

/** Only when run as the entry point, so tests can import loadPushedCli. */
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadPushedCli(resolveRoot())
    .then((cli) => cli(process.argv.slice(2)))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err: unknown) => {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    });
}
