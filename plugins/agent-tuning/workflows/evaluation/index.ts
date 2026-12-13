import type { WorkflowPackage } from "@adelie/server/plugin";

/**
 * The evaluation tab is a page over the Project's Benchmarks: it reads them from the app's own
 * API (`/api/projects/<id>/benchmarks`) with the signed-in user's session, so nothing has to
 * pass through this handler. It stays here because a workflow's manifest provides a handler,
 * and because a page that wants a read it cannot make itself has somewhere to ask.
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
