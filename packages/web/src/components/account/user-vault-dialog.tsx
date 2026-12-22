/**
 * The user-level vault dialog, opened from the account menu (bottom-left avatar) — the
 * signed-in account's OWN secrets (`<root>/users/<userId>/.vault.toml`), one scope above the
 * per-Agent vault on the Agent settings page.
 *
 * Same shape as the Agent vault tab's table (key, masked value, delete + Add), plus three things
 * this table has and that one does not: a whole JSON object can be pasted in at once, every entry
 * can carry a note for its owner (stored in the `.vault-notes.json` sidecar, never sent to an
 * Agent), and the account's secrets can be assigned from here to a chosen Project + Agent (the
 * dialog is global, so the target is picked inside the assign modal rather than being "this
 * Agent"). Every write is whole-table replace through PUT except the import, which merges — the
 * same semantics the server has, so the dialog never has to explain a second set of rules: an Add
 * keeps the other rows (they are resent by key name, values and notes never come back to the
 * browser), a Delete drops one row, a note edit resends that one key with a note, an Import
 * merges the pasted object.
 *
 * Mounted outside the menu that opens it (the panel's children unmount when the menu closes);
 * the account menu's own row closes the menu as it opens this.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AgentSummary,
  ProjectSummary,
  VaultEntryInfo,
  VaultUpdateRequest,
} from "@adelie/server/api";
import {
  Button,
  Checkbox,
  ConfirmModal,
  Input,
  Modal,
  NoticeStrip,
  PasswordInput,
  Select,
  SettingsEmpty,
  SkeletonList,
  Textarea,
  toastSuccess,
} from "@adelie/ui";
import * as api from "../../api/endpoints";
import { S } from "../../lib/strings";
import { apiErrorText } from "../../lib/api-error";

/** Vault key naming rule (consistent with core/server): shell environment variable name. */
const VAULT_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Mirrors core's VAULT_NOTE_MAX_LENGTH: a length cap on the field itself, the server still checks. */
const NOTE_MAX_LENGTH = 500;

