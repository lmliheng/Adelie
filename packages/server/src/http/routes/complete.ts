/**
 * One plain-text completion for editor clients (the VS Code extension): `POST /api/projects/:projectId/complete`.
 *
 * It asks the Project's default model once, with no Session and no tools — the same
 * `ProjectConfigStore.completeText` path the plugin translation uses — so the extension
 * shares the Project's model credentials on the Adelie server without ever holding a key
 * and without leaving completion turns behind in the Session list.
 *
 * Request: `{ prompt: string, maxTokens?: number }`.
 * Response: `{ ok: true, text }` or `{ ok: false, cause, error }` (200 either way; the
 * provider's refusal is an answer the editor shows, not an HTTP error).
 */
import { Hono } from "hono";
import { Bind, Component, Use } from "@adelie/core/kernel";
import type { AppEnv } from "../../auth/middleware.js";
import type { Access, ProjectConfigStore } from "../../mechanisms/projects.js";
import type { UtilityCompletion } from "../../services/project-config-service.js";
import { badRequest, readJson, requireString, requireValidId } from "../validate.js";

export interface CompleteRouteDeps {
  access: Pick<Access, "requireProjectAccess">;
  projectConfig: Pick<ProjectConfigStore, "completeText">;
}

const MAX_PROMPT_CHARS = 60_000;
const MAX_TOKENS_CAP = 4096;
const COMPLETE_TIMEOUT_MS = 60_000;

export function completeRoutes(deps: CompleteRouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.post("/", async (c) => {
    const projectId = requireValidId(c, "projectId");
    deps.access.requireProjectAccess(c.var.user.userId, projectId);
    const body = await readJson(c);
    const prompt = requireString(body, "prompt", {
      minLen: 1,
      maxLen: MAX_PROMPT_CHARS,
      label: "prompt",
    });
    let maxTokens: number | undefined;
    if (body.maxTokens !== undefined) {
      const n = body.maxTokens;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 16 || n > MAX_TOKENS_CAP) {
        throw badRequest(`maxTokens must be an integer between 16 and ${MAX_TOKENS_CAP}.`);
      }
      maxTokens = n;
    }
    const result: UtilityCompletion = await deps.projectConfig.completeText(projectId, prompt, {
      ...(maxTokens !== undefined ? { maxTokens } : {}),
      timeoutMs: COMPLETE_TIMEOUT_MS,
    });
    return c.json(result);
  });

  return app;
}

@Component({
  contributes: {
    "HttpModule.routes": [
      {
        id: "CompleteRoutes.routes",
        prefix: "/api/projects/:projectId/complete",
        auth: "user",
        order: 147,
      },
    ],
  },
})
export class CompleteRoutes {
  @Use() private readonly access!: Access;
  @Use() private readonly projectConfig!: ProjectConfigStore;
  @Bind("CompleteRoutes.routes") routes!: Hono<AppEnv>;
  setup() {
    this.routes = completeRoutes({ access: this.access, projectConfig: this.projectConfig });
  }
}
