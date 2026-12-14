import type { WorkflowPackage } from "@adelie/server/plugin";

/**
 * The evaluation tab is a page over the Project's Benchmarks, with what the Project has spent
 * on evaluating so far. The page asks this handler (`/benchmarks`, `/cost`) and the handler
 * asks the host, which reads the same values the Project's REST routes serve — so the page
 * reads no Project route itself, and everything it shows came through the workflow's own API.
 */
export default {
  modules: {
    Workflow: {
      create({ use }) {
        const host = use.host;
        return {
          api: {
            main: {
              async handle(req) {
                if (req.path === "/ping") return { body: { ok: true } };
                if (req.method === "GET" && req.path === "/benchmarks") {
                  return { body: await host.listBenchmarks() };
                }
                if (req.method === "GET" && req.path === "/cost") {
                  return { body: await host.projectCost() };
                }
                host.log(`evaluation app: ${req.method} ${req.path}`);
                return { status: 404, body: { error: "not_found" } };
              },
            },
          },
        };
      },
    },
  },
} satisfies WorkflowPackage;
