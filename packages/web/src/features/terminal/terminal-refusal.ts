/**
 * Why the terminal API refused a call, in the reader's language.
 *
 * The server's `{error:{code,message}}` message is English-only; the code is what the UI
 * localizes (the same rule as `lib/api-error.ts`). Terminal calls do not go through
 * `apiFetch`, so `terminal-view.tsx` turns a non-ok answer into an HttpStatusError whose
 * message is `METHOD /path → status <body>` — these helpers pull the JSON body back out
 * (the real nested `error` shape, or the flat one a proxy / older route may answer with)
 * and prefer the table's localized sentence for a mapped code over the raw message.
 */
import { S } from "../../lib/strings";

interface ParsedRefusal {
  code?: string;
  message?: string;
}

function parseRefusal(text: string): ParsedRefusal | null {
  const at = text.indexOf("{");
  if (at === -1) return null;
  try {
    const parsed = JSON.parse(text.slice(at)) as {
      error?: { code?: unknown; message?: unknown };
      code?: unknown;
      message?: unknown;
    };
    const body = parsed.error !== null && typeof parsed.error === "object" ? parsed.error : parsed;
    const code =
      typeof body.code === "string" && body.code.trim() !== "" ? body.code.trim() : undefined;
    const message =
      typeof body.message === "string" && body.message.trim() !== ""
        ? body.message.trim()
        : undefined;
    return { code, message };
  } catch {
    return null;
  }
}

/**
 * The sentence to show for a refusal's wire detail: the localized text of its code when
 * the dictionary has one, else the server's own message, else the detail as it arrived (a
 * dropped connection or a proxy's HTML page).
 */
export function terminalRefusalReason(detail: string): string {
  const parsed = parseRefusal(detail);
  if (parsed !== null) {
    const localized =
      parsed.code === undefined
        ? undefined
        : (S.errors.byCode as Record<string, string | undefined>)[parsed.code];
    if (localized !== undefined) return localized;
    if (parsed.message !== undefined) return parsed.message;
  }
  return detail;
}
