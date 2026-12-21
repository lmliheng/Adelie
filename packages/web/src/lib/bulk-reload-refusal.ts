/**
 * Why the Agents and Plugins pages draw a refused post-batch list reload at the top of the page:
 * the sentence they show after a bulk update's writes settled but the Agent list read that
 * follows failed (7.19's rule, app-wide).
 *
 * Every write may have landed — the success toast says so — yet the list, the section a card
 * sits in and the trail's dot all come off that read, so the page keeps describing the state
 * from before the press. A toast would dismiss itself in six seconds while the stale list stays
 * on screen; the page-level notice above the list is where the reader is still looking, and it
 * stays until the next attempt or a Project switch.
 */
import { refusalText } from "./api-error";
import { S } from "./strings";

export function bulkReloadRefused(error: unknown): string {
  return S.todo.listRefreshFailed(refusalText(error));
}
