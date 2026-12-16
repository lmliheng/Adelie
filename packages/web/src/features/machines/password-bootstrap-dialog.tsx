/**
 * Connecting a fresh machine with one ssh command and one password.
 *
 * The page's add-a-host form edits `~/.ssh/config` and expects the machine to already accept
 * this server's key. This dialog is for the machine that does not yet: paste the ssh command
 * a person would type, give the password once, check the host key's fingerprint — the same
 * "are you sure?" ssh itself asks — and Adelie installs a key made for that machine, records
 * the host key and appends the host block. From then on every step is the ordinary key path,
 * so the page can start the install right away.
 *
 * The password lives in this component's state and in the one request that uses it; it is
 * dropped on success, on close, and never stored server-side.
 */
import { useState } from "react";
import type { KeyboardEvent } from "react";
import type { MachinesResponse, SshPasswordProbeResponse } from "@adelie/server/api";
import { Button, Input, Modal, NoticeStrip, PasswordInput, toastSuccess } from "@adelie/ui";
import * as api from "../../api/endpoints";
import { S } from "../../lib/strings";
import { passwordBootstrapRefusal, type BootstrapRefusal } from "./password-bootstrap-refusal";

export function PasswordBootstrapDialog({
  projectId,
  onClose,
  onAdded,
}: {
  projectId: string;
  onClose: () => void;
  onAdded: (alias: string, state: MachinesResponse) => void;
}) {
  const m = S.machines.bootstrap;
  const [command, setCommand] = useState("");
  const [password, setPassword] = useState("");
  /** The host key the machine presented, once asked; null while the form is the stage. */
  const [probe, setProbe] = useState<SshPasswordProbeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<BootstrapRefusal | null>(null);

  const verify = async () => {
    if (busy || command.trim() === "" || password === "") return;
    setBusy(true);
    setError(null);
    try {
      setProbe(await api.probeSshPasswordHost(projectId, { command, password }));
    } catch (err) {
      setError(passwordBootstrapRefusal(err));
    } finally {
      setBusy(false);
    }
  };

  const trust = async () => {
    if (busy || probe === null) return;
    setBusy(true);
    setError(null);
    try {
      const answer = await api.addSshPasswordHost(projectId, {
        command,
        password,
        fingerprint: probe.fingerprint,
      });
      const { alias, ...state } = answer;
      toastSuccess(m.done(alias));
      setPassword("");
      onAdded(alias, state);
      onClose();
    } catch (err) {
      setError(passwordBootstrapRefusal(err));
    } finally {
      setBusy(false);
    }
  };

  const onEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !busy) void (probe === null ? verify() : trust());
  };

  const where = probe === null ? "" : m.where(probe.user, probe.host, probe.port);

  return (
    <Modal
      open
      title={probe === null ? m.title : m.fingerprintTitle}
      onClose={onClose}
      footer={
        probe === null ? (
          <>
            <Button size="sm" onClick={onClose}>
              {S.common.cancel}
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={busy || command.trim() === "" || password === ""}
              onClick={() => void verify()}
            >
              {busy ? m.verifying : m.verify}
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" disabled={busy} onClick={() => setProbe(null)}>
              {m.back}
            </Button>
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void trust()}>
              {busy ? m.installing : m.trust}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-3">
        {error !== null && (
          <NoticeStrip tone="danger" className="rounded-md border px-3 py-2 text-sm">
            {error.lead}
            {error.note !== null && (
              <p className="mt-0.5 font-mono break-words opacity-75">{error.note}</p>
            )}
          </NoticeStrip>
        )}
        {probe === null ? (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-400">{m.intro}</p>
            <Input
              size="sm"
              label={m.command}
              hint={m.commandHint}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={onEnter}
              className="font-mono"
              placeholder="ssh root@203.0.113.5 -p 2222"
              autoComplete="off"
              autoFocus
            />
            <PasswordInput
              size="sm"
              label={m.password}
              hint={m.passwordHint}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={onEnter}
              autoComplete="new-password"
            />
          </>
        ) : (
          <>
            {/* The sentence carries the fingerprint too, and a SHA256 has no spaces: without
                breaking inside words the paragraph is wider than the dialog and everything
                scrolls sideways. The long one below gets the same treatment. */}
            <p className="break-words text-sm text-gray-600 dark:text-gray-400">
              {m.fingerprintIntro(probe.fingerprint, where)}
            </p>
            <p className="break-all font-mono text-xs text-gray-900 dark:text-gray-100">
              {probe.fingerprint}
              <span className="ml-2 text-gray-500">{probe.keyType}</span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{m.fingerprintHint}</p>
          </>
        )}
      </div>
    </Modal>
  );
}
