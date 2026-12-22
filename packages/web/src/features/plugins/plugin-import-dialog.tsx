/**
 * The plugin library's two import actions — a local zip upload and a remote download — with the
 * Modal and the overwrite confirmation they need, kept out of plugins-page.tsx so the page
 * keeps describing the library rather than the dialogs.
 *
 * Both are the same import twice: one carries the archive in the request, the other a URL the
 * server fetches, and everything after the POST is shared — a 409 `plugin_exists` opens the
 * overwrite confirmation, whose confirm resends THAT request with `overwrite: true` (so the
 * user never picks the file twice, nor retypes the name), and any other failure keeps its
 * sentence inside the dialog that asked, under the source field it names (see
 * ImportRefusalLine and plugin-import-refusal.ts). A REFUSED OVERWRITE KEEPS THE CONFIRMATION
 * OPEN WITH ITS REASON INSIDE IT: the dialog is behind the mask while the confirmation is up
 * and the plugin on disk is still the old one, so closing the confirmation over a refusal put
 * the sentence where the reader could not see it. The confirmation's own `refusal` slot carries
 * it instead, and the same button retries. A pick the dialog refuses on its own — over
 * the zip ceiling, or a file the browser cannot read — lands in that same line, under the
 * picker, because it never became a request and nothing else would say why (pluginPickRefusal).
 * The library list and the directory line are re-read on success, which is how the new card
 * appears.
 *
 * Each dialog carries the same optional name field, for the one case the archive cannot answer
 * itself: plugin.json at the very root of the zip has no directory to take a name from. Left
 * empty — the normal case — nothing is sent, and the server names the plugin after the
 * directory inside the archive that carries plugin.json. The field is held to the server's own
 * name rule while it is typed, so a name the route would answer 400 for cannot reach the
 * submit button.
 *
 * The rules (see PluginRules) sit behind one link at the foot of each dialog instead of opening
 * under it: two numbered lists of prose, one about what an import takes and one about what a
 * plugin has to be, are reference material for whoever is about to publish one — not something
 * to read every time a plugin is installed, and as a panel it pushed the fields and the confirm
 * button off the screen. The link keeps them one click away, in the same two blocks.
 *
 * Admin-only by the server's own rule: the plugin directory is a server-level resource shared
 * by every Project, so a member cannot write into it — the caller (plugins-page) renders this
 * component only for an admin, and the routes answer 403 `admin_required` regardless.
 */
import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  Button,
  ConfirmModal,
  GlyphIcon,
  HiddenFileInput,
  ICONS,
  ICON_SIZE,
  Input,
  Modal,
  toastError,
  toastSuccess,
} from "@adelie/ui";
import * as api from "../../api/endpoints";
import { S } from "../../lib/strings";
import { toneInk } from "../../lib/tone";
import { UPLOAD_LABEL_CLASS } from "../agents/skills-tab";
import {
  pluginNameBody,
  pluginNameFromUrl,
  pluginNameInvalid,
  pluginPickRefusal,
  pluginZipTooLarge,
} from "./plugin-import";
import { importFailure } from "./plugin-import-refusal";

/**
 * One import request, in the shape the retry needs: repeatable exactly as it was sent, `name`
 * included — the confirmation resends it, so what the user typed goes out once and once only.
 * Two variants because the two flows carry different things — the uploaded bytes cannot be
 * recovered from anywhere else once the POST is gone, while a download re-fetches from its URL.
 * `name` is empty whenever the user left the field alone; pluginNameBody is what decides
 * whether it travels.
 */
type ImportRequest =
  | { source: "upload"; dataBase64: string; name: string }
  | { source: "download"; url: string; name: string };

/** An import that answered 409 `plugin_exists`: its request, plus the plugin name the overwrite confirmation's copy names. */
type PendingOverwrite = ImportRequest & { pluginName: string };

/** Which import is in flight; the header label and the dialog's confirm button both read it. */
type Busy = "upload" | "download" | null;

/** A picked zip already read into the request body, with the names the flow needs: the file as the user sees it, and the stem a nameless import falls back to. */
interface PickedArchive {
  dataBase64: string;
  fileName: string;
  stem: string;
}

