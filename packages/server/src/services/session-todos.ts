/**
 * A Session's to-do list: `TODO.json` in its scratchpad — the file the Agent keeps (its default
 * instructions say so), the chat page's 待做 card renders, and the reader edits through
 * `PUT /api/sessions/:sessionId/todos`. It follows the goal plugin's `GOAL.json`: a JSON file in
 * the Session's scratchpad, written by the model and read by the server, so both sides work on
 * one list rather than two that drift.
 *
 * The file is **agent-writable**, so nothing read out of it is trusted. An entry that is not a
 * `{ text, done }` pair is dropped, invalid `priority` / `createdAt` / `completedAt` values are
 * dropped rather than failing the read, and a text past the cap is cut rather than refused —
 * the model's own writing must never turn a read into a 500, and a page that cannot render the
 * list is worse than one showing a shortened entry.
 */
import path from "node:path";
import { sessionScratchpadDir } from "@adelie/core";
import type { SessionTodoItem, TodoPriority } from "../api/types.js";

/** How many entries one list may hold. */
export const MAX_TODO_ITEMS = 200;
/** How many characters one entry's text may keep. */
export const MAX_TODO_TEXT = 500;

/** `<scratchpad>/<sessionId>/TODO.json` — the Session's to-do list. */
export function todosFilePath(
  root: string,
  projectId: string,
  agentId: string,
  sessionId: string,
): string {
  return path.join(sessionScratchpadDir(root, projectId, agentId, sessionId), "TODO.json");
}

/** How long a timestamp string may be — guard against a model pasting an essay into the field. */
const MAX_TODO_TIMESTAMP = 64;

/** A timestamp as the file may carry it: a trimmed parseable date/time string, or null. */
function timestampOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > MAX_TODO_TIMESTAMP) return null;
  return Number.isFinite(Date.parse(trimmed)) ? trimmed : null;
}

/** Whether a priority value is one of the three the list knows. */
function priorityOf(value: unknown): TodoPriority | null {
  return value === "high" || value === "normal" || value === "low" ? value : null;
}

/** One entry, whatever came out of the file, or null when it is not an entry at all. */
function entryOf(value: unknown): SessionTodoItem | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  if (typeof item.text !== "string") return null;
  const text = item.text.trim();
  if (text === "") return null;
  const done = item.done === true;
  const entry: SessionTodoItem = { text: text.slice(0, MAX_TODO_TEXT), done };
  const priority = priorityOf(item.priority);
  if (priority !== null) entry.priority = priority;
  const createdAt = timestampOf(item.createdAt);
  if (createdAt !== null) entry.createdAt = createdAt;
  // A completion time only means something on a done entry; a stray one on an open entry is dropped.
  if (done) {
    const completedAt = timestampOf(item.completedAt);
    if (completedAt !== null) entry.completedAt = completedAt;
  }
  return entry;
}

/** The entries a `TODO.json` holds, or [] for anything that is not that file. */
export function parseTodos(raw: string): SessionTodoItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (parsed === null || typeof parsed !== "object") return [];
  const items = (parsed as Record<string, unknown>).items;
  if (!Array.isArray(items)) return [];
  const out: SessionTodoItem[] = [];
  for (const value of items) {
    const entry = entryOf(value);
    if (entry !== null) out.push(entry);
    if (out.length >= MAX_TODO_ITEMS) break;
  }
  return out;
}

/** The file's bytes for a list: what the page and the model both read back. */
export function serializeTodos(items: readonly SessionTodoItem[]): string {
  return `${JSON.stringify({ items }, null, 2)}\n`;
}

/**
 * A client's `items` field, normalized for storage. A list longer than the cap is a 400 rather
 * than a silent truncation: the page sent it, so it is the page's bug to fix, and a list that
 * quietly loses entries is exactly the surprise this feature is meant to remove. Text is trimmed
 * and capped here too — the same reading the parser applies to the file.
 */
export function normalizeTodosInput(value: unknown): SessionTodoItem[] {
  if (!Array.isArray(value)) throw new Error("items must be an array.");
  if (value.length > MAX_TODO_ITEMS) {
    throw new Error(`items must hold at most ${MAX_TODO_ITEMS} entries.`);
  }
  const out: SessionTodoItem[] = [];
  for (const [i, raw] of value.entries()) {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`items[${i}] must be an object.`);
    }
    const item = raw as Record<string, unknown>;
    if (typeof item.text !== "string") throw new Error(`items[${i}].text must be a string.`);
    const text = item.text.trim();
    if (text === "") throw new Error(`items[${i}].text must not be empty.`);
    if (text.length > MAX_TODO_TEXT) {
      throw new Error(`items[${i}].text must be at most ${MAX_TODO_TEXT} characters.`);
    }
    if (item.done !== undefined && typeof item.done !== "boolean") {
      throw new Error(`items[${i}].done must be a boolean.`);
    }
    const done = item.done === true;
    const entry: SessionTodoItem = { text, done };
    if (item.priority !== undefined) {
      const priority = priorityOf(item.priority);
      if (priority === null) {
        throw new Error(`items[${i}].priority must be "high", "normal" or "low".`);
      }
      entry.priority = priority;
    }
    if (item.createdAt !== undefined) {
      const createdAt = timestampOf(item.createdAt);
      if (createdAt === null) {
        throw new Error(`items[${i}].createdAt must be an ISO timestamp.`);
      }
      entry.createdAt = createdAt;
    }
    if (item.completedAt !== undefined) {
      if (item.completedAt === null) {
        entry.completedAt = null;
      } else {
        const completedAt = timestampOf(item.completedAt);
        if (completedAt === null) {
          throw new Error(`items[${i}].completedAt must be an ISO timestamp or null.`);
        }
        entry.completedAt = completedAt;
      }
    }
    out.push(entry);
  }
  return out;
}
