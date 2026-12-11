# The key made for a machine is now one ssh can read, every time

- **Date:** 2026-12-11
- **Type:** fix
- **Scope:** `server`

[中文](2026-12-11-machine-key-retry.zh.md)

Connecting a machine by signing in once with a password makes an ed25519 pair and installs its
public half in `authorized_keys`. ssh2 1.17.0 — the latest release — assembles that public key
by dropping every leading zero byte of its DER form, but the byte it means to drop is DER's own
"unused bits" count; when the key itself also begins with a zero, about one pair in 286 comes
back one byte short, and both ssh2 and the ssh binary refuse it with "Malformed OpenSSH public
key". The person was then told the key could not be made to work, and a key ssh cannot read was
left in `authorized_keys` of the machine.

The pair is now checked before it is handed out and regenerated if it does not parse, so the
key that gets installed is always one ssh reads. The same retrying generator backs the test
fixtures that used to flake on the same bug (the macOS CI run on 2026-12-11 was one of those).

## Details

- `packages/server/src/machines/password-bootstrap.ts` — new `generateEd25519Pair()`: generate,
  `parseKey` the public half, retry (up to 8 attempts) while it comes back malformed, then
  throw rather than return a key that only fails later. `generateMachineKey()` uses it.
- `packages/server/test/machines-password-bootstrap.test.ts` — three tests: a malformed first
  pair is discarded and the next one returned (the `make` seam feeds it deterministically); an
  always-malformed generator ends in the error instead of a bad key; a generated machine key
  parses and keeps its comment. The file's own host key now comes from the same generator.
- `packages/server/test/machines-api.test.ts` — the stand-in machine's host key likewise.
- Counter-evidence: with the retry removed, the two new tests fail (2 failed / 8 passed); restored,
  the file is 10 passed.
- Measured: 20 raw ssh2 pairs in 3000 came back malformed; 0 in 3000 through `generateMachineKey`.

## Compatibility

No interface or stored-data change. A pair that ssh accepts is exactly what the flow always
meant to install; the retry only removes the rare malformed one.
