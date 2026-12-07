# The Proxy options page entered the browser suite: the controls open on the stored pair of switches and address, a save with nothing changed sends no request, a bare `host:port` comes back in the server's normalized shape, the reachability block lists the server's targets and fills each row, and a save clears the figures it superseded

- **Date:** 2026-12-07
- **Type:** test
- **Scope:** `web`

[中文](2026-12-07-proxy-page.zh.md)

This page is the switchboard for the server's own outbound path (admin only, server-global): two
switches share one proxy address, the save is one atomic PUT, and the server stores a bare
`host:port` as `http://host:port`; the "Reachability test" below requests the hosts the server names
with one unauthenticated GET each and fills a row per target with a latency or the failure kind.
Each of the page's refusals has its own browser spec (`proxy-save-refusal` / `proxy-probe-refusal`),
and its rules have node-only unit tests; what nothing watched is the page being *used* — this
package's vitest has no DOM, so a form that showed the compiled defaults instead of the stored pair,
a "no changes" save that still wrote, an input left holding the bare text typed instead of what the
server stored, a probe list copied from a frontend constant, a row that stayed "not tested", stale
figures left beside the path a save had just replaced, or an already-superseded probe filling a row
when its answers arrived late would all have stayed green.

Three tests hold what a reader acts on: 1. the controls open on the stored switches and address; a
save with nothing changed sends no request and says so; a bare `host:port` is one PUT carrying three
fields, and both the input and a fresh mount then start from the server's normalized address;
2. the probe block lists the six hosts the server names with their URLs and every row "not tested";
one press sends six requests, each row takes its own verdict (a latency with "reachable" beside it,
or the failure named in words), and a later save puts every row back to "not tested" without re-running
anything; 3. a save while the probe is in flight leaves no row to be filled by its late answers — the
block is back at rest.

## Details

- `packages/web/e2e/proxy-page.spec.mjs` — new, three tests. The probe endpoints are stubbed through
  `page.route` (what is under test is what the page does with the answers; requesting six real
  provider hosts would tie the test to the network and its five-second timeout). The settings
  themselves go through the server's own routes — the normalization lives there.
- The settings are server-global in a data root the whole run shares, so each test leaves them where
  it found them (both switches on, no address — the defaults) through `leaveDefaults`, even when it
  fails midway.
- Counter-proofs, each with a web rebuild: dropping the "no changes" short-circuit turns the first
  red (the notice never comes); a save that no longer clears probe results turns the second red
  (OpenAI still reads "42 ms" after it); a save that no longer bumps the run counter turns the third
  red (a late answer fills the row with "11 ms"). Each source file was restored from the copy kept
  aside (sha256 equal to it) and rebuilt, and all three went green again.
- Neighbouring regression, same process and data root: `proxy-settings-refusal` 2 +
  `proxy-probe-refusal` 1 + this file 3 = **6 passed**.

## Compatibility

No source, interface or stored-data change: this adds a browser test and its changelog entry only.
