/**
 * Importing a theme, from the appearance page: ONE dialog with two sources, because a theme is one
 * small JSON file either way.
 *
 * The plugin library needs two dialogs and two name fields — a plugin archive carries a directory
 * layout, and its name may have to be typed. A theme answers all of that itself: the file says what
 * it is called, and the server writes it under that name (`<id>.json`), so the only question left
 * is where the bytes come from. That is a two-way switch, and everything after it is shared — one
 * body, one confirm button, one overwrite confirmation, one success path — which is what keeps the
 * dialog from being two nearly identical ones. It is also why the note under the picker offers ONE
 * import entry rather than one per source: which way the bytes come is the dialog's question, not a
 * third button on the page.
 *
 * Both flows are the same import twice, as in the plugin dialogs: one carries the file in the
 * request, the other a URL the server fetches, and a 409 `theme_exists` opens the overwrite
 * confirmation whose confirm resends THAT request with `overwrite: true` (so the user never picks
 * the file twice), while any other failure is kept in the dialog's own body — the file or the
 * address is still there, the confirm button still sends it, and the reason belongs beside them
 * rather than in a notification that dismisses itself over an open dialog. The one exception is a
 * refused OVERWRITE: the confirmation that asked stays open with the reason in its own `refusal`
 * slot, because the dialog underneath is masked and the retry is the confirmation's own button —
 * the theme on disk is still the old one. The same holds for a pick that never becomes a request
 * (past the size cap, or unreadable): the sentence says why the picker took nothing, and a toast
 * over the dialog left nothing behind it. The list is re-read on success, which is how the new
 * theme appears in the picker above.
 *
 * Admin-only by the server's own rule — the themes directory is installation-level, and every
 * browser that signs in on this machine is painted by it — so the caller (the appearance section)
 * renders the entry only for an admin, and both routes answer 403 `admin_required` regardless.
 */
import { useState } from "react";
import type { ChangeEvent } from "react";
import {
  Button,
  ConfirmModal,
  HiddenFileInput,
  Input,
  Modal,
  NoticeStrip,
  Segmented,
  toastSuccess,
} from "@adelie/ui";
import * as api from "../../api/endpoints";
import { S } from "../../lib/strings";
import { useLocale } from "../../state/locale";
import { localizedText } from "../chat/skill-use";
import { UPLOAD_LABEL_CLASS } from "../agents/skills-tab";
import { themeFileTooLarge, themeImportRefusal, pickedFileRefusal } from "./theme-import";

/** Which way the file arrives: picked here, or fetched by the server from an address. */
type Source = "upload" | "download";

/**
 * One import request, in the shape the overwrite retry needs: repeatable exactly as it was sent.
 * Two variants for the plugin dialogs' reason — the uploaded bytes cannot be recovered once the
 * POST is gone, while a download re-fetches from its URL.
 */
type ImportRequest = { source: "upload"; dataBase64: string } | { source: "download"; url: string };

/** A picked file already read into the request body, with the name the user sees. */
interface PickedFile {
  dataBase64: string;
  fileName: string;
}

