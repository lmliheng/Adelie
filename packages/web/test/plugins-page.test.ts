/**
 * The Plugins page's pure decisions (features/plugins/plugins-page.tsx). One file, so the page
 * module is imported once.
 *
 * - All machines: every plugin is listed, and a machine-only one says where it runs. This
 *   server: what it is asked for, a shared plugin not removable from its table. Another
 *   machine: the state that machine reports, and what it has not received yet.
 * - A plugin is installed on an Agent once any part of it is there (a skill, or its hook
 *   package), read off the two installed lists; nothing is installed for an Agent with no
 *   snapshot or for a plugin that ships nothing.
 * - The market shelf's state for one Agent is not installed / installed / updatable, the third
 *   only ever off the server's own list of installs it says are behind.
 * - That same state divides the page's two sections: a library plugin the working Agent holds
 *   is listed as installed, one it lacks is offered — never a "not installed" card filed under
 *   "installed plugins" — while the Project's own module rows are not per-Agent and stay put.
 * - The installable list is what the deployment SHIPS, described by the registry's entry: the
 *   shelf carries an entry per plugin package the build carries, skills/hooks packages among
 *   them, and the server refuses the ones it does not ship.
 * - A library plugin's market entry is found by its package: the same bare name, or the scoped
 *   specifier carrying the card's version.
 * - The installed version is the hook package's where there is one, else the first installed
 *   skill's, and undefined where the plugin is not installed.
 * - The per-plugin reminder names the Agents the server lists as behind on it, in list order
 *   (versions are never compared here).
 * - The "update all" plan is empty when no Agent is behind, sends one request per Agent with
 *   every plugin it is behind on, and counts distinct plugins as the notice does.
 * - The filter column counts each category, kind and state once per row off the whole page, in
 *   first-seen order, and a row survives the picks only when every picked group matches (any
 *   value within one group), after which the search box has the last word.
 * - A library group with no title in either language carries no category: the column offers no
 *   unlabelled option for it, while its kinds and state still count.
 */
import { describe, expect, it } from "vitest";
import type { InstalledPluginsResponse, PluginIndexEntry, PluginItem } from "@adelie/server/api";
import {
  availablePluginRows,
  installedPluginRows,
  installedPluginVersion,
  marketEntryFor,
  marketState,
  outdatedAgentIds,
  pluginFacets,
  pluginInstalled,
  pluginUpdatePlan,
  publishedPluginRows,
  rowFacets,
  rowMatches,
  splitPluginRows,
  workflowsToRemove,
  type AgentInstalls,
  type MarketState,
  type PickedFacets,
  type PluginKind,
  type PluginParts,
  type PluginState,
  type PluginView,
} from "../src/features/plugins/plugins-page";

const SELF = "Self000000000000";
const GPU = "Gpu0000000000000";

const row = (
  specifier: string,
  where: { everywhere: boolean; machines: string[]; here: boolean },
  active = where.here,
): InstalledPluginsResponse["plugins"][number] => ({
  specifier,
  active,
  builtin: false,
  modules: [],
  replaces: [],
  ...where,
});

const deployment: InstalledPluginsResponse = {
  plugins: [
    row("@acme/shared", { everywhere: true, machines: [], here: true }),
    row("@acme/gpu-only", { everywhere: false, machines: [GPU], here: false }),
  ],
  shipped: [],
  file: ".project_config.toml",
  machineId: SELF,
  restartPending: false,
};

const nameOf = (id: string) => (id === GPU ? "gpu-box" : "this server");
const modules = (rows: ReturnType<typeof installedPluginRows>) =>
  rows.flatMap((r) => (r.kind === "module" ? [r] : []));

