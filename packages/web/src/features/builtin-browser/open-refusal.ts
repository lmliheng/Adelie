/**
 * Why the built-in browser's panel draws a refused tab-open in place
 * (src/features/builtin-browser/open-refusal.ts): the sentence it shows when the server refused
 * to open a tab, and whose words it uses.
 *
 * Nothing on screen changes on the refusal — the strip, the toolbar and the page already there
 * stay as they were — which is why the sentence has to stay on the panel: a toast would be gone
 * after six seconds while the button sits there looking as though it had not been pressed.
 */
import { refusalText } from "../../lib/api-error";
import { S } from "../../lib/strings";

export function openTabRefused(error: unknown): string {
  return S.builtinBrowser.openFailed(refusalText(error));
}
