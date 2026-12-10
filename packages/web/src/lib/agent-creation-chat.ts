/**
 * The conversation that only existed to create an agent with AI.
 *
 * The Agents page's "Create with AI" dialog prefills a new conversation with the user's own
 * description plus a fixed tail (`S.agent.aiCreateTail`): it asks the agent-initialization skill
 * to build the new agent and write its `AGENTS.md`. Once that run settles the conversation has
 * done its job, and unless it is deleted it stays in the sidebar as one more ordinary chat —
 * which is what the chat page's strip above the composer offers to fix.
 *
 * Nothing about the Session marks it as such: `SessionCreateRequest` carries no label, and the
 * DTO is a plain conversation. So the first message the person sent is the mark, and the fixed
 * tail is what identifies it — the skill name and the `AGENTS.md` path appear together in that
 * tail and in no other AI-create tail (a scheduled task's names `penguin schedule`, a
 * Benchmark's names `benchmark-design`). A user who deletes that line before sending simply
 * does not get the offer, which is the right way to be wrong.
 */
import type { ChatItem } from "./omni/stream-model";

/** Whether one message is the Create-with-AI tail for a new agent. */
export function isAgentCreationPrompt(text: string): boolean {
  return text.includes("agent-initialization") && text.includes("AGENTS.md");
}

/**
 * Whether the loaded transcript started with the Create-with-AI tail. The first message the
 * person typed decides; harness-injected inputs (goal rounds, hook continues) were never typed
 * here and are skipped. A window that does not reach back far enough answers false — the offer
 * waits until the transcript is loaded that far.
 */
export function startedWithAgentCreation(items: readonly ChatItem[]): boolean {
  for (const item of items) {
    if (item.kind !== "user_text" || item.sender === "harness") continue;
    return isAgentCreationPrompt(item.text);
  }
  return false;
}

/** Minimal storage interface (the subset of localStorage used here); tests inject an in-memory implementation. */
export interface AgentCreationNoticeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Per-Session key in the repo's `penguin.…` storage naming. */
export const agentCreationNoticeKey = (sessionId: string): string =>
  `penguin.agentCreationNoticeKept.${sessionId}`;

/**
 * localStorage rather than sessionStorage: "keep" is an answer about the conversation, not
 * about this tab, and reopening the browser later is exactly when the strip would nag again.
 */
function defaultStorage(): AgentCreationNoticeStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Storage can throw on access alone (a blocked/partitioned context); the notice still works,
    // just without remembering the answer.
    return null;
  }
}

/** Whether the reader already said "keep" for this Session. */
export function agentCreationNoticeKept(
  sessionId: string,
  storage: AgentCreationNoticeStorage | null = defaultStorage(),
): boolean {
  if (storage === null) return false;
  try {
    return storage.getItem(agentCreationNoticeKey(sessionId)) === "1";
  } catch {
    return false;
  }
}

/** Remember the reader's "keep" for this Session; failure only means it asks again next visit. */
export function keepAgentCreationNotice(
  sessionId: string,
  storage: AgentCreationNoticeStorage | null = defaultStorage(),
): void {
  if (storage === null) return;
  try {
    storage.setItem(agentCreationNoticeKey(sessionId), "1");
  } catch {
    // Quota / disabled storage: nothing to do, the next visit simply shows the strip again.
  }
}
