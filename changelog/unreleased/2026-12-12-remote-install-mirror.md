# A remote install names the download mirror together with the primary GitHub source

- **Date:** 2026-12-12
- **Type:** fix
- **Scope:** `server`

[中文](2026-12-12-remote-install-mirror.zh.md)

The machine page installs Adelie on a remote host by piping the ordinary release installer into
that host's own shell. On a Chinese cloud host github.com is often unreachable while nothing else
is wrong, so the installer needs a fallback source — and the tree carried half of that idea:
`runInstallScriptCommand` set `PENGUIN_DOWNLOAD_FALLBACK_BASE_URL` alone.

A fallback alone does nothing. `install.sh` clears `DOWNLOAD_FALLBACK_BASE_URL` whenever
`DOWNLOAD_BASE_URL` is empty (install.ps1: `if (-not $DownloadBaseUrl) { $DownloadFallbackBaseUrl =
"" }`), because an empty primary means "derive GitHub's directory from the tag yourself" — a case
the installer will not pair with a fallback. The half-finished version therefore shipped a command
that named a mirror the installer immediately discarded.

Both variables are now named. The primary is exactly the directory the installer would have derived
on its own (`https://github.com/lmliheng/Adelie/releases/download/<tag>`), so giving it changes
nothing about which bytes are fetched first or where they come from; the mirror
(`https://gh-proxy.com/<that directory>`) is tried only after the primary fails, and either path is
verified against the published `.sha256`. A machine that can reach GitHub never touches the mirror.

## Details

- `packages/server/src/machines/commands.ts` — `githubReleaseBase()` added; the POSIX and cmd.exe
  forms of the installer command now set both variables, primary first. The doc block records why a
  fallback cannot travel alone and how this first arrived half-done.
- `packages/server/test/machines.test.ts` — the three exact-command expectations updated; one new
  test (`names the mirror together with the primary — a fallback alone is dropped`) pins both forms:
  the primary is GitHub's own tag directory, the mirror is that directory behind one forwarder
  prefix, and the primary is named first.
- `packages/server/test/machines-push.test.ts` — the assertion on the streamed installer command no
  longer expects the version and `sh -s` to be adjacent; it now checks the pin, the download source
  and the stdin shape separately.
- Counter-evidence: the pre-change half (fallback only) turned the new test red at
  `PENGUIN_DOWNLOAD_BASE_URL=…`; restoring the byte-identical change made the file 57 passed.
- The mirror was probed from this host: `https://gh-proxy.com/<raw github url>` answers 200. A full
  install through it was not attempted here — the forwarder served about 9 KB/s for this host,
  which makes a 114 MB release archive a multi-hour download.

## Compatibility

No interface or stored-data change. The remote command gains one environment variable and names the
primary it already implied; an older installer that ignores the fallback still installs from the
primary exactly as before.
