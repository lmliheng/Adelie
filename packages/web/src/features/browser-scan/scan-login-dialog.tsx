/**
 * The `browser_scan` tool's dialog: while the Agent is signing into a site through the server's
 * browser, this is where the login code appears. Nothing shows the code to the tool — only a
 * phone can use it — so the person in front of the page is the one step the call cannot do, and
 * this window is how the call asks them.
 *
 * It is opened by the state events the tool's polls publish (`qr`, then `scanned`, then
 * `signed_in`), not by the page asking: the call is already running by the time anything shows.
 * While a code is on screen the dialog also re-asks every few seconds, which keeps a code that
 * the site redrew in step and notices the moment the sign-in ends on the server's side.
 *
 * Hiding it does not cancel anything (the tool is still waiting for the phone); closing the
 * browser does, and the tool then reports that the window was closed.
 */
import { useEffect, useRef, useState } from "react";
import { Button, Modal } from "@adelie/ui";
import type { BrowserScanResponse } from "@adelie/server/api";
import { closeBrowserScan, pollBrowserScan } from "../../api/endpoints";
import { apiErrorText } from "../../lib/api-error";
import { S } from "../../lib/strings";
import { toneInk } from "../../lib/tone";

/** How often the answer is asked for while a code is on screen. */
const POLL_MS = 2_500;

export interface ScanLoginDialogProps {
  sessionId: string;
  /** The newest answer the stream carried: the first frame of the dialog. */
  scan: BrowserScanResponse;
  /** Hides the dialog; the sign-in itself is not touched. */
  onDismiss: () => void;
}

export function ScanLoginDialog({ sessionId, scan, onDismiss }: ScanLoginDialogProps) {
  const [status, setStatus] = useState<BrowserScanResponse>(scan);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The state events keep coming while this is open; they are newer than any poll in flight.
  useEffect(() => setStatus(scan), [scan]);

  // Callers pass a fresh arrow each render; the timer must not restart with it.
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  const live = status.state === "qr" || status.state === "scanned";
  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      void pollBrowserScan(sessionId)
        .then((next) => {
          if (cancelled) return;
          // The browser is gone (the tool finished, gave up, or another surface closed it):
          // there is nothing left to watch.
          if (next.state === "none") {
            dismissRef.current();
            return;
          }
          setStatus(next);
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionId, live]);

  const cancel = async (): Promise<void> => {
    setStopping(true);
    setError(null);
    try {
      await closeBrowserScan(sessionId);
      onDismiss();
    } catch (err) {
      setError(S.browserScan.failed(apiErrorText(err)));
    } finally {
      setStopping(false);
    }
  };

  const finished = status.state === "signed_in" || status.state === "no_qr";
  const host = siteHost(status.url !== "" ? status.url : (status.requestedUrl ?? ""));
  const title = host === "" ? S.browserScan.dialogTitle : `${S.browserScan.dialogTitle} · ${host}`;

  return (
    <Modal
      open
      title={title}
      onClose={onDismiss}
      footer={
        finished ? (
          <Button size="sm" variant="primary" onClick={onDismiss}>
            {S.browserScan.done}
          </Button>
        ) : (
          <>
            <Button
              size="sm"
              variant="secondary"
              loading={stopping}
              loadingLabel={S.browserScan.cancelling}
              onClick={() => void cancel()}
            >
              {S.browserScan.cancel}
            </Button>
            <Button size="sm" variant="primary" onClick={onDismiss}>
              {S.browserScan.hide}
            </Button>
          </>
        )
      }
    >
      <p className="text-xs leading-relaxed text-fg-muted">{S.browserScan.intro}</p>
      {status.available === false ? (
        <p className={`mt-2 text-xs ${toneInk.danger}`}>{S.browserScan.unavailable}</p>
      ) : null}
      {error !== null ? <p className={`mt-2 text-xs ${toneInk.danger}`}>{error}</p> : null}
      <div className="mt-3">
        <ScanCard status={status} />
      </div>
    </Modal>
  );
}

/** The one block that changes: the code itself, or the sentence that says where the sign-in is. */
function ScanCard({ status }: { status: BrowserScanResponse }) {
  if (status.state === "no_qr") {
    return (
      <div className="rounded-lg border border-line-muted bg-surface-muted p-3">
        <p className="text-xs font-medium text-fg">{S.browserScan.noQrTitle}</p>
        <p className="mt-1 text-xs text-fg-subtle">{S.browserScan.noQrHint}</p>
        {status.note !== null ? <p className="mt-1 text-xs text-fg-subtle">{status.note}</p> : null}
      </div>
    );
  }
  if (status.state === "signed_in") {
    return (
      <div className="rounded-lg border border-line-muted bg-surface-muted p-3">
        <p className="text-xs font-medium text-fg">{S.browserScan.signedInTitle}</p>
        <p className="mt-1 text-xs text-fg-subtle">{S.browserScan.signedInHint}</p>
        {status.url !== "" ? (
          <p className="mt-1 truncate text-xs text-fg-subtle" data-tooltip={status.url}>
            {status.url}
          </p>
        ) : null}
      </div>
    );
  }
  if (status.state === "none") {
    return (
      <div className="rounded-lg border border-dashed border-line p-4 text-center">
        <p className="text-xs font-medium text-fg">{S.browserScan.idleTitle}</p>
        <p className="mt-1 text-xs text-fg-subtle">{S.browserScan.idleHint}</p>
      </div>
    );
  }
  const scanned = status.state === "scanned";
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-line-muted bg-surface-muted p-3">
      <p className="text-xs font-medium text-fg">
        {scanned ? S.browserScan.scannedTitle : S.browserScan.qrTitle}
      </p>
      {status.image !== null && !scanned ? (
        <img
          src={status.image}
          alt={S.browserScan.imageAlt}
          className="w-[220px] max-w-full rounded-control border border-line bg-white p-2"
        />
      ) : null}
      <p className="text-center text-xs text-fg-subtle">
        {scanned ? S.browserScan.scannedHint : S.browserScan.qrHint}
      </p>
      {status.note !== null && !scanned ? (
        <p className="text-center text-xs text-fg-subtle">{status.note}</p>
      ) : null}
    </div>
  );
}

/** The site's host for the title: the address is the reader's only clue to what they are signing into. */
function siteHost(url: string): string {
  if (url === "") return "";
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}
