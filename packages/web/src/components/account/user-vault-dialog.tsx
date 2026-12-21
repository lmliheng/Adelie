/**
 * The user-level vault dialog, opened from the account menu (bottom-left avatar) — the
 * signed-in account's OWN secrets (`<root>/users/<userId>/.vault.toml`), one scope above the
 * per-Agent vault on the Agent settings page.
 *
 * Same shape as the Agent vault tab's table (key, masked value, delete + Add), plus the one
 * thing this table has and that one does not: a whole JSON object can be pasted in at once.
 * Every write is whole-table replace through PUT except the import, which merges — the same
 * semantics the server has, so the dialog never has to explain a second set of rules: an Add
 * keeps the other rows (they are resent by key name, values never come back to the browser), a
 * Delete drops one row, an Import merges the pasted object.
 *
 * Mounted outside the menu that opens it (the panel's children unmount when the menu closes);
 * the account menu's own row closes the menu as it opens this.
 */
import { useCallback, useEffect, useState } from "react";
import type { VaultEntryInfo, VaultUpdateRequest } from "@adelie/server/api";
import {
  Button,
  ConfirmModal,
  Input,
  Modal,
  NoticeStrip,
  PasswordInput,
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

  const load = useCallback(async () => {
    setEntries(null);
    setError(null);
    try {
      setEntries((await api.getUserVault()).entries);
    } catch (e) {
      setError(apiErrorText(e));
    }
  }, []);

  // Reloaded on every open: this table can also be changed from another tab, and the dialog is
  // cheap to fill (one request) compared with showing a stale key list.
  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  /** Persist a change immediately (add / delete): returns an error message, or null on success. */
  const persist = async (body: VaultUpdateRequest): Promise<string | null> => {
    setBusy(true);
    try {
      const res = await api.putUserVault(body);
      setEntries(res.entries);
      toastSuccess(S.common.saved);
      return null;
    } catch (e) {
      return apiErrorText(e);
    } finally {
      setBusy(false);
    }
  };

  /** Keep existing keys (resending only the key name = keep the original value), excluding excludeKey. */
  const keepEntries = (excludeKey?: string) =>
    (entries ?? [])
      .filter((e) => e.key !== excludeKey)
      .map((e): VaultUpdateRequest["entries"][number] => ({ key: e.key }));

  const openAdd = () => {
    setKeyInput("");
    setValueInput("");
    setAddErrors({});
    setAdding(true);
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
    const err = await persist({ entries: [...keepEntries(key), { key, value: valueInput }] });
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
      entries: [...keepEntries(overwriting), { key: overwriting, value: valueInput }],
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

  const importJson = async () => {
    if (!jsonInput.trim()) {
      setImportError(S.common.requiredField);
      return;
    }
    setImportError(null);
    setBusy(true);
    try {
      const res = await api.importUserVault({ json: jsonInput });
      setEntries(res.entries);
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

          {entries === null ? (
            <SkeletonList rows={3} />
          ) : entries.length === 0 ? (
            <SettingsEmpty>{S.account.userVault.empty}</SettingsEmpty>
          ) : (
            <div className="overflow-x-auto overflow-y-clip rounded-md border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/80 text-xs text-gray-500 dark:border-gray-800 dark:bg-gray-900">
                    <th className="px-3 py-2.5">{S.vault.key}</th>
                    <th className="px-3 py-2.5">{S.vault.valueMasked}</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr
                      key={entry.key}
                      className="border-b border-gray-100 transition-colors duration-150 last:border-b-0 hover:bg-gray-50 dark:border-gray-800/60 dark:hover:bg-gray-800/40"
                    >
                      <td className="px-3 py-2 font-mono text-xs">{entry.key}</td>
                      <td className="px-3 py-2 font-mono text-xs text-gray-500 dark:text-gray-400">
                        {entry.valueMasked}
                      </td>
                      <td className="px-3 py-2 text-right">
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

          {entries !== null && (
            <div className="flex items-center gap-2">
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
            </div>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
      </Modal>

      {/* Add: one key + value at a time. A value typed here never leaves the vault — unlike the
          agent tab there is no AI path, because these secrets are not an agent's to ask about. */}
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
