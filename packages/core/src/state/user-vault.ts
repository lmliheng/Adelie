/**
 * User-level environment-variable vault (`<root>/users/<user_id>/.vault.toml`).
 *
 * The Agent-level vault's shape (state/agent-vault.ts: third-party credentials, key names
 * following shell variable rules, values capped so a child process can still be spawned), one
 * scope up: the secrets one USER owns, shared by every Project they can see, because the same
 * gateway key is usually wanted in several of them. Stored beside the Project directories
 * rather than inside one, so nothing here is owned by a Project or deleted with it.
 *
 * Nothing injects this file into a Session. A user-level entry only reaches an Agent by being
 * copied into that Agent's own vault (the "assign" step the API offers), which keeps the
 * runtime's single injection path — the Agent vault — unchanged: no reader of this file exists
 * outside the API layer.
 *
 * Carries the same trade-offs as a credential: plaintext on disk, masked at the API layer,
 * written 0600 and hidden (a hidden file blocks `ls`, not reads). A missing file is an empty
 * table; once emptied, the file is removed rather than left as a stray empty .vault.toml.
 *
 * Each key may also carry a NOTE for its human owner (`<root>/users/<user_id>/.vault-notes.json`,
 * a sidecar beside the vault so the key→value table stays a flat shell-env map): it is never
 * injected anywhere, never copied when an entry is assigned to an Agent, and travels only with
 * the owner's own read/write API. Handled by loadUserVaultNotes / saveUserVaultNotes below.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { parse as parseToml, stringify as stringifyToml } from "smol-toml";
import { atomicWriteFile } from "../internal/atomic-write.js";
import { userVaultNotesPath, userVaultPath } from "./paths.js";
import { assertValidId } from "./agent-state.js";
import { assertValidVaultKey, isValidVaultKey } from "./agent-vault.js";

/**
 * Reads the user vault: returns an empty table if the file doesn't exist.
 * A hand-edited file is filtered by the same rule as the write side — only string values with
 * shell-legal key names are read (see loadAgentVault for why an invalid key is ignored rather
 * than surfaced).
 */
export async function loadUserVault(root: string, userId: string): Promise<Record<string, string>> {
  assertValidId("user_id", userId);
  let raw: string;
  try {
    raw = await fs.readFile(userVaultPath(root, userId), "utf8");
  } catch {
    return {};
  }
  const parsed: unknown = parseToml(raw) ?? {};
  const vault: Record<string, string> = {};
  if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && isValidVaultKey(k)) vault[k] = v;
    }
  }
  return vault;
}

/**
 * Writes the full table to the user vault: validates all key names first; an empty table
 * deletes the file (idempotent if it doesn't exist). The `users/<id>/` directory is created
 * automatically if it doesn't exist, and is left behind when the table empties (removing it
 * would be a second, unrelated deletion).
 */
export async function saveUserVault(
  root: string,
  userId: string,
  vault: Record<string, string>,
): Promise<void> {
  assertValidId("user_id", userId);
  for (const key of Object.keys(vault)) assertValidVaultKey(key);
  const file = userVaultPath(root, userId);
  if (Object.keys(vault).length === 0) {
    await fs.rm(file, { force: true });
    return;
  }
  await fs.mkdir(path.dirname(file), { recursive: true });
  // 0600 on every replacement (the atomic write applies the mode), like the Agent vault's.
  await atomicWriteFile(file, `${stringifyToml(vault)}\n`, { mode: 0o600, followSymlinks: true });
}

/** Cap on one entry's note: a label for the human, not a place to store text. */
export const VAULT_NOTE_MAX_LENGTH = 500;

/**
 * Reads the notes sidecar (`<root>/users/<user_id>/.vault-notes.json`): key name → note, empty
 * table when the file is missing or unreadable. Only non-empty notes with shell-legal key names
 * survive a hand-edited file, the same discipline loadUserVault applies to the table itself.
 */
export async function loadUserVaultNotes(
  root: string,
  userId: string,
): Promise<Record<string, string>> {
  assertValidId("user_id", userId);
  let raw: string;
  try {
    raw = await fs.readFile(userVaultNotesPath(root, userId), "utf8");
  } catch {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  const notes: Record<string, string> = {};
  if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.length > 0 && isValidVaultKey(k)) notes[k] = v;
    }
  }
  return notes;
}

/**
 * Writes the notes sidecar: validates key names first; empty notes are dropped and an empty
 * resulting table removes the file (a stray empty notes file is cleaned up like the vault file).
 */
export async function saveUserVaultNotes(
  root: string,
  userId: string,
  notes: Record<string, string>,
): Promise<void> {
  assertValidId("user_id", userId);
  for (const key of Object.keys(notes)) assertValidVaultKey(key);
  const kept: Record<string, string> = {};
  for (const [key, note] of Object.entries(notes)) {
    if (note.length > 0) kept[key] = note;
  }
  const file = userVaultNotesPath(root, userId);
  if (Object.keys(kept).length === 0) {
    await fs.rm(file, { force: true });
    return;
  }
  await fs.mkdir(path.dirname(file), { recursive: true });
  await atomicWriteFile(file, `${JSON.stringify(kept, null, 2)}\n`, {
    mode: 0o600,
    followSymlinks: true,
  });
}
