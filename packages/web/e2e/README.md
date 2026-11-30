# Web E2E (Playwright)

Browser end-to-end tests: chat (thinking + tool approval + tool execution + second-turn
reply), the iconified stats line (cost conversion / copy reply), Session fork (footer action
right of copy, confirm-gated, and no stray request after deleting the fork), Traces (per-Task
timeline + legend + hover-linked highlighting), Workspace file preview (sandboxed HTML
rendering, path hidden by default), Devices (a fake bridge on the data root's
`run/device-bridge.sock`: the card, the readings behind it, the pairing QR, what a member
is not offered, a bridge that goes away leaving its phone offline, the same bridge
coming back online again without a second pairing, and the no-adb notice that keeps the
bridge's own line as a note under the page's sentence), Machines (a list the proxy could not
reach, and a probe that timed out — each answered in the page's language; and a server with no
install image, whose picker still opens and whose selection bar still uses a machine that
carries the program, while a host that would need installing is refused by name, with the
reason — the answers are stubbed, so a test box needs no remote host). The LLM is driven by
`mock-llm.mjs` (a mock Anthropic Messages SSE endpoint) — no network access.

```sh
pnpm --filter @adelie/web test:e2e          # build + start the server + run the tests
SKIP_BUILD=1 pnpm --filter @adelie/web test:e2e   # skip the build
```

The first run requires `npx playwright install chromium`.

The runner (`run.sh`) is POSIX-only and deliberately stays that way: `pnpm test` never
invokes it (only the separate `test:e2e` script does), so a Windows checkout builds and
tests fine without it. To run the browser e2e on Windows, use Git-Bash
(`bash e2e/run.sh` from `packages/web`).
