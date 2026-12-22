/**
 * Agent settings page "Skills" tab: the skills installed on this Agent
 * (agent_state/skills/<name>/ — the files are the single source of truth, so the list is
 * re-fetched from the API after every mutation instead of trusting client state). Rows lead
 * with the icon of the plugin the skill came from (the book glyph when it has none), then
 * the name, localized short description and version; uninstall
 * confirms first (deletes the whole directory, local edits included). The "Import skill"
 * modal offers two paths: the recommended chat install (a source field accepting a web
 * page / repo URL / local path / foreign install command — see skill-import-source.ts —
 * whose generated review-then-install prompt can be copied or prefilled into a new chat
 * with this Agent) and a zip upload posted base64 to the archive endpoint (409
 * skill_exists asks before overwriting). Each row can also export the installed directory
 * as a zip that round-trips through that same endpoint. Read and mutate are both
 * member-level, matching the skills routes — no owner gating here.
 *
 * Prompt-injection controls (usePromptInjection): the skills.enabled switch, the
 * {{SKILLS}}-placeholder alert (with legacy-template migration) and the editable
 * skills.prompt section, mirroring the Memory tab.
 */
import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import type { SkillMetadataItem } from "@adelie/server/api";
import {
  Button,
  Card,
  ConfirmModal,
  CopiedStatus,
  CopyCheckGlyph,
  DownloadIcon,
  GlyphIcon,
  HelpFold,
  HiddenFileInput,
  ICONS,
  IconButton,
  Input,
  Modal,
  SettingsEmpty,
  SkeletonList,
  Textarea,
  buttonClass,
  toastSuccess,
  useCopied,
} from "@adelie/ui";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import { S } from "../../lib/strings";
import { apiErrorText } from "../../lib/api-error";
import { toneInk } from "../../lib/tone";
import { useLocale } from "../../state/locale";
import { agentDisplayName, useProject } from "../../state/project";
import { SkillTile } from "../skills/skill-icon-view";
import { localizedShortText } from "../chat/skill-use";
import { useAiBridge } from "../ai-create";
import { downloadArchive } from "./archive-download";
import { skillExportRefusalFor, skillExportRefused } from "./skill-export-refusal";
import type { SkillExportRefusal } from "./skill-export-refusal";
import { buildImportPrompt } from "./skill-import-source";
import { usePromptInjection } from "./prompt-injection-controls";

/** The Button look on the upload `<label>`; the Hooks tab's upload label borrows it. */
export const UPLOAD_LABEL_CLASS = buttonClass("secondary", "sm");

/** Zip pending an overwrite confirmation: the payload to resend with overwrite: true plus the skill name for the confirm copy. */
interface PendingOverwrite {
  dataBase64: string;
  name: string;
}