export function UserVaultDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [entries, setEntries] = useState<VaultEntryInfo[] | null>(null);
  // Dialog-level error is only the initial load failure; saves report on the form that produced
  // them, and a refused delete inside the card that asked for it.
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [valueInput, setValueInput] = useState("");
  const [addNoteInput, setAddNoteInput] = useState("");
  const [jsonInput, setJsonInput] = useState("");
  const [addErrors, setAddErrors] = useState<{ key?: string; value?: string }>({});
  const [importError, setImportError] = useState<string | null>(null);
  /** Key pending deletion / overwrite confirmation (non-null shows the confirm modal). */
  const [deleting, setDeleting] = useState<string | null>(null);
  // The server's words for a delete it refused, drawn inside that same confirmation: the reason
  // has to outlive the six-second toast, because retrying is the next thing the user does.
  const [deleteRefusal, setDeleteRefusal] = useState<string | null>(null);
  const [overwriting, setOverwriting] = useState<string | null>(null);
  // The server's words for an overwrite it refused, drawn inside that same confirmation: the
  // reason has to outlive the six-second toast, because retrying is the next thing the user does.
  const [overwriteRefusal, setOverwriteRefusal] = useState<string | null>(null);
  /** Keys ticked in the table, for assigning them to an Agent. */
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  /** Key whose note is being edited (non-null shows the note modal). */
  const [noteEditing, setNoteEditing] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  /** Assign modal: the target picker's own load state, kept apart from the table's. */
  const [assigning, setAssigning] = useState(false);
  const [ownerProjects, setOwnerProjects] = useState<ProjectSummary[] | null>(null);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [targetProjectId, setTargetProjectId] = useState("");
  const [targetAgents, setTargetAgents] = useState<AgentSummary[] | null>(null);
  const [agentsError, setAgentsError] = useState<string | null>(null);
  const [targetAgentId, setTargetAgentId] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  // Guards the agent list against an earlier project's late response landing last.
  const agentsRequest = useRef(0);

  /**
   * Set the table and drop ticks for keys that no longer exist (a delete or an import can remove
   * rows while they are ticked).
   */
  const applyEntries = useCallback((next: VaultEntryInfo[]) => {
    setEntries(next);
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const keys = new Set(next.map((e) => e.key));
      const kept = new Set([...prev].filter((k) => keys.has(k)));
      return kept.size === prev.size ? prev : kept;
    });
  }, []);

  const load = useCallback(async () => {
    setEntries(null);
    setError(null);
    setSelected(new Set());
    try {
      applyEntries((await api.getUserVault()).entries);
    } catch (e) {
      setError(apiErrorText(e));
    }
  }, [applyEntries]);

  // Reloaded on every open: this table can also be changed from another tab, and the dialog is
  // cheap to fill (one request) compared with showing a stale key list.
  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  /** Persist a change immediately (add / delete / note): returns an error message, or null on success. */
  const persist = async (body: VaultUpdateRequest): Promise<string | null> => {
    setBusy(true);
    try {
      const res = await api.putUserVault(body);
      applyEntries(res.entries);
      toastSuccess(S.common.saved);
      return null;
    } catch (e) {
      return apiErrorText(e);
    } finally {
      setBusy(false);
    }
  };

  /** Keep existing keys (resending only the key name = keep the original value and note), excluding excludeKey. */
  const keepEntries = (excludeKey?: string) =>
    (entries ?? [])
      .filter((e) => e.key !== excludeKey)
      .map((e): VaultUpdateRequest["entries"][number] => ({ key: e.key }));

  const toggleSelected = (key: string, on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const allSelected = entries !== null && entries.length > 0 && selected.size === entries.length;
  const someSelected = selected.size > 0 && !allSelected;

  const openAdd = () => {
    setKeyInput("");
    setValueInput("");
    setAddNoteInput("");
    setAddErrors({});
    setAdding(true);
  };

  /** The note field is optional everywhere: blank means "no note" on a new key, "keep" on an overwrite. */
  const addNotePayload = () => {
    const note = addNoteInput.trim();
    return note.length > 0 ? { note } : {};
  };

  const addEntry = async () => {
    const key = keyInput.trim();
    const next: { key?: string; value?: string } = {};
    if (!key) next.key = S.common.requiredField;
    else if (!VAULT_KEY_PATTERN.test(key)) next.key = S.vault.keyInvalid;
    if (!valueInput) next.value = S.vault.valueRequired;
    if (next.key || next.value) {
      setAddErrors(next);
      return;
    }
    setAddErrors({});
    // Submitting an already-configured key overwrites its value (unrecoverable): confirm first.
    // A fresh attempt starts without the previous refusal: that sentence belonged to the last one.
    if ((entries ?? []).some((e) => e.key === key)) {
      setOverwriteRefusal(null);
      setOverwriting(key);
      return;
    }
    const err = await persist({
      entries: [...keepEntries(key), { key, value: valueInput, ...addNotePayload() }],
    });
    if (err !== null) {
      setAddErrors({ key: err });
      return;
    }
    setAdding(false);
  };

  /**
   * Confirm modal's "Save": only a written overwrite closes both cards. A refused one keeps the
   * confirmation — and the server's words inside it — so the retry is the same button instead of
   * the reason landing on the add form's key field underneath it.
   */
  const confirmOverwrite = async () => {
    if (overwriting === null) return;
    const err = await persist({
      entries: [
        ...keepEntries(overwriting),
        { key: overwriting, value: valueInput, ...addNotePayload() },
      ],
    });
    if (err !== null) {
      setOverwriteRefusal(err);
      return;
    }
    setOverwriting(null);
    setAdding(false);
  };

  /**
   * Confirm modal's "Confirm": only a written delete closes the card. A refused one keeps the
   * card — and the server's words inside it — so the retry is the same button rather than a row
   * that is still on the table plus a toast that has already left.
   */
  const confirmRemove = async () => {
    if (deleting === null) return;
    const err = await persist({ entries: keepEntries(deleting) });
    if (err !== null) {
      setDeleteRefusal(err);
      return;
    }
    setDeleting(null);
  };

  const openNote = (entry: VaultEntryInfo) => {
    setNoteEditing(entry.key);
    setNoteInput(entry.note ?? "");
    setNoteError(null);
  };

  /** Save the note: only that one key is sent a note; the other keys go by name alone (keep). */
  const saveNote = async () => {
    if (noteEditing === null) return;
    const err = await persist({
      entries: [...keepEntries(noteEditing), { key: noteEditing, note: noteInput.trim() }],
    });
    if (err !== null) {
      setNoteError(err);
      return;
    }
    setNoteEditing(null);
  };

  const importJson = async () => {
    if (!jsonInput.trim()) {
      setImportError(S.common.requiredField);
      return;
    }
    setImportError(null);
    setBusy(true);
    try {
      const res = await api.importUserVault({ json: jsonInput });
      applyEntries(res.entries);
      toastSuccess(S.common.saved);
      setImporting(false);
    } catch (e) {
      // The server names the entry that failed (and writes nothing): show it in the dialog
      // rather than as a toast, since the text to fix is right above it.
      setImportError(apiErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  /** Load one Project's Agents for the assign modal; a late answer from an earlier pick is dropped. */
  const loadAgentsFor = async (projectId: string) => {
    const req = ++agentsRequest.current;
    setTargetAgents(null);
    setAgentsError(null);
    if (!projectId) return;
    try {
      const res = await api.listAgents(projectId);
      if (req !== agentsRequest.current) return;
      setTargetAgents(res.agents);
      const only = res.agents.length === 1 ? res.agents[0] : undefined;
      if (only !== undefined) setTargetAgentId(only.agentId);
    } catch (e) {
      if (req === agentsRequest.current) setAgentsError(apiErrorText(e));
    }
  };

  /** Open the assign modal: fresh read of the Projects this account owns, target left to pick. */
  const openAssign = async () => {
    setAssigning(true);
    setOwnerProjects(null);
    setProjectsError(null);
    setTargetProjectId("");
    setTargetAgents(null);
    setAgentsError(null);
    setTargetAgentId("");
    setAssignError(null);
    try {
      const res = await api.listProjects();
      const owned = res.projects.filter((p) => p.role === "owner");
      setOwnerProjects(owned);
      // With a single Project there is nothing to choose: take it and load its Agents.
      const only = owned.length === 1 ? owned[0] : undefined;
      if (only !== undefined) {
        setTargetProjectId(only.projectId);
        void loadAgentsFor(only.projectId);
      }
    } catch (e) {
      setProjectsError(apiErrorText(e));
    }
  };

  const confirmAssign = async () => {
    if (!targetProjectId || !targetAgentId || selected.size === 0) return;
    setBusy(true);
    setAssignError(null);
    try {
      await api.assignUserVaultToAgent(targetProjectId, targetAgentId, { keys: [...selected] });
      toastSuccess(S.account.userVault.assign.done(selected.size));
      setSelected(new Set());
      setAssigning(false);
    } catch (e) {
      // Keep the reason inside the modal: the target picks above it are what the user retries with.
      setAssignError(apiErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        title={S.account.userVault.title}
        onClose={onClose}
        widthClass="sm:max-w-2xl"
        footer={
          <Button size="sm" onClick={onClose}>
            {S.common.close}
          </Button>
        }
      >
        <div className="space-y-4">
          {/* What this table is, and the one thing a reader has to know to get anything out of
              it: it reaches no agent by itself. */}
          <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            {S.account.userVault.desc}
          </p>

          {/* Action row above the table: adding and importing are what a user comes here to do,
              and assigning acts on the ticked rows right below. */}
          {entries !== null && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="primary" disabled={busy} onClick={openAdd}>
                {S.account.userVault.add}
              </Button>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => {
                  setJsonInput("");
                  setImportError(null);
                  setImporting(true);
                }}
              >
                {S.account.userVault.import}
              </Button>
              <Button
                size="sm"
                disabled={busy || selected.size === 0}
                onClick={() => void openAssign()}
              >
                {S.account.userVault.assign.open}
              </Button>
              {entries.length > 0 && (
                <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
                  {S.account.userVault.selected(selected.size)}
                </span>
              )}
            </div>
          )}

          {entries === null ? (
            <SkeletonList rows={3} />
          ) : entries.length === 0 ? (
            <SettingsEmpty>{S.account.userVault.empty}</SettingsEmpty>
          ) : (
            <div className="overflow-x-auto overflow-y-clip rounded-md border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/80 text-xs text-gray-500 dark:border-gray-800 dark:bg-gray-900">
                    <th className="w-8 px-3 py-2.5">
                      <Checkbox
                        checked={allSelected}
                        indeterminate={someSelected}
                        disabled={busy || entries.length === 0}
                        aria-label={S.account.userVault.selectAll}
                        onChange={(on) =>
                          setSelected(on ? new Set(entries.map((e) => e.key)) : new Set())
                        }
                      />
                    </th>
                    <th className="px-3 py-2.5">{S.vault.key}</th>
                    <th className="px-3 py-2.5">{S.vault.valueMasked}</th>
                    <th className="px-3 py-2.5">{S.account.userVault.noteColumn}</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr
                      key={entry.key}
                      className="border-b border-gray-100 transition-colors duration-150 last:border-b-0 hover:bg-gray-50 dark:border-gray-800/60 dark:hover:bg-gray-800/40"
                    >
                      <td className="px-3 py-2">
                        <Checkbox
                          checked={selected.has(entry.key)}
                          disabled={busy}
                          aria-label={entry.key}
                          onChange={(on) => toggleSelected(entry.key, on)}
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">{entry.key}</td>
                      <td className="px-3 py-2 font-mono text-xs text-gray-500 dark:text-gray-400">
                        {entry.valueMasked}
                      </td>
                      <td className="max-w-[12rem] px-3 py-2 text-xs break-words whitespace-pre-wrap text-gray-600 dark:text-gray-300">
                        {entry.note || <span className="text-gray-400 dark:text-gray-500">—</span>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => openNote(entry)}
                        >
                          {S.account.userVault.noteEdit}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            // Open first, then drop the previous refusal: that sentence belonged
                            // to the key the last attempt named.
                            setDeleting(entry.key);
                            setDeleteRefusal(null);
                          }}
                        >
                          {S.account.userVault.remove}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
      </Modal>

      {/* Add: one key + value (and an optional note) at a time. A value typed here never leaves
          the vault — unlike the agent tab there is no AI path, because these secrets are not an
          agent's to ask about. */}
      <Modal
        open={adding}
        title={S.account.userVault.addTitle}
        onClose={() => setAdding(false)}
        footer={
          <>
            <Button size="sm" onClick={() => setAdding(false)}>
              {S.common.cancel}
            </Button>
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void addEntry()}>
              {S.account.userVault.add}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            size="sm"
            label={S.vault.key}
            required
            hint={S.vault.keyHint}
            error={addErrors.key}
            value={keyInput}
            onChange={(e) => {
              setKeyInput(e.target.value);
              if (addErrors.key || addErrors.value) setAddErrors({});
            }}
            className="font-mono"
            placeholder="OPENAI_API_KEY"
            autoComplete="off"
          />
          <PasswordInput
            size="sm"
            label={S.vault.value}
            required
            error={addErrors.value}
            value={valueInput}
            onChange={(e) => {
              setValueInput(e.target.value);
              if (addErrors.key || addErrors.value) setAddErrors({});
            }}
            className="font-mono"
            autoComplete="off"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy) void addEntry();
            }}
          />
          <Input
            size="sm"
            label={S.account.userVault.noteLabel}
            hint={S.account.userVault.addNoteHint}
            value={addNoteInput}
            maxLength={NOTE_MAX_LENGTH}
            onChange={(e) => setAddNoteInput(e.target.value)}
            placeholder={S.account.userVault.notePlaceholder}
            autoComplete="off"
          />
        </div>
      </Modal>

      {/* Note editor: only the note of that one key is written; its value is kept. */}
      <Modal
        open={noteEditing !== null}
        title={noteEditing !== null ? S.account.userVault.noteTitle(noteEditing) : ""}
        onClose={() => setNoteEditing(null)}
        footer={
          <>
            <Button size="sm" onClick={() => setNoteEditing(null)}>
              {S.common.cancel}
            </Button>
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void saveNote()}>
              {S.common.save}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            size="sm"
            label={S.account.userVault.noteLabel}
            hint={S.account.userVault.noteHint}
            error={noteError ?? undefined}
            value={noteInput}
            maxLength={NOTE_MAX_LENGTH}
            onChange={(e) => {
              setNoteInput(e.target.value);
              if (noteError) setNoteError(null);
            }}
            placeholder={S.account.userVault.notePlaceholder}
            autoComplete="off"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy) void saveNote();
            }}
          />
        </div>
      </Modal>

      {/* Import: the whole pasted object, merged by the server (which is what names the entry
          that fails). A plain textarea and not a field: the paste is JSON with its own layout,
          and no browser control here has a JSON mode. */}
      <Modal
        open={importing}
        title={S.account.userVault.importTitle}
        onClose={() => setImporting(false)}
        footer={
          <>
            <Button size="sm" onClick={() => setImporting(false)}>
              {S.common.cancel}
            </Button>
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void importJson()}>
              {S.account.userVault.importSubmit}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            {S.account.userVault.importHint}
          </p>
          {/* A plain multi-line field rather than a styled textarea: the paste is JSON with its
              own layout, and the mono rung is what the rest of this dialog's key/value text uses. */}
          <Textarea
            label={S.account.userVault.jsonLabel}
            rows={8}
            size="sm"
            mono
            spellCheck={false}
            autoComplete="off"
            invalid={importError !== null}
            value={jsonInput}
            onChange={(e) => {
              setJsonInput(e.target.value);
              setImportError(null);
            }}
            placeholder={S.account.userVault.importPlaceholder}
          />
          {importError && (
            <NoticeStrip tone="attention" className="rounded-md border px-2.5 py-1.5">
              {importError}
            </NoticeStrip>
          )}
        </div>
      </Modal>

      {/* Assign: copies the ticked secrets' values into ONE chosen Agent's own vault. The target is
          picked here because this dialog is account-level and has no current Agent of its own;
          the ticked keys are named (never their values), and the copy semantics are said on the
          card itself. */}
      <Modal
        open={assigning}
        title={S.account.userVault.assign.title}
        onClose={() => setAssigning(false)}
        widthClass="sm:max-w-lg"
        footer={
          <>
            <Button size="sm" onClick={() => setAssigning(false)}>
              {S.common.cancel}
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={busy || !targetProjectId || !targetAgentId || selected.size === 0}
              onClick={() => void confirmAssign()}
            >
              {S.account.userVault.assign.confirm}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            {S.account.userVault.assign.hint}
          </p>

          <div className="space-y-1">
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              {S.account.userVault.assign.selectedKeys(selected.size)}
            </p>
            <p className="font-mono text-xs break-all text-gray-700 dark:text-gray-300">
              {[...selected].join(", ")}
            </p>
          </div>

          {projectsError !== null ? (
            <p className="text-xs text-red-600 dark:text-red-400">{projectsError}</p>
          ) : ownerProjects === null ? (
            <SkeletonList rows={2} />
          ) : ownerProjects.length === 0 ? (
            <SettingsEmpty>{S.account.userVault.assign.noProject}</SettingsEmpty>
          ) : (
            <div className="space-y-3">
              <Select
                label={S.account.userVault.assign.projectLabel}
                size="sm"
                value={targetProjectId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setTargetProjectId(pid);
                  setTargetAgentId("");
                  setAssignError(null);
                  void loadAgentsFor(pid);
                }}
              >
                <option value="">{S.account.userVault.assign.pickProject}</option>
                {ownerProjects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.name || p.projectId}
                  </option>
                ))}
              </Select>
              {targetProjectId !== "" &&
                (agentsError !== null ? (
                  <p className="text-xs text-red-600 dark:text-red-400">{agentsError}</p>
                ) : targetAgents === null ? (
                  <SkeletonList rows={1} />
                ) : targetAgents.length === 0 ? (
                  <SettingsEmpty>{S.account.userVault.assign.noAgent}</SettingsEmpty>
                ) : (
                  <Select
                    label={S.account.userVault.assign.agentLabel}
                    size="sm"
                    value={targetAgentId}
                    onChange={(e) => {
                      setTargetAgentId(e.target.value);
                      setAssignError(null);
                    }}
                  >
                    <option value="">{S.account.userVault.assign.pickAgent}</option>
                    {targetAgents.map((a) => (
                      <option key={a.agentId} value={a.agentId}>
                        {a.name ? `${a.name} (${a.agentId})` : a.agentId}
                      </option>
                    ))}
                  </Select>
                ))}
            </div>
          )}

          {assignError && (
            <NoticeStrip tone="attention" className="rounded-md border px-2.5 py-1.5">
              {assignError}
            </NoticeStrip>
          )}
        </div>
      </Modal>

      {/* Overwrite confirmation: the add modal stays underneath, so cancel returns to the form. */}
      <ConfirmModal
        open={overwriting !== null}
        title={S.account.userVault.overwriteTitle}
        tone="primary"
        confirmLabel={S.common.save}
        cancelLabel={S.common.cancel}
        busy={busy}
        onClose={() => setOverwriting(null)}
        onConfirm={() => void confirmOverwrite()}
        refusal={overwriteRefusal === null ? undefined : S.common.refused(overwriteRefusal)}
      >
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {overwriting !== null ? S.account.userVault.overwriteConfirm(overwriting) : ""}
        </p>
      </ConfirmModal>

      <ConfirmModal
        open={deleting !== null}
        title={S.account.userVault.deleteTitle}
        busy={busy}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmRemove()}
        confirmLabel={S.common.confirm}
        cancelLabel={S.common.cancel}
        refusal={deleteRefusal === null ? undefined : S.common.refused(deleteRefusal)}
      >
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {deleting !== null ? S.account.userVault.deleteConfirm(deleting) : ""}
        </p>
      </ConfirmModal>
    </>
  );
}
