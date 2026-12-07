/**
 * About page: which build is answering this window.
 *
 * The user menu's version line says `0.9.3` for a release and for every source build made
 * between two releases, which is exactly the moment a person needs to tell them apart — "did
 * the build I installed come from here, or is this the old one?". `GET /api/version` already
 * answers with the whole identity (the same record `penguin version --json` prints), and this
 * page renders it rather than inventing a shorter one; `about-facts.ts` spells the rows.
 *
 * It reads `GET /api/version`, so in the desktop app it describes the app's own bundled
 * server, and in a browser it describes the server that browser is signed into — the pair a
 * person asks about is "the window" and "the server it talks to", and those two are the same
 * process everywhere Adelie ships.
 *
 * A root a hot update was pushed to also stores that build, and it is what actually runs after
 * a restart; while the page is about identity, hiding the pushed version would report the base
 * release as if it were the code. The row appears only when something was pushed.
 */
import { useEffect, useState } from "react";
import { PrefRow } from "@adelie/ui";
import { getVersion } from "../../api/endpoints";
import type { VersionResponse } from "@adelie/server/api";
import { S } from "../../lib/strings";
import { aboutFacts } from "./about-facts";

/** The page reads once per mount; a settings dialog left open does not poll. */
export function AboutSection() {
  const [report, setReport] = useState<VersionResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    getVersion()
      .then((next) => {
        if (live) setReport(next);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  if (failed) return <p className="text-sm text-fg-muted">{S.settings.aboutFailed}</p>;
  if (report === null) return <p className="text-sm text-fg-muted">{S.settings.aboutLoading}</p>;

  const facts = aboutFacts(report, {
    channelRelease: S.settings.aboutChannelRelease,
    channelSource: S.settings.aboutChannelSource,
    channelBeta: S.settings.aboutChannelBeta,
    dirty: S.settings.aboutDirty,
    none: "—",
  });

  return (
    <div className="divide-y divide-gray-100 dark:divide-gray-800/60">
      <PrefRow label={S.settings.aboutVersion}>
        <span className="font-mono text-sm">{facts.version}</span>
      </PrefRow>
      <PrefRow label={S.settings.aboutBuild} hint={S.settings.aboutBuildHint}>
        <span className="break-all font-mono text-xs">{facts.build}</span>
      </PrefRow>
      <PrefRow label={S.settings.aboutChannel}>
        <span className="text-sm">{facts.channel}</span>
      </PrefRow>
      <PrefRow label={S.settings.aboutBuiltAt}>
        <span className="font-mono text-xs">{facts.builtAt}</span>
      </PrefRow>
      <PrefRow label={S.settings.aboutCommit}>
        <span className="font-mono text-xs">{facts.commit}</span>
      </PrefRow>
      <PrefRow label={S.settings.aboutRuntime}>
        <span className="font-mono text-xs">{facts.runtime}</span>
      </PrefRow>
      {facts.harness !== null && (
        <PrefRow label={S.settings.aboutHarness} hint={S.settings.aboutHarnessHint}>
          <span className="break-all font-mono text-xs">{facts.harness}</span>
        </PrefRow>
      )}
    </div>
  );
}