/**
 * The plugin rules, the same two numbered blocks at the foot of both dialogs: what an import
 * takes (importRules), then what a plugin has to be (authoringRules). Read from the strings
 * rather than written into the JSX, so they follow the locale like every other line on this
 * surface.
 *
 * The import list is ORDERED because its last two entries are a precedence rather than a set of
 * facts: the plugin name is typed name first, then the name the source carries, then the
 * archive's own layout — and a GitHub REPOSITORY url is a source that carries the repository's
 * name, which is how a plugin can install under a name nobody asked for. That is the rule this
 * panel exists to put in front of the reader, at the moment they are about to name the thing.
 *
 * The authoring list is here for the same reason the panel is not in any one plugin repository:
 * a plugin outlives the repository it was published in, and the rules it states — no account
 * details, no credentials inside a plugin — are the ones its own author breaks, while looking at
 * this surface rather than at that repository's README.
 *
 * Exported for its own test (test/plugin-import-rules.test.ts): the dialogs around it render
 * through a portal and cannot be mounted in the suite's node environment, while this panel can.
 */
export function PluginRules() {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50/60 p-3 dark:border-gray-800 dark:bg-gray-900/40">
      <RuleList title={S.plugins.importRulesTitle} rules={S.plugins.importRules} />
      <RuleList title={S.plugins.authoringRulesTitle} rules={S.plugins.authoringRules} />
    </div>
  );
}

/** One titled numbered list of the panel above. */
function RuleList({ title, rules }: { title: string; rules: readonly string[] }) {
  return (
    <div className="mt-3 first:mt-0">
      <p className="text-xs font-medium text-gray-700 dark:text-gray-300">{title}</p>
      <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The same rules in a dialog of their own, opened by the link at the foot of each import dialog.
 * The body is the shared PluginRules panel verbatim, so the two surfaces cannot drift; only the
 * frame around it is new.
 */
function PluginRulesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      title={S.plugins.rulesTitle}
      onClose={onClose}
      widthClass="sm:max-w-lg"
      footer={
        <Button size="sm" onClick={onClose}>
          {S.common.close}
        </Button>
      }
    >
      <PluginRules />
    </Modal>
  );
}

/**
 * One refused import's sentence, drawn under the source field of the dialog that asked.
 *
 * The same line every refusal slot in the app draws (7.19's family): an alert to a screen
 * reader, the danger tone, two lines with the whole text on hover — a long upstream sentence
 * (a registry error, a 403 from the hosting site) must not be able to heighten the dialog past
 * the fields and buttons, and it is still all there for whoever needs it.
 */
function ImportRefusalLine({ text }: { text: string }) {
  return (
    <p
      role="alert"
      data-tooltip={text}
      data-tooltip-content="text"
      className={`line-clamp-2 break-words text-xs ${toneInk.danger}`}
    >
      {text}
    </p>
  );
}

/** The opener: a text button where the panel used to sit, so the rules stay at the same foot. */
function RulesLink({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="link"
      size="xs"
      leading={<GlyphIcon d={ICONS.helpCircle} size={ICON_SIZE.inlineGlyph} />}
      onClick={onClick}
    >
      {S.plugins.rulesLink}
    </Button>
  );
}

