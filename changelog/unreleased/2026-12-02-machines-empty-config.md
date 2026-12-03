# With no host in the ssh config, Add machine… is no longer closed

- **Date:** 2026-12-02
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-02-machines-empty-config.zh.md)

The Machines page disabled **Add machine…** whenever nothing was addable. The form that writes a
new host sits in that same panel's footer behind a **+**, so a server that had never been given an
ssh config — a freshly installed Windows desktop, typically — showed a grey button and a hint
telling the reader to go and edit `~/.ssh/config` by hand, while the in-page way of writing one
could not be opened at all.

Now only "the list has not loaded yet" closes the button. An empty list opens the panel, says
there is no host to add, and the **+** at its foot opens **New ssh host**: alias, address, optional
user / port / key file, appended to this server's own `~/.ssh/config`. From then on the host is
listed like any other.

## Details

- `packages/web/src/features/machines/machines-page.tsx` — the Add machine… button only checks
  `state === null`.
- `packages/web/src/lib/strings.ts`, `strings-en.ts` — the empty sentence now names the in-page way
  too.
- `packages/web/e2e/machines-empty-config.spec.mjs` — a browser case: the button is live on an
  empty list, the panel says there is nothing to add, and the + opens the form.

## Compatibility

One disabled condition and one sentence on the page; the server and its API are untouched, and the
form writes ssh's own syntax, so existing configs keep working.
