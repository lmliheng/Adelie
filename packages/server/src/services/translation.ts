/**
 * Translation settings: the server-global model the on-demand Chinese translation of a plugin's
 * Markdown documentation runs on, set from Settings › 语音和翻译 beside the speech keys.
 *
 * With no key stored the translation falls back to the Project's default model (what it used
 * before this page existed), so a deployment that already has a default model keeps working;
 * once a key is stored here it wins, and the call goes to this OpenAI-compatible endpoint with
 * this model and key. The request never carries a Session and is not metered, exactly like the
 * Project-default path in `ProjectConfigService.completeText`.
 */
import { GenerativeModel, userText } from "@adelie/core";
import { collectUtilityCompletion } from "./project-config-service.js";
import type { UtilityCompletion } from "./project-config-service.js";
import type { TranslationSettings } from "../mechanisms/settings.js";
import type { TranslationErrorCode } from "../api/types.js";

/** OpenAI-compatible endpoint translations use when nothing is configured. */
export const DEFAULT_TRANSLATION_BASE_URL = "https://tokendance.space/gateway/v1";

/** Model translations ask for when nothing is configured. */
export const DEFAULT_TRANSLATION_MODEL = "deepseek-v4.1-flash";

/** How much prose one translation request may answer with. */
export const TRANSLATION_TEXT_BUDGET = 2048;

/** How long one translation request may take before it is abandoned. */
export const TRANSLATION_TEXT_TIMEOUT_MS = 45_000;

/** How much of a failure detail travels; the error recorder truncates again at its own bound. */
const MAX_FAILURE_DETAIL = 300;

function detailOf(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, MAX_FAILURE_DETAIL);
}

/**
 * One plain-text completion with the stored translation settings. `no_model` means there is no
 * key to ask with; `failed` means the request was made and produced no answer (a provider
 * refusal, a timeout, a credential the SDK rejected). Never throws, like `completeText`.
 */
export async function completeTranslationText(
  settings: TranslationSettings,
  prompt: string,
  options: { maxTokens?: number; timeoutMs?: number } = {},
): Promise<UtilityCompletion> {
  if (settings.apiKey === "") {
    return {
      ok: false,
      cause: "no_model",
      error: "No translation API key is configured.",
    };
  }
  let llm: GenerativeModel;
  try {
    llm = new GenerativeModel({
      modelId: settings.model,
      apiKey: settings.apiKey,
      baseUrl: settings.baseUrl,
      // The page's endpoint is an OpenAI-compatible chat service; pinning the client type keeps
      // a model id the catalog does not know from failing to route.
      clientType: "openai-chat",
      tools: [],
      thinkingLevel: "none",
      maxTokens: options.maxTokens ?? TRANSLATION_TEXT_BUDGET,
      requestTimeoutMs: options.timeoutMs ?? TRANSLATION_TEXT_TIMEOUT_MS,
    });
  } catch (err) {
    return { ok: false, cause: "failed", error: detailOf(err) };
  }
  try {
    return await collectUtilityCompletion(llm.streamGenerate({ newMessages: [userText(prompt)] }));
  } catch (err) {
    return { ok: false, cause: "failed", error: detailOf(err) };
  }
}

/** How long the settings page's connectivity check may wait for an answer. */
const PROBE_TIMEOUT_MS = 20_000;

/** Where the OpenAI-compatible chat completion lives under a configured site. */
export function translationEndpoint(baseUrl: string): string {
  const site = baseUrl.trim() === "" ? DEFAULT_TRANSLATION_BASE_URL : baseUrl.trim();
  return `${site.replace(/\/+$/, "")}/chat/completions`;
}

/** What a connectivity check found: reachable with an answer, or why not. */
export interface TranslationProbe {
  ok: boolean;
  message: string;
  /** Why the check says not ok, when this product named the failure. */
  code?: TranslationErrorCode;
}

/**
 * The settings page's connectivity check: one minimal chat completion against the configured
 * site. A 2xx carrying a chat completion is reachable; a refused credential, a provider sentence
 * or a site that cannot be reached each come back as `ok: false` with a code the Web App
 * localizes and, for the provider's own refusal, its own words.
 */
export async function probeTranslation(req: {
  baseUrl: string;
  model: string;
  apiKey: string;
}): Promise<TranslationProbe> {
  let res: Response;
  try {
    res = await fetch(translationEndpoint(req.baseUrl), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${req.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: req.model.trim() === "" ? DEFAULT_TRANSLATION_MODEL : req.model.trim(),
        messages: [{ role: "user", content: "ping" }],
        max_tokens: 8,
        stream: false,
      }),
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      return {
        ok: false,
        code: "translation_timeout",
        message: "The translation service did not answer in time.",
      };
    }
    return {
      ok: false,
      code: "translation_unreachable",
      message: "Could not reach the translation service.",
    };
  }
  const body = await res.text().catch(() => "");
  if (res.status === 401 || res.status === 403) {
    return {
      ok: false,
      code: "translation_credential_refused",
      message: `The translation service refused the credential (HTTP ${res.status}).`,
    };
  }
  if (res.ok) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = null;
    }
    const choices =
      parsed !== null && typeof parsed === "object"
        ? (parsed as Record<string, unknown>).choices
        : undefined;
    if (Array.isArray(choices)) return { ok: true, message: "" };
    const detail = body.trim().replace(/\s+/g, " ").slice(0, 200);
    return {
      ok: false,
      code: "translation_upstream",
      message: `The translation service answered HTTP ${res.status}, but not with a chat completion${
        detail === "" ? "" : `: ${detail}`
      }.`,
    };
  }
  // The provider's own sentence names what is wrong (an unknown model, an account in arrears);
  // an answer that is not JSON falls back to its first bytes.
  let detail = "";
  try {
    const parsed = JSON.parse(body) as { error?: { message?: unknown }; message?: unknown };
    const msg = parsed?.error?.message ?? parsed?.message;
    if (typeof msg === "string" && msg.trim() !== "") detail = msg.trim();
  } catch {
    // not JSON
  }
  if (detail === "") detail = body.trim().replace(/\s+/g, " ").slice(0, 200);
  return {
    ok: false,
    code: "translation_upstream",
    message: detail === "" ? `The translation service answered HTTP ${res.status}.` : detail,
  };
}