describe("plugin rows per machine", () => {
  it("all machines: every plugin, and a machine-only one says where it runs", () => {
    const view: PluginView = { machineId: null, remote: null, nameOf };
    const rows = modules(installedPluginRows([], "en", deployment, [], view));
    expect(rows.map((r) => [r.specifier, r.state, r.onlyOn])).toEqual([
      ["@acme/shared", "active", undefined],
      ["@acme/gpu-only", "elsewhere", ["gpu-box"]],
    ]);
    // Offered for all machines, since the shared table does not list it.
    expect(availablePluginRows(deployment, [], view)).toEqual([]);
  });

  it("this server: what it is asked for, and a shared plugin cannot be removed from its table", () => {
    const view: PluginView = { machineId: SELF, remote: null, nameOf };
    const rows = modules(installedPluginRows([], "en", deployment, [], view));
    expect(rows.map((r) => r.specifier)).toEqual(["@acme/shared"]);
    expect(rows[0]!.removeBlocked).toBeDefined();
  });

  it("another machine: the state it reports, and what it has not received yet", () => {
    const remote: InstalledPluginsResponse = {
      ...deployment,
      machineId: GPU,
      plugins: [row("@acme/gpu-only", { everywhere: true, machines: [], here: true }, false)],
    };
    remote.plugins[0]!.error = "npm: 404";
    const view: PluginView = { machineId: GPU, remote, nameOf };
    const rows = modules(installedPluginRows([], "en", deployment, [], view));
    expect(rows.map((r) => [r.specifier, r.state, r.removeBlocked === undefined])).toEqual([
      ["@acme/shared", "unsynced", false],
      ["@acme/gpu-only", "failed", true],
    ]);
  });
});

/** One registry entry, as the shelf serves it (the fields the page reads). */
const entry = (name: string, version = "0.2.2"): PluginIndexEntry => ({
  name,
  version,
  description: `${name} as its package describes it`,
  authors: ["Prism Shadow"],
  license: "Apache-2.0",
});

describe("availablePluginRows", () => {
  const shipped: InstalledPluginsResponse = {
    ...deployment,
    shipped: ["@adelie/sandbox-bwrap"],
  };

  it("offers what the deployment ships, with the registry's entry for it", () => {
    const rows = availablePluginRows(shipped, [entry("@adelie/sandbox-bwrap")]);
    expect(rows.map((r) => [r.specifier, r.entry?.name, r.shipped])).toEqual([
      ["@adelie/sandbox-bwrap", "@adelie/sandbox-bwrap", true],
    ]);
  });

  it("leaves out a shelf entry this deployment does not ship, rather than offering one the server refuses", () => {
    // The shelf carries an entry per plugin package the build carries, and a skills package is
    // one of them — but a Project cannot ask for it: it installs to an Agent, and the install
    // endpoint answers `plugin_not_shipped` for anything outside the build's own list.
    const rows = availablePluginRows(shipped, [
      entry("@adelie/csu-mail", "2026.10.05.1"),
      entry("@adelie/sandbox-bwrap"),
    ]);
    expect(rows.map((r) => r.specifier)).toEqual(["@adelie/sandbox-bwrap"]);
  });

  it("offers a shipped package the registry has no entry for, with nothing to describe it", () => {
    const rows = availablePluginRows(shipped, []);
    expect(rows.map((r) => [r.specifier, r.entry, r.shipped])).toEqual([
      ["@adelie/sandbox-bwrap", undefined, true],
    ]);
  });
});

/**
 * The published side of the shelf: entries that are on the market because their package was
 * published to npm, not because this build carries it. The row exists so such a plugin is
 * visible where plugins are browsed, and its verb fetches it into the library.
 */
describe("publishedPluginRows", () => {
  it("offers an entry this build does not carry and the library does not hold", () => {
    const rows = publishedPluginRows(
      [entry("@adelie/not-in-this-build"), entry("@adelie/csu-mail")],
      [],
      ["csu-mail"],
    );
    expect(rows.map((r) => r.specifier)).toEqual(["@adelie/not-in-this-build"]);
  });

  it("leaves a shipped one to the row that installs it, and a library one to its card", () => {
    // The two lists name the same package differently — the shelf by its package specifier, the
    // library by the directory it was read from — so both spellings count as known.
    expect(
      publishedPluginRows([entry("@adelie/sandbox-bwrap")], ["@adelie/sandbox-bwrap"], []),
    ).toEqual([]);
    expect(publishedPluginRows([entry("@adelie/csu-mail")], [], ["csu-mail"])).toEqual([]);
    expect(publishedPluginRows([entry("csu-mail")], [], ["csu-mail"])).toEqual([]);
  });
});

