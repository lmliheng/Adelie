/**
 * The Files panel's "Show in folder" action: the sentence the panel draws when the machine's
 * file manager could not be opened, and why it is drawn on the panel instead of arriving as a
 * toast.
 *
 * The action runs in the desktop shell's own window only (a browser tab has no window beside the
 * server to open anything in), and a refusal here is a real failure — no file manager on the box,
 * or a command that would not start. Nothing on screen changes either way: the preview, the file
 * header and its button all stay where they were, so the reason used to live only in a
 * notification that dismissed itself after six seconds, leaving a button that looked as though
 * it had simply not been pressed. It now stays above the preview, next to the control that
 * raised it, until the next attempt (or another file is shown).
 *
 * Which words: `refusalText` (7.19), the rule every refusal slot in the app follows — an answer
 * the server gave is read through its code's own localized sentence, and a value this codebase
 * raised itself is shown as it wrote it.
 */
import { refusalText } from "../../lib/api-error";
import { S } from "../../lib/strings";

/** The line for a reveal the machine refused: `error` is what the reveal call threw. */
export function revealInFolderRefused(error: unknown): string {
  return S.files.revealRefused(refusalText(error));
}
