/**
 * Regression: an empty ssh config still leaves the one place that writes a host reachable.
 *
 * The Add machine… button used to close when nothing was addable — and the form that appends a
 * `Host` block to `~/.ssh/config` lives in that panel's own footer. So a server whose config had
 * no hosts (a fresh Windows desktop, typically) showed a disabled button and a hint telling the
 * reader to go and edit the file by hand, while the in-page way of writing one could not be
 * opened at all. The fleet is stubbed because the shape this needs — a server with no other
 * host at all — is what a development data root cannot supply; everything else is real.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

/** This server's own row, the only machine a config with no hosts yields. */
const LOCAL = {
  id: "local",
  alias: "this-server",
  installed: { version: "0.8.8", at: "2026-11-28T03:00:00.000Z" },
  machineId: "abcdefghijklmnop",
  local: true,
  connection: null,
  api: null,
  status: { state: "running", checkedAt: "2026-12-02T03:00:00.000Z", port: 4000 },
  root: "/root/.adelie",
};

const answer = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

test("an empty ssh config leaves the picker and its ssh-host form open", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const fleet = { machines: [LOCAL], imageVersion: "0.8.8", job: null, jobs: [] };
  await page.route("**/api/projects/*/machines", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, fleet);
  });

  await page.goto("/machines");
  const picker = page.getByRole("button", { name: "添加机器…" });
  await expect(picker).toBeEnabled();
  await picker.click();

  // Nothing to pick — and the panel says so instead of being a dead end.
  await expect(page.getByRole("listbox")).toContainText("~/.ssh/config 中没有可添加的主机。");

  // The panel leads with the path it is: hosts reached with a key, and the one-time password
  // bootstrap at its foot for a machine that has none yet.
  await expect(page.getByText("用公钥连接的主机")).toBeVisible();
  await expect(page.getByRole("button", { name: "用密码连接…" })).toBeVisible();

  // The + at the panel's foot opens the form that writes one.
  await page.getByRole("button", { name: "新建", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "新建 ssh 主机" })).toBeVisible();
});