describe("marketEntryFor", () => {
  const card = { name: "csu-mail", version: "2026.10.05.1" };

  it("finds the entry by the package specifier, when it carries the card's version", () => {
    const index = [entry("@adelie/csu-mail", "2026.10.05.1"), entry("@adelie/other")];
    expect(marketEntryFor(card, index)?.name).toBe("@adelie/csu-mail");
  });

  it("takes an entry named by the bare name as it is", () => {
    expect(marketEntryFor(card, [entry("csu-mail", "2026.10.05.1")])?.name).toBe("csu-mail");
  });

  it("is undefined for a name and version no entry carries — a user plugin has no package of the build's", () => {
    expect(marketEntryFor(card, [entry("@adelie/csu-mail", "2026.09.01.1")])).toBeUndefined();
    expect(marketEntryFor(card, [entry("@acme/other")])).toBeUndefined();
    expect(marketEntryFor(card, [])).toBeUndefined();
  });
});

const skill = (name: string) => ({ name, description: "", version: "2026.08.01.1" });

/** A plugin shipping two skills and a stop hook, one with a skill only, and one with a hook only. */
const FULL: PluginParts = {
  name: "orchestration",
  skills: [skill("plan"), skill("run")],
  hooks: ["stop"],
};
const SKILL_ONLY: PluginParts = { name: "web-design", skills: [skill("web-design")], hooks: [] };
const HOOK_ONLY: PluginParts = { name: "goal", skills: [], hooks: ["stop"] };

const installs = (
  skills: Record<string, string>,
  hooks: Record<string, string>,
  workflows: Record<string, { plugin: string | null; version: string }> = {},
): AgentInstalls => ({
  skills: new Map(Object.entries(skills)),
  hooks: new Map(Object.entries(hooks)),
  workflows: new Map(Object.entries(workflows)),
});

describe("pluginInstalled", () => {
  it("counts a plugin as installed once any part of it is there, so a partial copy can be updated", () => {
    const whole = installs(
      { plan: "2026.08.01.1", run: "2026.08.01.1" },
      { orchestration: "2026.08.01.1" },
    );
    expect(pluginInstalled(FULL, whole)).toBe(true);
    // An older version that shipped one skill fewer, or a copy missing its hook package, is
    // what the server lists as behind: an installed plugin an update completes.
    expect(
      pluginInstalled(FULL, installs({ plan: "2026.08.01.1" }, { orchestration: "2026.08.01.1" })),
    ).toBe(true);
    expect(pluginInstalled(FULL, installs({ plan: "2026.08.01.1", run: "2026.08.01.1" }, {}))).toBe(
      true,
    );
    expect(pluginInstalled(FULL, installs({ other: "2026.08.01.1" }, {}))).toBe(false);
  });

  it("reads a skill-only plugin off the skills list and a hook-only one off the hooks list", () => {
    expect(pluginInstalled(SKILL_ONLY, installs({ "web-design": "2026.07.30.1" }, {}))).toBe(true);
    expect(pluginInstalled(SKILL_ONLY, installs({}, { "web-design": "2026.07.30.1" }))).toBe(false);
    expect(pluginInstalled(HOOK_ONLY, installs({}, { goal: "2026.08.29.1" }))).toBe(true);
    expect(pluginInstalled(HOOK_ONLY, installs({ goal: "2026.08.29.1" }, {}))).toBe(false);
  });

  it("is false for an Agent with no snapshot yet, and for a plugin that ships nothing", () => {
    expect(pluginInstalled(SKILL_ONLY, undefined)).toBe(false);
    expect(pluginInstalled({ name: "empty", skills: [], hooks: [] }, installs({}, {}))).toBe(false);
  });

  it("counts a plugin whose payload is a workflow folder once that folder is there", () => {
    const app: PluginParts = {
      name: "agent-tuning",
      skills: [],
      hooks: [],
      workflows: ["evaluation"],
    };
    expect(
      pluginInstalled(
        app,
        installs({}, {}, { evaluation: { plugin: "agent-tuning", version: "2026.12.14.3" } }),
      ),
    ).toBe(true);
    // Presence is what counts, as with a skill of the same name; the marker only says who may
    // remove the folder (uninstall) and which version it is (installedPluginVersion).
    expect(
      pluginInstalled(app, installs({}, {}, { evaluation: { plugin: null, version: "" } })),
    ).toBe(true);
  });
});

