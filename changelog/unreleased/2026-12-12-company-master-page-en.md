# The company-mode master switch in the English interface: the switch's name, the beta line and the sidebar's work-mode switch all come from the English half

- **Date:** 2026-12-12
- **Type:** test
- **Scope:** `web`

[中文](2026-12-12-company-master-page-en.zh.md)

The Chinese spec (`company-master-page`) pins the flip-is-the-save path, the mode switch going away
when the master is turned off, and the revert on a refused write — but all of it reads the Chinese
half. The page's copy comes from the app's own two dictionaries, and this package's vitest has no
DOM: a name that never entered the English dictionary, or a beta notice still glued to the Chinese
one, would only show up in a browser — the Chinese spec cannot see any of it.

The new `company-master-page-en.spec.mjs` walks the same two paths with the interface in English:

1. The server stores **off**: the chat page has no work-mode group; on Settings › Company mode the
   switch is named `Enable company mode`, sits off on the stored value, and the beta line under it
   reads `Beta: it may be unstable; please report what you hit.` with none of the Chinese sentences
   anywhere on the page; a flip is one `PUT` carrying `{ companyMode: true }` alone; the personal
   switch on General is named `Company mode`; closing the dialog leaves a `Work mode` group in the
   sidebar, still on `Development`.
2. The server stores **on**: the sidebar's `Work mode` group holds the `Company · Beta` option; in
   the English page a flip off is one `PUT` carrying `{ companyMode: false }`; closing makes the
   group disappear, the organization routes answer `404 company_mode_off`, and General no longer
   carries a personal switch.

## Details

- `packages/web/e2e/company-master-page-en.spec.mjs` — a new file, two tests.
- Counter-evidence, each rebuilt once: switching `companyModeServer` to Chinese turned **both**
  tests red (the switch cannot be found); switching `betaNotice` to Chinese turned test 1 red (the
  English line is missing). The dictionary was restored byte-for-byte (sha256 `8123d27a…`) and the
  file is back to 2 passed.
- Visual check: real server + mock, English interface, the Company mode page screenshotted with the
  switch on and off; console 0 errors, `pageerror` 0.

## Compatibility

No interface or stored-data change; this adds a browser spec only.
