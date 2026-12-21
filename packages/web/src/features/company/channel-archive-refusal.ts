/**
 * The sentence a channel's header keeps under it when un-archiving the channel was refused
 * (src/features/company/channel-archive-refusal.ts), and why it is drawn there rather than
 * arriving as a toast.
 *
 * Un-archiving is the header's one write without a card of its own — it is a single menu row,
 * and the menu closes on the click. What stays on screen is the archived channel, its header
 * and the same menu; a toast would dismiss itself after six seconds while the channel still
 * reads as archived and the menu row looks as though it had not been pressed (7.19's rule,
 * app-wide). So the reason stays directly under the header until the next attempt or a channel
 * switch, next to the menu that asked.
 *
 * Which words: `refusalText`, the rule every refusal slot in the app follows — an answer the
 * server gave is read through its code's own localized sentence, and a value this codebase
 * raised itself is shown as it wrote it.
 */
import { refusalText } from "../../lib/api-error";
import { S } from "../../lib/strings";

/** The line for an un-archive the server refused: `error` is what the write threw. */
export function unarchiveRefused(error: unknown): string {
  return S.company.channels.unarchiveRefused(refusalText(error));
}