describe("marketState", () => {
  it("reads not installed for an Agent holding none of the plugin, so the shelf offers the one click", () => {
    expect(marketState(SKILL_ONLY, undefined, false)).toBe("available");
    expect(marketState(SKILL_ONLY, installs({ other: "2026.07.01.1" }, {}), false)).toBe(
      "available",
    );
  });

  it("is installed when that Agent's copy is current, and updatable when the server lists it behind", () => {
    const there = installs({ "web-design": "2026.08.01.1" }, {});
    expect(marketState(SKILL_ONLY, there, false)).toBe("installed");
    // The flag is the server's own comparison (AgentSummary.pluginUpdates), never re-derived from
    // the two version strings here — so the tag and the library's update badge cannot disagree.
    expect(marketState(SKILL_ONLY, there, true)).toBe("updatable");
  });

  it("never calls a plugin the Agent does not have updatable, whatever the server lists", () => {
    expect(marketState(HOOK_ONLY, installs({}, {}), true)).toBe("available");
  });
});

describe("installedPluginVersion", () => {
  it("reads the hook package's version where there is one, else the first skill's", () => {
    expect(
      installedPluginVersion(
        FULL,
        installs({ plan: "2026.07.01.1", run: "2026.07.01.1" }, { orchestration: "2026.07.02.1" }),
      ),
    ).toBe("2026.07.02.1");
    expect(installedPluginVersion(SKILL_ONLY, installs({ "web-design": "2026.07.30.1" }, {}))).toBe(
      "2026.07.30.1",
    );
  });

  it("is undefined where the plugin is not installed, and reads a partial copy's first installed skill", () => {
    expect(installedPluginVersion(SKILL_ONLY, undefined)).toBeUndefined();
    expect(
      installedPluginVersion(SKILL_ONLY, installs({ other: "2026.07.01.1" }, {})),
    ).toBeUndefined();
    expect(
      installedPluginVersion(
        { name: "pair", skills: [skill("plan"), skill("run")], hooks: [] },
        installs({ run: "2026.07.01.1" }, {}),
      ),
    ).toBe("2026.07.01.1");
  });

  it("falls back to a workflow's marker version, and only while that folder belongs to the plugin", () => {
    const app: PluginParts = {
      name: "agent-tuning",
      skills: [],
      hooks: [],
      workflows: ["evaluation"],
    };
    expect(
      installedPluginVersion(
        app,
        installs({}, {}, { evaluation: { plugin: "agent-tuning", version: "2026.12.14.2" } }),
      ),
    ).toBe("2026.12.14.2");
    expect(
      installedPluginVersion(app, installs({}, {}, { evaluation: { plugin: null, version: "" } })),
    ).toBeUndefined();
  });
});

describe("workflowsToRemove", () => {
  const app: PluginParts = {
    name: "agent-tuning",
    skills: [],
    hooks: [],
    workflows: ["evaluation", "mine"],
  };

  it("takes the folders the plugin's marker claims, and leaves the rest of what it ships", () => {
    expect(
      workflowsToRemove(
        app,
        installs(
          {},
          {},
          {
            evaluation: { plugin: "agent-tuning", version: "2026.12.14.2" },
            mine: { plugin: null, version: "" },
          },
        ),
      ),
    ).toEqual(["evaluation"]);
    expect(
      workflowsToRemove(app, installs({}, {}, { evaluation: { plugin: "other", version: "1" } })),
    ).toEqual([]);
  });

  it("is empty for an Agent with no snapshot and for a plugin that ships no workflow", () => {
    expect(workflowsToRemove(app, undefined)).toEqual([]);
    expect(
      workflowsToRemove(
        SKILL_ONLY,
        installs({}, {}, { evaluation: { plugin: null, version: "" } }),
      ),
    ).toEqual([]);
  });
});

/** Just the two fields the update questions read (they take a Pick, so the fixture can be one too). */
const agent = (agentId: string, ...updates: Array<{ name: string; version: string }>) => ({
  agentId,
  pluginUpdates: updates,
});

describe("outdatedAgentIds", () => {
  it("names the Agents the server lists as behind on that plugin, in list order", () => {
    const agents = [
      agent("stale", { name: "web-design", version: "2026.08.01.1" }),
      agent("current"),
      agent("other", { name: "vllm", version: "2026.08.01.1" }),
      agent(
        "also_stale",
        { name: "web-design", version: "2026.08.01.1" },
        { name: "vllm", version: "2026.08.01.1" },
      ),
    ];
    expect(outdatedAgentIds(agents, "web-design")).toEqual(["stale", "also_stale"]);
    expect(outdatedAgentIds(agents, "vllm")).toEqual(["other", "also_stale"]);
    expect(outdatedAgentIds(agents, "goal")).toEqual([]);
  });
});

