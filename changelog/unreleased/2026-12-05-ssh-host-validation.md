# A host entered on the Machines page only takes values ssh reads as operands

- **Date:** 2026-12-05
- **Type:** fix
- **Scope:** `server`

[中文版](2026-12-05-ssh-host-validation.zh.md)

Ported from upstream PenguinHarness (#1993, commit `7bb435a1d`).

A host added on the Machines page becomes a line in `~/.ssh/config`, and the same values are handed to `ssh` and `scp` as arguments. The old check only refused whitespace and `#`: a value starting with `-` (say `-oProxyCommand=id`) was read as an option, a quote cut the config line short, and a `%` in `HostName` was expanded by OpenSSH into another token.

Each field now has its own allowlist: an alias is one name (no `@`, `/`, `:` or glob characters), a host name takes domains and IPv6 literals (`::1`, `2001:db8::1`), and a user takes a domain account such as `DOMAIN\alice`. `ssh`, `scp` and the machine connection's `ssh -D` all put `--` before the destination, ending option parsing there. Ordinary entries are unchanged: `build+lab`, non-ASCII aliases, `~/.ssh/id_ed25519` and `${HOME}/...` are all still accepted.

## Port input

A port is an integer from 1 to 65535, or a decimal string that reads as one (`"2222"`, `" 2222 "`); blank or omitted still means no port line. Anything else answers 400 with `port: must be an integer between 1 and 65535`, instead of the old "one word, no space or #" that never mentioned the range.

## Compatibility

The routes, the response shapes and the written blocks are unchanged; no stored data moves and there is no new dependency. What the new rules refuse could not be written as one legal config line, or would have been read as an option.