export function PluginImportActions({
  onImported,
}: {
  /** Called once an import landed and was toasted: re-read the library listing and the directory line, so the new plugin's card is on screen. */
  onImported: () => Promise<void> | void;
}) {
  const [busy, setBusy] = useState<Busy>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  // The picked archive is held rather than posted from the picker's own callback: the dialog
  // collects the file and the name together, and the confirm sends both in one request.
  const [picked, setPicked] = useState<PickedArchive | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [downloadName, setDownloadName] = useState("");
  // The 409 confirmation, and the only state both flows share.
  const [pending, setPending] = useState<PendingOverwrite | null>(null);
  /**
   * The server's words for an overwrite this confirmation asked for and was refused. Drawn
   * inside the confirmation (its `refusal` slot), which stays open until the next attempt: the
   * dialog underneath still holds the file or the address, and the retry is the same button.
   */
  const [overwriteRefusal, setOverwriteRefusal] = useState<string | null>(null);
  /**
   * The words of a refused import, under the source field of the dialog that asked — keyed by
   * that dialog, so a sentence can never surface under the wrong one.
   */
  const [refusal, setRefusal] = useState<{ source: "upload" | "download"; text: string } | null>(
    null,
  );
  // The rules dialog is shared by both import dialogs: they describe one plugin shape, so a
  // single open flag keeps the two from stacking two copies of the same prose.
  const [rulesOpen, setRulesOpen] = useState(false);

  // Where a refusal goes is decided when the answer comes back, not when the request left:
  // Cancel stays live during an import, so the dialog may be gone by then (importFailure).
  const uploadOpenRef = useRef(uploadOpen);
  uploadOpenRef.current = uploadOpen;
  const downloadOpenRef = useRef(downloadOpen);
  downloadOpenRef.current = downloadOpen;

  const uploadNameInvalid = pluginNameInvalid(uploadName);
  const downloadNameInvalid = pluginNameInvalid(downloadName);

  /** Success path, shared by both flows: close what was open, toast, re-read the library. */
  const imported = async (name: string) => {
    setPending(null);
    setOverwriteRefusal(null);
    setRefusal(null);
    setUploadOpen(false);
    setPicked(null);
    setUploadName("");
    setDownloadOpen(false);
    setUrl("");
    setDownloadName("");
    toastSuccess(S.plugins.importDoneToast(name));
    await onImported();
  };

  /**
   * Closing the upload dialog drops what was picked with it — unlike the download dialog's URL,
   * which survives a cancel (it is one pasted string the user would have to find again), the
   * archive is a base64 body held in memory, and a dialog opened to start over has no use for it.
   * A refusal goes with it for the same reason: it described that archive.
   */
  const closeUpload = () => {
    setUploadOpen(false);
    setPicked(null);
    setUploadName("");
    setRefusal(null);
  };

  /** Opens the download dialog without the previous attempt's reason: that one is answered. */
  const openDownload = () => {
    setRefusal(null);
    setDownloadOpen(true);
  };

  const closeDownload = () => {
    setDownloadOpen(false);
    setRefusal(null);
  };

  /**
   * A 409 lands in the overwrite confirmation — it is a question, not a failure — and every
   * other refusal keeps its sentence in the dialog that asked, where the source field it names
   * and the button that retries it both still are (importFailure decides which of the three).
   */
  const failed = (e: unknown, request: ImportRequest, fallbackName: string, overwrite: boolean) => {
    const opened = request.source === "upload" ? uploadOpenRef : downloadOpenRef;
    const outcome = importFailure(e, fallbackName, opened.current);
    if (outcome.kind === "ask") {
      setRefusal(null);
      setPending({ ...request, pluginName: outcome.pluginName });
      return;
    }
    if (overwrite) {
      // The confirmation that asked stays open with the reason inside it: the plugin on disk is
      // still the old one, and the sentence would otherwise land in the dialog behind the mask.
      setRefusal(null);
      setOverwriteRefusal(outcome.text);
      return;
    }
    setPending(null);
    if (outcome.kind === "field") {
      setRefusal({ source: request.source, text: outcome.text });
      return;
    }
    setRefusal(null);
    toastError(outcome.text);
  };

  /** POST the archive body; `overwrite` only ever set by the confirmation's retry. */
  const upload = async (
    dataBase64: string,
    name: string,
    fallbackName: string,
    overwrite: boolean,
  ) => {
    // The sentence the last attempt left described the last attempt: this one replaces it.
    setRefusal(null);
    setOverwriteRefusal(null);
    setBusy("upload");
    try {
      const res = await api.importPluginArchive({
        dataBase64,
        // Absent, not empty, when the field was left alone: see pluginNameBody.
        ...pluginNameBody(name),
        ...(overwrite ? { overwrite: true } : {}),
      });
      await imported(res.plugin.name);
    } catch (e) {
      failed(e, { source: "upload", dataBase64, name }, fallbackName, overwrite);
    } finally {
      setBusy(null);
    }
  };

  /** POST the URL; the server derives the name from it (and `subdir` from a tree URL). */
  const download = async (target: string, name: string, overwrite: boolean) => {
    // Same as the upload above: this attempt is what the dialog will be asked about.
    setRefusal(null);
    setOverwriteRefusal(null);
    setBusy("download");
    try {
      const res = await api.importPluginFromUrl({
        url: target,
        ...pluginNameBody(name),
        ...(overwrite ? { overwrite: true } : {}),
      });
      await imported(res.plugin.name);
    } catch (e) {
      failed(e, { source: "download", url: target, name }, pluginNameFromUrl(target), overwrite);
    } finally {
      setBusy(null);
    }
  };

  /**
   * A zip this dialog refused on its own, before anything was sent (pluginPickRefusal): the pick
   * goes with the sentence, so the line is never drawn over an archive it was not about — once it
   * is under the picker, no file is named and picking another one is the retry (which clears it).
   */
  const refusePick = (cause: "too_large" | "unreadable") => {
    setPicked(null);
    setRefusal({ source: "upload", text: pluginPickRefusal(cause) });
  };

  /**
   * Read the picked zip now, post it later: the dialog's confirm is what sends it, so the name
   * gets its say first. The fallback name is the picked file's stem, used only if the server's
   * 409 message does not name the plugin (see pluginNameFromError).
   */
  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Clear the picker's value so picking the SAME file again after a refusal still fires a
    // change event (the Skills tab's import does the same, for the same reason).
    e.target.value = "";
    if (!file) return;
    // Picking is a new attempt: the sentence on screen was about the file before this one.
    setRefusal(null);
    // Refused before reading: see pluginZipTooLarge. The reason stays beside the picker rather
    // than leaving with a toast — the picker names no file, and nothing beside it would say why.
    if (pluginZipTooLarge(file.size)) {
      refusePick("too_large");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      // Strip the `data:…;base64,` prefix the FileReader adds.
      setPicked({
        dataBase64: dataUrl.slice(dataUrl.indexOf(",") + 1),
        fileName: file.name,
        stem: file.name.replace(/\.zip$/i, ""),
      });
    };
    // Same slot as the size refusal: the browser could not read what was picked, and the dialog
    // is where the picker is.
    reader.onerror = () => refusePick("unreadable");
    reader.readAsDataURL(file);
  };

  const submitUpload = () => {
    if (picked === null) return;
    void upload(picked.dataBase64, uploadName, picked.stem, false);
  };

  const confirmOverwrite = () => {
    if (pending === null) return;
    if (pending.source === "upload") {
      void upload(pending.dataBase64, pending.name, pending.pluginName, true);
    } else {
      void download(pending.url, pending.name, true);
    }
  };

  return (
    <>
      {/* Right-aligned in the title row, next to the page title. Each action opens its own
          dialog (both are a source plus the optional name), and both are disabled while either
          import runs, since one import at a time is what the confirmation's single pending slot
          can carry. */}
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Button
          size="sm"
          disabled={busy !== null}
          onClick={() => {
            setRefusal(null);
            setUploadOpen(true);
          }}
        >
          {busy === "upload" ? S.plugins.importUploading : S.plugins.importUpload}
        </Button>
        <Button size="sm" variant="primary" disabled={busy !== null} onClick={openDownload}>
          {busy === "download" ? S.plugins.importDownloading : S.plugins.importDownload}
        </Button>
      </div>

      {/* Local zip upload: the picker, and the name field that only matters when plugin.json
          sits at the archive's root. */}
      <Modal
        open={uploadOpen}
        title={S.plugins.importUpload}
        onClose={closeUpload}
        widthClass="sm:max-w-lg"
        footer={
          <>
            <Button size="sm" onClick={closeUpload}>
              {S.common.cancel}
            </Button>
            {/* Disabled until a file is picked, and while the typed name breaks the server's
                own rule (the field carries the message that says so). */}
            <Button
              size="sm"
              variant="primary"
              disabled={busy !== null || picked === null || uploadNameInvalid}
              onClick={submitUpload}
            >
              {busy === "upload" ? S.plugins.importUploading : S.plugins.uploadAction}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-gray-500 dark:text-gray-400">{S.plugins.uploadDesc}</p>
          <div className="flex items-center gap-2">
            <label
              className={`${UPLOAD_LABEL_CLASS} ${busy !== null ? "pointer-events-none opacity-60" : ""}`}
            >
              <HiddenFileInput accept=".zip" disabled={busy !== null} onChange={onPickFile} />
              {S.plugins.uploadPickFile}
            </label>
            {/* Which file the next confirm will send: without it, picking one shows nothing. */}
            {picked !== null && (
              <span className="truncate text-xs text-gray-500 dark:text-gray-400">
                {S.plugins.uploadPicked(picked.fileName)}
              </span>
            )}
          </div>
          {/* Under the archive it was about: a refused upload wrote nothing, so the file and the
              name above are still exactly what the next press will send. */}
          {refusal?.source === "upload" && <ImportRefusalLine text={refusal.text} />}
          <Input
            size="sm"
            label={S.plugins.pluginNameLabel}
            hint={S.plugins.pluginNameHint}
            placeholder={S.plugins.pluginNamePlaceholder}
            value={uploadName}
            onChange={(e) => {
              setUploadName(e.target.value);
              setRefusal(null);
            }}
            error={uploadNameInvalid ? S.plugins.pluginNameInvalid : undefined}
            autoComplete="off"
          />
          <RulesLink onClick={() => setRulesOpen(true)} />
        </div>
      </Modal>

      <Modal
        open={downloadOpen}
        title={S.plugins.downloadTitle}
        onClose={closeDownload}
        widthClass="sm:max-w-lg"
        footer={
          <>
            {/* Cancel stays live while the download runs (as in the Skills tab's import
                modal): the request is already on its way, and it still reports itself — a
                success through the toast and the refreshed list, a 409 through the overwrite
                confirmation, which is a dialog of its own. */}
            <Button size="sm" onClick={closeDownload}>
              {S.common.cancel}
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={busy !== null || url.trim() === "" || downloadNameInvalid}
              onClick={() => void download(url.trim(), downloadName, false)}
            >
              {busy === "download" ? S.plugins.importDownloading : S.plugins.downloadAction}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-gray-500 dark:text-gray-400">{S.plugins.downloadDesc}</p>
          <Input
            size="sm"
            label={S.plugins.downloadUrlLabel}
            hint={S.plugins.downloadUrlHint}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setRefusal(null);
            }}
            placeholder={S.plugins.downloadUrlPlaceholder}
            autoComplete="off"
            autoFocus
          />
          {/* Under the address it names: a refused download wrote nothing, so the URL and the
              name above are still exactly what the next press will send. */}
          {refusal?.source === "download" && <ImportRefusalLine text={refusal.text} />}
          <Input
            size="sm"
            label={S.plugins.pluginNameLabel}
            hint={S.plugins.pluginNameHint}
            placeholder={S.plugins.pluginNamePlaceholder}
            value={downloadName}
            onChange={(e) => {
              setDownloadName(e.target.value);
              setRefusal(null);
            }}
            error={downloadNameInvalid ? S.plugins.pluginNameInvalid : undefined}
            autoComplete="off"
          />
          <RulesLink onClick={() => setRulesOpen(true)} />
        </div>
      </Modal>

      {/* The rules, one click from either dialog's foot. Above the overwrite confirmation in the
          DOM, because it is opened from a dialog that is still on screen and closes with ESC
          before that one does. */}
      <PluginRulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {/* Overwrite confirmation: the dialog that asked stays underneath (its Cancel returns to
          it, file and name both intact), and confirm resends the same request with
          overwrite: true. A refused overwrite keeps this card — and the server's words inside
          it — open, with the retry on the same button. */}
      {pending !== null && (
        <ConfirmModal
          open
          title={S.plugins.importOverwriteTitle}
          tone="primary"
          confirmLabel={S.plugins.importOverwriteAction}
          cancelLabel={S.common.cancel}
          busy={busy !== null}
          onClose={() => {
            setPending(null);
            setOverwriteRefusal(null);
          }}
          onConfirm={confirmOverwrite}
          refusal={overwriteRefusal === null ? undefined : S.common.refused(overwriteRefusal)}
        >
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {S.plugins.importOverwriteBody(pending.pluginName)}
          </p>
        </ConfirmModal>
      )}
    </>
  );
}