describe("pluginUpdatePlan", () => {
  it("is empty when no Agent is behind, so the notice has nothing to offer", () => {
    expect(pluginUpdatePlan([agent("a"), agent("b")])).toEqual({ perAgent: [], plugins: [] });
  });

  it("sends one request per Agent, carrying every plugin that Agent is behind on", () => {
    // The install endpoint takes a list, and an Agent behind on two plugins is one overwrite
    // either way.
    expect(
      pluginUpdatePlan([
        agent(
          "alpha",
          { name: "web-design", version: "2026.08.01.3" },
          { name: "vllm", version: "2026.08.01.2" },
        ),
        agent("beta"),
        agent("gamma", { name: "web-design", version: "2026.08.01.3" }),
      ]),
    ).toEqual({
      perAgent: [
        { agentId: "alpha", names: ["vllm", "web-design"] },
        { agentId: "gamma", names: ["web-design"] },
      ],
      plugins: ["vllm", "web-design"],
    });
  });

  it("counts distinct plugins, matching what the notice above the button says", () => {
    // The gate counts by plugin because the page lists the library once. The plan's `plugins`
    // is what the confirmation lists, so the two must be the same number or the dialog would
    // contradict the block that opened it.
    const plan = pluginUpdatePlan([
      agent("alpha", { name: "shared", version: "2026.08.01.2" }),
      agent("beta", { name: "shared", version: "2026.08.01.2" }),
      agent("gamma", { name: "shared", version: "2026.08.01.2" }),
    ]);
    expect(plan.plugins).toEqual(["shared"]);
    expect(plan.perAgent).toHaveLength(3);
  });
});

/** A library plugin as the library listing carries it (only the fields the row questions read). */
const libraryPlugin = (name: string, skills: string[] = [], hooks: string[] = []): PluginItem => ({
  source: "builtin",
  name,
  description: `${name} as its package describes it`,
  version: "2026.08.01.1",
  skills: skills.map((s) => ({ name: s, description: "", version: "2026.08.01.1" })),
  hooks,
});

/** A library row, the shape `installedPluginRows` builds before the page divides the lists. */
const libraryRow = (plugin: PluginItem) => ({
  kind: "library" as const,
  plugin,
  category: "Developer",
});

