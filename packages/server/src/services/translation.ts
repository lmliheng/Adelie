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
