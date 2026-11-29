/**
 * How the network recorder and the reply's inline request line number a conversation's turns —
 * one rule, read by both sides.
 *
 * A turn opens at the FIRST item of a run of consecutive user items: a prompt's text, its
 * images and its clips are one turn, not three. That matters because the request line under a
 * reply finds its entries by this number: while the page numbered turns from the outline (which
 * merges a prompt's fragments by its own rule) and the stream counted every user item, the two
 * drifted apart on any prompt that carried an image — and every later turn's requests landed on
 * the previous reply's line, which then kept growing while the new turn ran.
 *
 * Harness-injected prompts and hand-off markers stay ordinary `user_text` items, so they open a
 * turn here just as they do in the stream. A steering message (`user_steering`) and an in-task
 * background notice (`background_notice`) are not user items: they ride inside a running turn.
 */
import type { ChatItem } from "../../lib/omni/stream-model";

/** The item kinds that can open a turn. */
export function isUserTurnItem(item: ChatItem): boolean {
  return item.kind === "user_text" || item.kind === "user_image" || item.kind === "user_video";
}

/**
 * Whether `item` opens a new turn, given whether the item before it was also a user item (the
 * stream tracks that as it walks the list, so a prompt's consecutive parts open one turn).
 */
export function opensNetTurn(item: ChatItem, previousItemWasUser: boolean): boolean {
  return isUserTurnItem(item) && !previousItemWasUser;
}

/** How many turns the loaded transcript holds, by the same rule the stream applies. */
export function countNetTurns(items: readonly ChatItem[]): number {
  let count = 0;
  let inUserRun = false;
  for (const item of items) {
    if (opensNetTurn(item, inUserRun)) count += 1;
    inUserRun = isUserTurnItem(item);
  }
  return count;
}