describe("splitPluginRows", () => {
  const held = libraryRow(libraryPlugin("web-design", ["web-design"]));
  const missing = libraryRow(libraryPlugin("csu-mail", ["csu-mail"]));
  const projectRow = {
    kind: "module" as const,
    specifier: "@acme/shared",
    entry: undefined,
    state: "active" as const,
    shipped: false,
  };
  const nameOfRow = (row: ReturnType<typeof splitPluginRows>["installed"][number]): string =>
    row.kind === "library" ? row.plugin.name : row.specifier;

  /** A shelf entry that only the published side carries: nowhere on this machine yet. */
  const publishedRow = (name: string) => ({
    kind: "published" as const,
    specifier: name,
    entry: entry(name),
  });

  it("puts a library plugin the working Agent holds under installed, and one it lacks under available", () => {
    const { installed, available } = splitPluginRows(
      [held, missing, projectRow],
      [agent("alpha")],
      new Map([["alpha", installs({ "web-design": "2026.08.01.1" }, {})]]),
      "alpha",
    );
    // The Project's own module rows are not per-Agent and stay in the installed list.
    expect(installed.map(nameOfRow)).toEqual(["web-design", "@acme/shared"]);
    expect(available.map(nameOfRow)).toEqual(["csu-mail"]);
  });

  it("files a published plugin under available whatever Agent the page is working with", () => {
    const shelf = publishedRow("@adelie/not-in-this-build");
    const rows = [held, missing, projectRow, shelf];
    const agents = [agent("alpha")];
    const held_ = new Map([["alpha", installs({ "web-design": "2026.08.01.1" }, {})]]);

    // With an Agent selected: the library plugin it lacks is offered beside it.
    expect(splitPluginRows(rows, agents, held_, "alpha").available.map(nameOfRow)).toEqual([
      "csu-mail",
      "@adelie/not-in-this-build",
    ]);
    // With none: the library either way stays where it is, but a published plugin is nowhere
    // until it is fetched — no Agent's install state can make it installed, so it is offered
    // in both cases.
    const none = splitPluginRows(rows, agents, held_, null);
    expect(none.available.map(nameOfRow)).toEqual(["@adelie/not-in-this-build"]);
    expect(none.installed.map(nameOfRow)).not.toContain("@adelie/not-in-this-build");

    // Its facets say it is offered, and claim nothing about what it carries: nothing on this
    // machine has read the package yet.
    expect(rowFacets(shelf)).toEqual({ categories: [], kinds: [], states: ["available"] });
  });

  it("files a copy the server lists as behind under installed: an update is what that card offers", () => {
    const { installed, available } = splitPluginRows(
      [held],
      [agent("alpha", { name: "web-design", version: "2026.08.01.1" })],
      new Map([["alpha", installs({ "web-design": "2026.07.01.1" }, {})]]),
      "alpha",
    );
    expect(installed.map(nameOfRow)).toEqual(["web-design"]);
    expect(available).toEqual([]);
  });

  it("carries the shelf state it divided by, which is what the filter column counts", () => {
    const { installed, available } = splitPluginRows(
      [held, missing],
      [agent("alpha")],
      new Map([["alpha", installs({ "web-design": "2026.08.01.1" }, {})]]),
      "alpha",
    );
    // The row keeps the value the card's tag draws: a row filed under "available" can never
    // count as installed in the state filter either.
    expect(installed[0]!.kind === "library" && installed[0]!.market).toBe("installed");
    expect(available[0]!.kind === "library" && available[0]!.market).toBe("available");
    expect(rowFacets(available[0]!).states).toEqual(["available"]);
    expect(rowFacets(installed[0]!).states).toEqual(["installed"]);
    // A row the page never classified (no Agent selected) reads as installed, as it always has.
    expect(rowFacets(held).states).toEqual(["installed"]);
  });

  it("moves nothing while no Agent is selected: there is nothing to compare against", () => {
    const { installed, available } = splitPluginRows(
      [held, missing, projectRow],
      [agent("alpha")],
      new Map([["alpha", installs({ "web-design": "2026.08.01.1" }, {})]]),
      null,
    );
    expect(installed.map(nameOfRow)).toEqual(["web-design", "csu-mail", "@acme/shared"]);
    expect(available).toEqual([]);
  });
});

/**
 * The filter column: `pluginFacets` is what each option's count shows, `rowMatches` is what a
 * row survives once values are picked. The browser suite (`plugin-market-filters.spec.mjs`)
 * drives the wiring — a pick narrowing both lists, a count not moving with the pick, Clear
 * resetting the search box — but the two functions themselves only ever ran inside the page
 * until now, and neither has a DOM to answer for them.
 */
const picked = (
  values: { categories?: string[]; kinds?: PluginKind[]; states?: PluginState[] } = {},
): PickedFacets => ({
  categories: new Set(values.categories ?? []),
  kinds: new Set(values.kinds ?? []),
  states: new Set(values.states ?? []),
});

/** A library row with the parts and shelf state the filter column reads. */
const facetLibrary = (
  name: string,
  extra: {
    category?: string;
    market?: MarketState;
    skills?: string[];
    hooks?: string[];
    workflows?: string[];
    description?: string;
    descriptionZh?: string;
    shortDescription?: string;
    shortDescriptionZh?: string;
  } = {},
) => ({
  kind: "library" as const,
  plugin: {
    ...libraryPlugin(name, extra.skills ?? [], extra.hooks ?? []),
    ...(extra.workflows === undefined ? {} : { workflows: extra.workflows }),
    ...(extra.description === undefined ? {} : { description: extra.description }),
    ...(extra.descriptionZh === undefined ? {} : { descriptionZh: extra.descriptionZh }),
    ...(extra.shortDescription === undefined ? {} : { shortDescription: extra.shortDescription }),
    ...(extra.shortDescriptionZh === undefined
      ? {}
      : { shortDescriptionZh: extra.shortDescriptionZh }),
  },
  category: extra.category ?? "Developer",
  ...(extra.market === undefined ? {} : { market: extra.market }),
});

/** A module row this Project asks for, with the registry entry's categories when it has one. */
const facetModule = (
  specifier: string,
  state: "active" | "pending" | "failed" | "none" | "elsewhere" | "unsynced",
  categories?: string[],
) => ({
  kind: "module" as const,
  specifier,
  entry: categories === undefined ? undefined : { ...entry(specifier), categories },
  state,
  shipped: false,
});