export function SkillsTab({
  agentId,
  onConfigChanged,
}: {
  agentId: string;
  /** Config writes (toggle / prompt / placeholder insert) happen here directly, so the settings page must refetch its own copy — otherwise a later Prompt-tab save from stale data would silently revert them. */
  onConfigChanged?: () => void;
}) {
  const { openAiChat } = useAiBridge();
  const { locale } = useLocale();
  const { currentProject, agents, reloadAgents } = useProject();
  const projectId = currentProject?.projectId ?? null;
  // Prompt-injection controls (toggle / template alert / prompt editor): member-level like
  // every other mutation on this tab.
  const { applyConfig, toggleCard, alertStrip, promptSection } = usePromptInjection({
    agentId,
    feature: "skills",
    strings: S.skills.injection,
    canEdit: true,
    onConfigChanged,
  });

  const [skills, setSkills] = useState<SkillMetadataItem[] | null>(null);
  // Tab-level error is only the initial list load failure; row/import actions report via toast or inside the modal.
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Skill name pending uninstall confirmation (non-null shows the confirm modal).
  const [removing, setRemoving] = useState<string | null>(null);
  // The words for an uninstall the server refused, drawn inside the confirmation that asked for
  // it (see confirmRemove): retrying is the next thing the person does, and the button is in there.
  const [removeRefusal, setRemoveRefusal] = useState<string | null>(null);
  // The words for an export that did not land, drawn in the row that asked (skill-export-refusal.ts):
  // the row, the skill and the same button are still there, which a six-second toast is not.
  const [exportRefusal, setExportRefusal] = useState<SkillExportRefusal | null>(null);
  // Import modal: the source for the chat-install prompt + upload state travel with the modal.
  const [importOpen, setImportOpen] = useState(false);
  const [source, setSource] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Non-null shows the overwrite confirm (the archive POST answered 409 skill_exists).
  const [overwriting, setOverwriting] = useState<PendingOverwrite | null>(null);
  // The words for an overwrite the server refused, drawn inside that same confirmation: the
  // installed copy is still the old one, so the retry is the next thing the user does.
  const [overwriteRefusal, setOverwriteRefusal] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!projectId || !agentId) return;
    setSkills(null);
    setError(null);
    try {
      // The injection controls' state loads in parallel with the tab's own list.
      const [res, configView] = await Promise.all([
        api.getAgentSkills(projectId, agentId),
        api.getAgentConfig(projectId, agentId),
      ]);
      setSkills(res.skills);
      applyConfig(configView.config);
    } catch (e) {
      setError(apiErrorText(e));
    }
  }, [projectId, agentId, applyConfig]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Display name of this Agent for toasts / confirm copy (falls back to the raw id). */
  const agent = agents.find((a) => a.agentId === agentId);
  const agentName = agent ? agentDisplayName(agent) : agentId;

  /**
   * "Export as zip": the shared archive download (archive-download.ts). A refused one leaves its
   * reason in the row that asked (skill-export-refusal.ts) — the row, the skill and the same
   * button are all still there, so a toast that dismisses itself after six seconds is the one
   * thing that would carry that reason away. Starting an attempt clears the previous sentence:
   * it belonged to the attempt before, not to the skill this one is about.
   */
  const exportSkill = async (name: string) => {
    if (!projectId) return;
    setExportRefusal(null);
    try {
      await downloadArchive(api.agentSkillArchiveUrl(projectId, agentId, name), name);
    } catch (e) {
      setExportRefusal({ skill: name, text: skillExportRefused(name, e) });
    }
  };

  /**
   * A row's uninstall button: opens the confirmation without the previous attempt's reason —
   * that sentence belonged to the attempt before, not to the skill this one is about.
   */
  const askRemove = (name: string) => {
    setRemoving(name);
    setRemoveRefusal(null);
  };

  /**
   * Confirm modal's "Confirm": uninstall, then always re-fetch the list from disk — but close the
   * card only once the uninstall landed. A refused one changes nothing on either side (the skill
   * is still installed), so the card stays open with the server's words in it and the same button
   * retries; closing it as the request left used to carry that reason into a toast that dismisses
   * itself after six seconds and sits above the card.
   */
  const confirmRemove = async () => {
    if (!projectId || removing === null) return;
    setBusy(true);
    try {
      await api.removeAgentSkill(projectId, agentId, removing);
    } catch (e) {
      setRemoveRefusal(apiErrorText(e));
      return;
    } finally {
      setBusy(false);
    }
    toastSuccess(`${S.skills.uninstalledToast(removing, agentName)}${S.agent.takesEffectSuffix}`);
    setRemoving(null);
    await load();
    // The agent card's skill count changed; refresh the list provider too.
    void reloadAgents();
  };

  /** Open the import modal (reset the form and upload state). */
  const openImport = () => {
    setSource("");
    setUploadError(null);
    setOverwriting(null);
    setOverwriteRefusal(null);
    setImportOpen(true);
  };

  // The prompt tailors its lead sentence to the source kind (URL / repo / path / command /
  // reference — see skill-import-source.ts); the preview substitutes a placeholder token
  // until something is entered.
  const trimmedSource = source.trim();
  const chatPrompt = buildImportPrompt(trimmedSource || S.skills.importSourceToken);

  // Copy feedback lives at the button (the shared copy convention): its glyph flips to
  // the check while copied — no toast, and the button label never changes.
  const promptCopy = useCopied();

  /**
   * "Open a new chat" with this Agent: the AI bridge prefills the composer with the generated
   * install prompt (parking typed-but-unsent draft text first) and clears a stale handoff
   * target and skill pre-selection along with it. Disabled without a source, like the copy
   * button — a blank chat would drop the prompt the dialog just built.
   */
  const openChat = () => {
    if (trimmedSource === "") return;
    openAiChat({ agentId, text: buildImportPrompt(trimmedSource) });
  };

  /**
   * POST the zip to the archive endpoint. A 409 skill_exists pops the overwrite confirm
   * (the skill name is read from the server's fixed message tail, pinned by the route
   * tests; `fallbackName` — the picked file's stem — covers a parse miss). Success closes
   * the modal and re-fetches the list.
   */
  const upload = async (dataBase64: string, fallbackName: string, overwrite: boolean) => {
    if (!projectId) return;
    setUploading(true);
    setUploadError(null);
    // A fresh attempt starts without the previous refusal: that sentence belonged to the last one.
    setOverwriteRefusal(null);
    try {
      await api.installAgentSkillArchive(projectId, agentId, {
        dataBase64,
        ...(overwrite ? { overwrite: true } : {}),
      });
      setOverwriting(null);
      setOverwriteRefusal(null);
      setImportOpen(false);
      toastSuccess(`${S.skills.importDoneToast}${S.agent.takesEffectSuffix}`);
      await load();
      // The agent card's skill count changed; refresh the list provider too.
      void reloadAgents();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.code === "skill_exists") {
        const name = /:\s*([A-Za-z0-9_-]+)$/.exec(e.message)?.[1] ?? fallbackName;
        setOverwriting({ dataBase64, name });
      } else if (overwrite) {
        // The confirmation that asked stays open with the server's words inside it: the
        // installed skill is still the old one, so retrying is the same button. Closing it
        // and dropping the sentence under the import modal put the reason behind the card.
        setOverwriteRefusal(apiErrorText(e));
      } else {
        setOverwriting(null);
        setUploadError(apiErrorText(e));
      }
    } finally {
      setUploading(false);
    }
  };

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    const fallbackName = file.name.replace(/\.zip$/i, "");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      void upload(dataUrl.slice(dataUrl.indexOf(",") + 1), fallbackName, false); // strip the data:...;base64, prefix
    };
    reader.onerror = () => setUploadError(S.common.unknownError);
    reader.readAsDataURL(file);
  };

  /** Metadata: the installed copy's version (`YYYY.MM.DD.N`, or the legacy `YYYY-MM-DD.N` on a copy installed before that spelling; empty when the frontmatter carries none), shown bare like the library card. */
  const metaLine = (skill: SkillMetadataItem): string => skill.version;

  if (!projectId) return null;

  return (
    <div className="space-y-4">
      {/* Tab-level description: no title in the panel to anchor a "?" to (see help-fold.tsx). */}
      <HelpFold label={S.agent.tabSkills}>{S.skills.agentTabDesc}</HelpFold>

      {toggleCard}
      {alertStrip}

      {/* Import entry point at the head of the installed list, right-aligned — the admin users
          page puts its create action in the same slot above its table. It renders in every list
          state (loading, empty, populated) so the action never shifts and the dashed empty block
          keeps a header instead of standing alone; the modal carries both install paths. */}
      <div className="flex justify-end">
        <Button size="sm" variant="primary" disabled={skills === null} onClick={openImport}>
          {S.skills.importSkill}
        </Button>
      </div>

      {skills === null ? (
        <SkeletonList rows={4} />
      ) : skills.length === 0 ? (
        <SettingsEmpty>{S.skills.agentTabEmpty}</SettingsEmpty>
      ) : (
        <Card padding="none">
          {skills.map((skill) => {
            // One refusal, one row: an attempt supersedes the reason of the attempt before it.
            const refusal = skillExportRefusalFor(exportRefusal, skill.name);
            return (
              // The row is a column so a refused export can put its reason under the line that
              // asked for it, without pushing any other row sideways.
              <div
                key={skill.name}
                className="border-b border-gray-100 last:border-b-0 dark:border-gray-800/60"
              >
                <div className="flex items-center gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-gray-800/40">
                  <SkillTile icon={skill.icon} name={skill.name} size={36} glyph={20} />
                  <div className="min-w-0 flex-1">
                    <span
                      className="block truncate font-mono text-[length:var(--ui-text-code-size)] font-semibold"
                      data-tooltip={skill.name}
                      data-tooltip-content="code"
                    >
                      {skill.name}
                    </span>
                    {/* Short description truncates to one line (full description goes into title for hover reading). */}
                    <p
                      className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400"
                      data-tooltip={skill.description}
                      data-tooltip-content="text"
                      data-tooltip-extra={skill.description !== localizedShortText(locale, skill)}
                    >
                      {localizedShortText(locale, skill)}
                    </p>
                  </div>
                  {metaLine(skill) !== "" && (
                    <span
                      className="hidden shrink-0 text-xs text-gray-400 sm:block dark:text-gray-500"
                      data-tooltip={metaLine(skill)}
                    >
                      {metaLine(skill)}
                    </span>
                  )}
                  {/* Icon-only row actions (same affordance as the agents page cards: neutral
                      bordered icon for export, danger variant with red text/hover for delete);
                      the tooltip + aria-label carry the wording. */}
                  <IconButton
                    label={`${S.skills.exportSkill} ${skill.name}`}
                    title={S.skills.exportSkill}
                    disabled={busy}
                    onClick={() => void exportSkill(skill.name)}
                  >
                    <DownloadIcon size={14} className="text-gray-600 dark:text-gray-300" />
                  </IconButton>
                  <IconButton
                    variant="danger"
                    label={`${S.skills.uninstall} ${skill.name}`}
                    title={S.skills.uninstall}
                    disabled={busy}
                    onClick={() => askRemove(skill.name)}
                  >
                    <GlyphIcon d={ICONS.trash} size={14} />
                  </IconButton>
                </div>
                {/* An export that did not land: this row still holds the button that retries it,
                    so the reason sits under it rather than in a notification that dismisses
                    itself (skill-export-refusal.ts). */}
                {refusal !== undefined && (
                  <p
                    role="alert"
                    data-testid="export-refusal"
                    data-tooltip={refusal}
                    data-tooltip-content="text"
                    className={`px-3 pb-2.5 line-clamp-2 break-words text-xs ${toneInk.danger}`}
                  >
                    {refusal}
                  </p>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {promptSection}

      {/* Import modal: recommended chat install on top, zip upload below. */}
      <Modal
        open={importOpen}
        title={S.skills.importSkill}
        onClose={() => setImportOpen(false)}
        widthClass="sm:max-w-lg"
      >
        <div className="space-y-4">
          <section>
            <p className="text-sm font-medium">{S.skills.importChatTitle}</p>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {S.skills.importChatWhy}
            </p>
            <div className="mt-2.5 space-y-3">
              <Input
                size="sm"
                label={S.skills.importSourceLabel}
                hint={S.skills.importSourceHint}
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder={S.skills.importSourcePlaceholder}
                autoComplete="off"
              />
              <Textarea
                label={S.skills.importPromptLabel}
                size="sm"
                rows={5}
                readOnly
                value={chatPrompt}
                className="text-gray-600 dark:text-gray-300"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={trimmedSource === ""}
                  onClick={() => promptCopy.flash(buildImportPrompt(trimmedSource))}
                >
                  <CopyCheckGlyph copied={promptCopy.copied} size={12} />
                  {S.skills.importCopyPrompt}
                </Button>
                <CopiedStatus copied={promptCopy.copied} />
                <Button
                  size="sm"
                  variant="primary"
                  disabled={trimmedSource === ""}
                  onClick={openChat}
                >
                  {S.skills.importOpenChat}
                </Button>
              </div>
            </div>
          </section>

          <section className="border-t border-gray-200 pt-4 dark:border-gray-800">
            <p className="text-sm font-medium">{S.skills.importUploadTitle}</p>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {S.skills.importUploadDesc}
            </p>
            <label
              className={`${UPLOAD_LABEL_CLASS} mt-2.5 ${uploading ? "pointer-events-none opacity-60" : ""}`}
            >
              <HiddenFileInput accept=".zip" disabled={uploading} onChange={onPickFile} />
              {uploading ? S.skills.importUploading : S.skills.importUploadAction}
            </label>
            {uploadError && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{uploadError}</p>
            )}
          </section>
        </div>
      </Modal>

      {/* Overwrite confirmation: the import modal stays underneath, so cancel returns to it; confirm resends the same zip with overwrite: true. A refused overwrite keeps this card — and the server's words inside it — open. */}
      <ConfirmModal
        open={overwriting !== null}
        title={S.skills.importOverwriteTitle}
        confirmLabel={S.skills.importOverwriteAction}
        cancelLabel={S.common.cancel}
        busy={uploading}
        onClose={() => {
          setOverwriting(null);
          setOverwriteRefusal(null);
        }}
        onConfirm={() => {
          if (overwriting !== null) void upload(overwriting.dataBase64, overwriting.name, true);
        }}
        refusal={overwriteRefusal === null ? undefined : S.common.refused(overwriteRefusal)}
      >
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {overwriting !== null ? S.skills.importOverwriteBody(overwriting.name) : ""}
        </p>
      </ConfirmModal>

      {/* Uninstall confirmation (shared ConfirmModal, same copy as the skill library page). */}
      <ConfirmModal
        open={removing !== null}
        title={removing !== null ? S.skills.uninstallConfirmTitle(removing) : ""}
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={() => void confirmRemove()}
        confirmLabel={S.common.confirm}
        cancelLabel={S.common.cancel}
        refusal={removeRefusal === null ? undefined : S.common.refused(removeRefusal)}
      >
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {removing !== null ? S.skills.uninstallConfirmBody(removing, agentName) : ""}
        </p>
      </ConfirmModal>

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
