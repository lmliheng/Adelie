/**
 * Translation settings routes — the server-global model behind on-demand Chinese translation of
 * plugin documentation.
 *
 * GET|PUT /api/translation/config is an admin's: it holds the provider key translations ask with,
 * and every browser that opens a page would otherwise be able to read it. The read is masked the
 * way the speech keys beside it are — `hasKey`, never the key — and a PUT that omits `apiKey` (or
 * sends an empty one) keeps whatever is stored. An empty stored key means the translation uses
 * the Project's default model instead.
 *
 * POST /api/translation/test is an admin's too: the settings page's connectivity check. It
 * resolves the fields the same way a PUT does — an omitted one falls back to what is stored — so
 * the page can check a form it has not saved yet, and what it answers is what a save with those
 * fields would produce. Nothing is written either way.
 */
import { Hono } from "hono";
import type {
  TranslationConfig,
  TranslationConfigResponse,
  TranslationTestResponse,
} from "../../api/types.js";
import { HttpError } from "../errors.js";
import { readJson } from "../validate.js";
import { Bind, Component, Use } from "@adelie/core/kernel";
import type { AppEnv } from "../../auth/middleware.js";
import type { Settings } from "../../mechanisms/settings.js";
import {
  DEFAULT_TRANSLATION_BASE_URL,
  DEFAULT_TRANSLATION_MODEL,
  probeTranslation,
  translationEndpoint,
} from "../../services/translation.js";

/** What this route group reaches — bound by its module. */
export interface TranslationRouteDeps {
  settings: Settings;
}

export function translationRoutes(deps: TranslationRouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  /** The masked view: the key is write-only, so only its presence is reported. */
  const config = (): TranslationConfig => {
    const stored = deps.settings.getTranslationSettings();
    return { baseUrl: stored.baseUrl, model: stored.model, hasKey: stored.apiKey !== "" };
  };

  const requireAdmin = async (c: { var: AppEnv["Variables"] }, next: () => Promise<void>) => {
    if (!c.var.user.isAdmin) {
      throw new HttpError(403, "admin_required", "Only an admin can perform this operation.");
    }
    await next();
  };

  app.get("/config", requireAdmin, (c) =>
    c.json({ config: config() } satisfies TranslationConfigResponse),
  );

  /**
   * The site, the model and the key a request names. An omitted field falls back to what is
   * stored, `null` means the built-in default, and an omitted or empty key keeps the stored one
   * (the read never hands it back, so a page that only edits the model must not have to blank
   * its own credential to save).
   */
  const resolve = (body: Record<string, unknown>) => {
    const stored = deps.settings.getTranslationSettings();
    const baseUrl =
      body.baseUrl === undefined
        ? stored.baseUrl
        : body.baseUrl === null
          ? DEFAULT_TRANSLATION_BASE_URL
          : parseBaseUrl(body.baseUrl);
    const model =
      body.model === undefined
        ? stored.model
        : body.model === null
          ? DEFAULT_TRANSLATION_MODEL
          : parseModel(body.model);
    const apiKey =
      body.apiKey === undefined
        ? stored.apiKey
        : typeof body.apiKey === "string" && body.apiKey.trim() === ""
          ? stored.apiKey
          : parseApiKey(body.apiKey);
    return { baseUrl, model, apiKey };
  };

  app.put("/config", requireAdmin, async (c) => {
    // Every field is validated before any is written, so a PUT naming one bad value leaves the
    // rest as they were.
    deps.settings.setTranslationSettings(resolve(await readJson(c)));
    return c.json({ config: config() } satisfies TranslationConfigResponse);
  });

  /**
   * The settings page's connectivity check: one minimal chat completion against the resolved
   * site. It answers 200 with `ok: false` when the service refused — the check itself ran, and
   * the operator wants the provider's sentence, not an HTTP status. Only the fields being
   * unresolvable (400) or no key anywhere (400) are errors here.
   */
  app.post("/test", requireAdmin, async (c) => {
    const { baseUrl, model, apiKey } = resolve(await readJson(c));
    if (apiKey === "") {
      throw new HttpError(
        400,
        "translation_not_configured",
        "No translation model is configured: set one under Settings > Speech & Translation.",
      );
    }
    const probe = await probeTranslation({ baseUrl, model, apiKey });
    return c.json({
      ...probe,
      endpoint: translationEndpoint(baseUrl),
    } satisfies TranslationTestResponse);
  });

  return app;
}

/** The site: an absolute http(s) URL. */
function parseBaseUrl(value: unknown): string {
  if (typeof value === "string") {
    try {
      const url = new URL(value.trim());
      if (url.protocol === "http:" || url.protocol === "https:") return value.trim();
    } catch {
      // falls through to the refusal below
    }
  }
  throw new HttpError(
    400,
    "invalid_translation_base_url",
    "baseUrl must be an absolute http(s) URL, e.g. https://tokendance.space/gateway/v1.",
  );
}

/** The model id: a non-empty string. What the provider accepts is the provider's business. */
function parseModel(value: unknown): string {
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  throw new HttpError(400, "invalid_translation_model", "model must be a non-empty model id.");
}

/** The key: a non-empty string (an empty one was handled as "keep the stored key"). */
function parseApiKey(value: unknown): string {
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  throw new HttpError(400, "invalid_translation_api_key", "apiKey must be a non-empty string.");
}

@Component({
  contributes: {
    "HttpModule.routes": [
      {
        id: "translation",
        prefix: "/api/translation",
        auth: "user",
        order: 57,
      },
    ],
  },
})
export class TranslationRoutes {
  @Use() private readonly settings!: Settings;
  @Bind("translation") routes!: Hono<AppEnv>;
  setup() {
    this.routes = translationRoutes({ settings: this.settings });
  }
}