/** A shelf row: published to npm, neither carried by this build nor in the library. */
const facetShelf = (
  name: string,
  extra: { categories?: string[]; description?: string; keywords?: string[] } = {},
) => ({
  kind: "published" as const,
  specifier: name,
  entry: {
    ...entry(name),
    ...(extra.categories === undefined ? {} : { categories: extra.categories }),
    ...(extra.description === undefined ? {} : { description: extra.description }),
    ...(extra.keywords === undefined ? {} : { keywords: extra.keywords }),
  },
});

describe("pluginFacets", () => {
  it("counts each value once, off the whole page, in first-seen order", () => {
    const rows = [
      facetLibrary("design", { skills: ["design"], hooks: ["stop"] }),
      facetLibrary("mail", { skills: ["mail"], market: "available" }),
      facetShelf("sandbox-bwrap", { categories: ["Sandbox"] }),
      facetModule("@acme/wm", "active", ["Sandbox"]),
      facetModule("@acme/legacy", "pending"),
      facetModule("@acme/off", "none"),
    ];
    expect(pluginFacets(rows)).toEqual({
      categories: [
        { value: "Developer", count: 2 },
        { value: "Sandbox", count: 2 },
      ],
      kinds: [
        { value: "skills", count: 2 },
        { value: "hooks", count: 1 },
        { value: "modules", count: 3 },
      ],
      // The state filter counts the tag the card draws, not a blanket "installed": a library row
      // the working Agent lacks is available, and a module's own state fans out into exactly the
      // two values its card shows (running / restart on top of installed).
      states: [
        { value: "installed", count: 3 },
        { value: "available", count: 3 },
        { value: "running", count: 1 },
        { value: "restart", count: 1 },
      ],
    });
  });

  it("files a plugin that ships a workflow under that kind, and matches it when picked", () => {
    const app = facetLibrary("demo-app", { skills: ["demo-app"], workflows: ["benchmark"] });
    expect(rowFacets(app).kinds).toEqual(["skills", "workflows"]);
    expect(pluginFacets([app]).kinds).toEqual([
      { value: "skills", count: 1 },
      { value: "workflows", count: 1 },
    ]);
    expect(rowMatches(app, "", picked({ kinds: ["workflows"] }))).toBe(true);
    // A plugin with no workflows is not offered under that kind.
    expect(
      rowMatches(
        facetLibrary("plain", { skills: ["plain"] }),
        "",
        picked({ kinds: ["workflows"] }),
      ),
    ).toBe(false);
  });

  it("counts a category, kind or state nothing carries at zero as no option at all", () => {
    // One running module: no available / restart / failed option, no category, and only the
    // kinds it carries — an option at zero could be picked and empty both lists.
    expect(pluginFacets([facetModule("@acme/wm", "active")])).toEqual({
      categories: [],
      kinds: [{ value: "modules", count: 1 }],
      states: [
        { value: "installed", count: 1 },
        { value: "running", count: 1 },
      ],
    });
    expect(pluginFacets([])).toEqual({ categories: [], kinds: [], states: [] });
  });

  it("offers no category for a library group that has no title in either language", () => {
    // `localizedText` falls back to the English title, and a group whose title is empty on both
    // sides files its plugins under "" — or under blanks. An option with no label cannot be
    // read, and picking it would hide every row filed elsewhere, so such a row carries no
    // category at all; its kind and state still count as usual.
    const untitled = facetLibrary("loose", { skills: ["loose"], category: "" });
    const blank = facetLibrary("blank", { skills: ["blank"], category: "   " });
    expect(rowFacets(untitled).categories).toEqual([]);
    expect(pluginFacets([untitled, blank, facetLibrary("design", { skills: ["design"] })])).toEqual(
      {
        categories: [{ value: "Developer", count: 1 }],
        kinds: [{ value: "skills", count: 3 }],
        states: [{ value: "installed", count: 3 }],
      },
    );
  });

  it("counts a published row under every category its entry names, and under no kind", () => {
    // Nothing on this machine has read the package yet, so it claims no kind; but its entry's
    // capabilities are what the categories filter is for.
    expect(
      pluginFacets([facetShelf("sandbox-bwrap", { categories: ["Sandbox", "Developer"] })]),
    ).toEqual({
      categories: [
        { value: "Sandbox", count: 1 },
        { value: "Developer", count: 1 },
      ],
      kinds: [],
      states: [{ value: "available", count: 1 }],
    });
  });
});

