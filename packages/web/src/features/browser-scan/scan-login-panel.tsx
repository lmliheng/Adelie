/**
 * The conversation's "扫码登录" panel: the server's own browser opens a site, the login QR code
 * that site draws is shown here to be scanned, and the panel says where the sign-in got to.
 *
 * Why a panel and not a window: the code has to reach a phone, and the phone is not looking at
 * this machine's screen — a picture in the page is what can be pointed at. The sign-in stays in
 * the server's browser (one per Session, its own profile), so the browser is closed when the
 * person is done with it; the panel says so rather than letting them think it is kept forever.
 *
 * The poll is the only live part: while a code is on screen the answer changes on its own when
 * the phone confirms, so the panel asks again every couple of seconds and stops asking the
 * moment the tab is hidden or there is nothing to watch.
 */
import { useEffect, useState } from "react";
import { Button } from "@adelie/ui";
import type { BrowserScanResponse } from "@adelie/server/api";
import { closeBrowserScan, pollBrowserScan, startBrowserScan } from "../../api/endpoints";
import { apiErrorText } from "../../lib/api-error";
import { S } from "../../lib/strings";
import { toneInk } from "../../lib/tone";

/** How often the answer is asked for while a code is on screen. */
const POLL_MS = 2_500;

export interface ScanLoginPanelProps {
  sessionId: string;
  /** The tab is the one on screen; a hidden tab neither polls nor holds the browser open. */
  active: boolean;
}

export function ScanLoginPanel({ sessionId, active }: ScanLoginPanelProps) {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<BrowserScanResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Picks up a sign-in this Session already has (the tab was reopened, or another surface
  // started it). A failure here is not worth a message: there is simply nothing to show.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void pollBrowserScan(sessionId)
      .then((next) => {
        if (cancelled) return;
        setStatus(next);
        if (next.requestedUrl !== null)
          setUrl((current) => (current === "" ? next.requestedUrl! : current));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [sessionId, active]);

  const live = status !== null && (status.state === "qr" || status.state === "scanned");
  useEffect(() => {
    if (!active || !live) return;
    const timer = window.setInterval(() => {
      void pollBrowserScan(sessionId)
        .then(setStatus)
        .catch(() => undefined);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [sessionId, active, live]);

  const start = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const target = url.trim() === "" ? (status?.requestedUrl ?? "") : url.trim();
      const next = await startBrowserScan(sessionId, target);
      setStatus(next);
      if (next.requestedUrl !== null) setUrl(next.requestedUrl);
    } catch (err) {
      setError(S.browserScan.failed(apiErrorText(err)));
    } finally {
      setBusy(false);
    }
  };

  const stop = async (): Promise<void> => {
    setStopping(true);
    try {
      await closeBrowserScan(sessionId);
      setStatus((current) =>
        current === null ? current : { ...current, state: "none", image: null },
      );
      setError(null);
    } catch (err) {
      setError(S.browserScan.failed(apiErrorText(err)));
    } finally {
      setStopping(false);
    }
  };

  const unavailable = status?.available === false;

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-sm">
      <p className="text-xs leading-relaxed text-fg-muted">{S.browserScan.intro}</p>

      <form
        className="flex flex-col gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          void start();
        }}
      >
        <label className="text-xs font-medium text-fg" htmlFor={`scan-url-${sessionId}`}>
          {S.browserScan.urlLabel}
        </label>
        <div className="flex gap-2">
          <input
            id={`scan-url-${sessionId}`}
            type="url"
            inputMode="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={S.browserScan.urlPlaceholder}
            disabled={busy}
            className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1 text-xs text-fg outline-none placeholder:text-fg-subtle focus:border-line-emphasis disabled:opacity-60"
          />
          <Button
            type="submit"
            size="sm"
            variant="primary"
            loading={busy}
            loadingLabel={S.browserScan.starting}
            disabled={busy || unavailable}
          >
            {status !== null && status.state !== "none"
              ? S.browserScan.refresh
              : S.browserScan.start}
          </Button>
        </div>
      </form>

      {busy ? <p className="text-xs text-fg-muted">{S.browserScan.starting}</p> : null}
      {unavailable ? (
        <p className={`text-xs ${toneInk.danger}`}>{S.browserScan.unavailable}</p>
      ) : null}
      {error !== null ? <p className={`text-xs ${toneInk.danger}`}>{error}</p> : null}

      <ScanCard status={status} />

      {status !== null && status.state !== "none" ? (
        <div>
          <Button size="sm" variant="secondary" loading={stopping} onClick={() => void stop()}>
            {stopping ? S.browserScan.stopping : S.browserScan.stop}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** The one block that changes: the code itself, or the sentence that says why there is none. */
function ScanCard({ status }: { status: BrowserScanResponse | null }) {
  if (status === null || status.state === "none") {
    return (
      <div className="rounded-lg border border-dashed border-line p-4 text-center">
        <p className="text-xs font-medium text-fg">{S.browserScan.idleTitle}</p>
        <p className="mt-1 text-xs text-fg-subtle">{S.browserScan.idleHint}</p>
      </div>
    );
  }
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