export function ThemeImportActions({
  onImported,
}: {
  /** Called once an import landed and was toasted: re-read the list, so the new theme is in the picker. */
  onImported: () => Promise<void> | void;
}) {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<Source>("upload");
  const [busy, setBusy] = useState(false);
  // The picked file is held rather than posted from the picker's own callback: the confirm is what
  // sends it, and closing the dialog drops it (a base64 body held in memory has no second use).
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [url, setUrl] = useState("");
  // The 409 confirmation, the only state the two flows share.
  const [pending, setPending] = useState<ImportRequest | null>(null);
  /**
   * The last attempt's refusal, kept in the dialog's body. It belongs to what the reader did last —
   * a picked file (an import that was sent, or a pick the browser would not even read), or an
   * address — so opening the dialog, closing it, switching the source, picking another file and
   * the next attempt each clear it: a sentence about the file must not sit beside a URL.
   */
  const [refusal, setRefusal] = useState<string | null>(null);
  /**
   * The server's words for an overwrite this confirmation asked for and was refused, drawn inside
   * the confirmation (its `refusal` slot), which stays open until the next attempt: the dialog
   * underneath is masked and the theme on disk is still the old one.
   */
  const [overwriteRefusal, setOverwriteRefusal] = useState<string | null>(null);

  const close = () => {
    setOpen(false);
    setPicked(null);
    setRefusal(null);
    setOverwriteRefusal(null);
  };

  /** Success path, shared by both flows: close, toast, re-read the list. */
  const imported = async (name: string) => {
    setPending(null);
    setOverwriteRefusal(null);
    setOpen(false);
    setPicked(null);
    setUrl("");
    toastSuccess(S.settings.themeImportDone(name));
    await onImported();
  };

  /**
   * A 409 lands in the overwrite confirmation instead of the body — it is a question, not a failure
   * — and every other refusal (or a missing admin right) stays in the dialog, under the file or the
   * address it was about, until the next attempt. A refused OVERWRITE is the exception: it stays in
   * the confirmation that asked, which is the surface the reader is looking at.
   */
  const failed = (e: unknown, request: ImportRequest, overwrite: boolean) => {
    const text = themeImportRefusal(e);
    if (text === null) {
      setPending(request);
      setOverwriteRefusal(null);
    } else if (overwrite) {
      setOverwriteRefusal(text);
    } else {
      setPending(null);
      setRefusal(text);
    }
  };

  const upload = async (dataBase64: string, overwrite: boolean) => {
    setBusy(true);
    setRefusal(null);
    setOverwriteRefusal(null);
    try {
      const res = await api.importThemeArchive({ dataBase64, ...(overwrite ? { overwrite } : {}) });
      await imported(localizedText(locale, res.theme.name, res.theme.nameZh));
    } catch (e) {
      failed(e, { source: "upload", dataBase64 }, overwrite);
    } finally {
      setBusy(false);
    }
  };

  const download = async (target: string, overwrite: boolean) => {
    setBusy(true);
    setRefusal(null);
    setOverwriteRefusal(null);
    try {
      const res = await api.importThemeFromUrl({
        url: target,
        ...(overwrite ? { overwrite } : {}),
      });
      await imported(localizedText(locale, res.theme.name, res.theme.nameZh));
    } catch (e) {
      failed(e, { source: "download", url: target }, overwrite);
    } finally {
      setBusy(false);
    }
  };

  /** Read the picked file now, post it later: the confirm is what sends it. */
  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Clear the picker's value so picking the SAME file again after a refusal still fires a change
    // event (the Skills tab's import does the same, for the same reason).
    e.target.value = "";
    if (!file) return;
    // Picking is a new attempt: the sentence on screen was about the file before this one.
    setRefusal(null);
    // Refused before reading: a theme file is small, and reading a large one into a base64 body
    // only to be told so is work nobody asked for. The reason stays beside the picker rather than
    // leaving with a toast — the picker still shows no file, and nothing beside it would say why.
    if (themeFileTooLarge(file.size)) {
      setRefusal(pickedFileRefusal("too_large"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      // Strip the `data:…;base64,` prefix the FileReader adds.
      setPicked({
        dataBase64: dataUrl.slice(dataUrl.indexOf(",") + 1),
        fileName: file.name,
      });
    };
    // Same slot as the size refusal: the browser could not read what was picked, and the dialog is
    // where the picker is.
    reader.onerror = () => setRefusal(pickedFileRefusal("unreadable"));
    reader.readAsDataURL(file);
  };

  const submit = () => {
    if (source === "upload") {
      if (picked !== null) void upload(picked.dataBase64, false);
    } else {
      void download(url.trim(), false);
    }
  };

  const confirmOverwrite = () => {
    if (pending === null) return;
    if (pending.source === "upload") void upload(pending.dataBase64, true);
    else void download(pending.url, true);
  };

  const canSubmit = source === "upload" ? picked !== null : url.trim() !== "";

  return (
    <>
      {/* The entry sits beside "read again": the two are the same read and the same write, so they
          belong to one row of actions on the folder. Bordered rather than a third line of small
          text, because it is the only one of them that brings something in. */}
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          // A fresh opening asks nothing of the last one: no sentence from an earlier attempt.
          setRefusal(null);
          setOpen(true);
        }}
      >
        {S.settings.themeImport}
      </Button>

      <Modal
        open={open}
        title={S.settings.themeImportTitle}
        onClose={close}
        widthClass="sm:max-w-lg"
        footer={
          <>
            <Button size="sm" onClick={close}>
              {S.common.cancel}
            </Button>
            {/* One confirm for both sources: disabled until the chosen source has something to
                send, and while an import runs. */}
            <Button size="sm" variant="primary" disabled={busy || !canSubmit} onClick={submit}>
              {busy
                ? S.settings.themeImportBusy
                : source === "upload"
                  ? S.settings.themeImportUploadAction
                  : S.settings.themeImportDownloadAction}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Segmented<Source>
            cols={2}
            options={[
              { value: "upload", label: S.settings.themeImportSourceFile },
              { value: "download", label: S.settings.themeImportSourceUrl },
            ]}
            value={source}
            onChange={(next) => {
              // The refusal was about the other source's request; this one has sent nothing yet.
              setRefusal(null);
              setSource(next);
            }}
          />
          {source === "upload" ? (
            <>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {S.settings.themeImportFileDesc}
              </p>
              <div className="flex items-center gap-2">
                <label
                  className={`${UPLOAD_LABEL_CLASS} ${busy ? "pointer-events-none opacity-60" : ""}`}
                >
                  <HiddenFileInput
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={onPickFile}
                  />
                  {S.settings.themeImportPickFile}
                </label>
                {/* Which file the next confirm will send: without it, picking one shows nothing. */}
                {picked !== null && (
                  <span className="truncate text-xs text-gray-500 dark:text-gray-400">
                    {S.settings.themeImportPicked(picked.fileName)}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {S.settings.themeImportUrlDesc}
              </p>
              <Input
                size="sm"
                label={S.settings.themeImportUrlLabel}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={S.settings.themeImportUrlPlaceholder}
                autoComplete="off"
                autoFocus
              />
            </>
          )}
          {/* The refusal sits under the source it was about, inside the dialog that asked: the
              picked file or the address is still here, and the confirm button beside it is what
              retries. A pick the browser would not read lands here too — in that case the file is
              NOT here, and this line is the only thing that says why. A toast said the same over
              an open dialog and left with it. */}
          {refusal !== null && (
            <NoticeStrip
              tone="danger"
              role="alert"
              className="rounded-md border px-2.5 py-2 text-xs"
            >
              <span data-slot="body">{S.common.refused(refusal)}</span>
            </NoticeStrip>
          )}
        </div>
      </Modal>

      {/* Overwrite confirmation: the dialog that asked stays underneath (Cancel returns to it, file
          and URL both intact), and confirm resends the same request with `overwrite: true`. */}
      {pending !== null && (
        <ConfirmModal
          open
          title={S.settings.themeImportOverwriteTitle}
          tone="primary"
          confirmLabel={S.settings.themeImportOverwriteAction}
          cancelLabel={S.common.cancel}
          busy={busy}
          onClose={() => {
            setPending(null);
            setOverwriteRefusal(null);
          }}
          onConfirm={confirmOverwrite}
          refusal={overwriteRefusal === null ? undefined : S.common.refused(overwriteRefusal)}
        >
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {S.settings.themeImportOverwriteBody}
          </p>
        </ConfirmModal>
      )}
    </>
  );
}