describe("rowMatches", () => {
  const running = facetModule("@acme/wm", "active", ["Sandbox"]);
  const shelf = facetShelf("sandbox-bwrap", { categories: ["Sandbox"] });
  const design = facetLibrary("design", { skills: ["design"], hooks: ["stop"] });

  it("matches within one group on any picked value", () => {
    // A running module's card carries two state tags; picking either one keeps it.
    expect(rowMatches(running, "", picked({ states: ["running"] }))).toBe(true);
    expect(rowMatches(running, "", picked({ states: ["installed"] }))).toBe(true);
    expect(rowMatches(running, "", picked({ states: ["restart"] }))).toBe(false);
    // A published entry can name several categories; picking any one of them is enough.
    const both = facetShelf("kit", { categories: ["Sandbox", "Developer"] });
    expect(rowMatches(both, "", picked({ categories: ["Developer"] }))).toBe(true);
    expect(rowMatches(both, "", picked({ categories: ["Developer", "Unknown"] }))).toBe(true);
  });

  it("requires every picked group to match, so two picks narrow instead of widening", () => {
    expect(rowMatches(shelf, "", picked({ categories: ["Sandbox"], states: ["available"] }))).toBe(
      true,
    );
    // This module is under Sandbox too, but it carries no skill — both picks must hold.
    expect(rowMatches(running, "", picked({ categories: ["Sandbox"], kinds: ["skills"] }))).toBe(
      false,
    );
    expect(rowMatches(design, "", picked({ kinds: ["hooks"], states: ["installed"] }))).toBe(true);
    expect(rowMatches(design, "", picked({ kinds: ["hooks"], states: ["available"] }))).toBe(false);
  });

  it("finds a library row by its name and any of its descriptions, ignoring case and space", () => {
    const row = facetLibrary("mail", {
      skills: ["mail"],
      description: "Read the CSU inbox",
      descriptionZh: "读取中南大学的邮箱",
      shortDescription: "Mailbox tools",
      shortDescriptionZh: "邮箱工具",
    });
    for (const query of [
      "mail",
      "MAIL",
      " csu ",
      "  mail",
      "inbox  ",
      "CSU inbox",
      "邮箱",
      "mailbox",
      "工具",
    ])
      expect(rowMatches(row, query, picked())).toBe(true);
    expect(rowMatches(row, "inbox of the university", picked())).toBe(false);
  });

  it("finds a shelf or module row by its specifier, its description and its keywords", () => {
    const row = facetShelf("sandbox-bwrap", {
      description: "Bubblewrap sandbox",
      keywords: ["linux", "bwrap"],
    });
    for (const query of ["sandbox-bwrap", "Bubblewrap", "LINUX", "bwrap"])
      expect(rowMatches(row, query, picked())).toBe(true);
    expect(rowMatches(row, "windows", picked())).toBe(false);
    // A module row the registry knows nothing about still matches on its specifier.
    expect(rowMatches(facetModule("@acme/wm", "active"), "@acme", picked())).toBe(true);
  });

  it("keeps a row with no category only when no category is picked", () => {
    // The filter column offers no option for it (see `pluginFacets`), so no pick can single it
    // out; its other facets and the search box still find it.
    const untitled = facetLibrary("loose", { skills: ["loose"], category: "" });
    expect(rowMatches(untitled, "", picked({ categories: [""] }))).toBe(false);
    expect(rowMatches(untitled, "", picked({ kinds: ["skills"] }))).toBe(true);
    expect(rowMatches(untitled, "loose", picked())).toBe(true);
  });

  it("keeps every row on an empty or whitespace-only query, once the picks allow it", () => {
    expect(rowMatches(design, "", picked())).toBe(true);
    // Every description present, so the text has no run of spaces a query could latch onto: a
    // whitespace-only query must read as empty, not as text to find.
    const full = facetLibrary("mail", {
      description: "a",
      descriptionZh: "b",
      shortDescription: "c",
      shortDescriptionZh: "d",
    });
    expect(rowMatches(full, "   ", picked())).toBe(true);
    expect(rowMatches(running, "", picked({ states: ["failed"] }))).toBe(false);
  });
});
