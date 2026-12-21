/**
 * The sentence the Devices page's forget confirmation draws when the server refused to forget
 * the phone (src/features/devices/devices-page.tsx), and why it is drawn in the card rather than
 * on the page behind it.
 *
 * The confirmation closes only once the DELETE lands: a refusal leaves the card standing with
 * the phone still listed. The reason used to be written into the page-level error strip above
 * the list — outside the card, behind the modal's scrim, and wiped by the next list poll — so
 * the card itself looked as though the press had done nothing. It now lives in the card's own
 * `refusal` slot (7.19's rule, app-wide), next to the button that retries it, until the next
 * attempt or the card is closed.
 *
 * Which words: `refusalText`, the rule every refusal slot in the app follows — an answer the
 * server gave is read through its code's own localized sentence, and a value this codebase
 * raised itself is shown as it wrote it.
 */
import { refusalText } from "../../lib/api-error";
import { S } from "../../lib/strings";

/** The line for a forget the server refused: `error` is what the DELETE threw. */
export function forgetDeviceRefused(error: unknown): string {
  return S.devices.forgetRefused(refusalText(error));
}
