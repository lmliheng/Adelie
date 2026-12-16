/**
 * Connecting a fresh machine with one ssh command and one password, as a person does it.
 *
 * The dialog is the whole of the flow's page half (features/machines/password-bootstrap-dialog):
 * paste the ssh command, give the password once, read the host key's fingerprint, trust it. The
 * page then hands the new host to the Project and starts the install. The machine is stubbed —
 * a test box has no server to ssh into — and everything else is the real page and the real
 * server's routing: the spec asserts the two request bodies as well as what is on screen.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const ALIAS = "demo-host";
const FINGERPRINT = "SHA256:demoFingerprintDemoFingerprintDemoFingerprint00";

const MACHINE = {
  id: `ssh:${ALIAS}`,
  alias: ALIAS,
  name: null,
  ssh: null,
  addedAt: null,
  firstConnectedAt: null,
  lastConnectedAt: null,
  installed: null,
  machineId: null,
  local: false,
  connection: null,
  api: null,
  status: null,
  root: "/home/deploy/.adelie",
};

// What the Project reports once it has picked the host up: `use` starts the install, and a card
// only lists machines the Project has installed to (`installed` non-null).
const INSTALLED = {
  ...MACHINE,
  machineId: "demo-machine-0001",
  ssh: { host: "203.0.113.5", user: "deploy", port: 2222 },
  addedAt: "2026-12-07T00:00:00.000Z",
  firstConnectedAt: "2026-12-07T00:00:05.000Z",
  lastConnectedAt: "2026-12-07T00:05:00.000Z",
  installed: { version: "0.9.4", at: "2026-12-07T00:00:00.000Z" },
};

const fleet = (machines = []) => ({ machines, imageVersion: "0.9.4", job: null, jobs: [] });

const answer = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** The list, the two bootstrap steps and the "use" the page sends afterwards. */
async function stubFleet(page, state) {
  await page.route("**/api/projects/*/machines", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, fleet(state.used ? [INSTALLED] : []));
  });
  // The page re-probes on its own schedule and takes the list from that answer too.
  await page.route("**/api/projects/*/machines/probe", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await answer(route, fleet(state.used ? [INSTALLED] : []));
  });
  // A glob cannot express both `/password` and `/password/probe` (`*` stops at a slash).
  await page.route(/\/machines\/ssh-hosts\/password(\/probe)?$/, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/probe")) {
      state.probes.push(body);
      if (state.refused !== null) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ error: { code: "ssh_login_failed", message: state.refused } }),
        });
        return;
      }
      await answer(route, {
        alias: ALIAS,
        host: "203.0.113.5",
        port: 2222,
        user: "deploy",
        fingerprint: FINGERPRINT,
        keyType: "ssh-ed25519",
      });
      return;
    }
    state.trusts.push(body);
    state.used = true;
    await answer(route, { alias: ALIAS, ...fleet([]) }, 201);
  });
  await page.route("**/api/projects/*/machines/use", async (route) => {
    state.uses.push(route.request().postDataJSON());
    await answer(route, { ...fleet([INSTALLED]), refused: [] }, 202);
  });
}

const notifications = (page) => page.getByRole("region", { name: "通知" });

test("one ssh command and one password: the fingerprint is shown, then the host is added", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = { probes: [], trusts: [], uses: [], used: false, refused: null };
  await stubFleet(page, state);

  await page.goto("/machines");
  // The password path lives at the foot of the add panel, under the public-key list.
  await page.getByRole("button", { name: "添加机器…" }).click();
  await page.getByRole("button", { name: "用密码连接…" }).click();

  const command = page.getByLabel("ssh 命令或地址");
  await command.fill("ssh deploy@203.0.113.5 -p 2222");
  await page.locator('input[type="password"]').fill("hunter2");
  // The eye shows the password typed: a long cloud-host hostname and a mistyped password are
  // exactly when a person needs to read the field back before the one sign-in it is for.
  await page.getByRole("button", { name: "显示密码" }).click();
  await expect(page.locator('input[autocomplete="new-password"]')).toHaveAttribute("type", "text");
  await expect(page.locator('input[autocomplete="new-password"]')).toHaveValue("hunter2");
  await page.getByRole("button", { name: "验证并查看指纹" }).click();

  // The fingerprint is the machine's, said in the form `ssh-keygen -l` prints.
  await expect(page.getByText(FINGERPRINT, { exact: false }).first()).toBeVisible();
  // A SHA256 has no spaces, so the sentence carrying it may push the dialog sideways if it
  // wraps only at spaces: the paragraph itself must not be wider than the box it sits in.
  const introOverflows = await page
    .getByText("的宿主密钥指纹是")
    .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(introOverflows).toBe(false);
  expect(state.probes).toEqual([
    { command: "ssh deploy@203.0.113.5 -p 2222", password: "hunter2" },
  ]);

  await page.getByRole("button", { name: "信任并安装" }).click();

  // The host block is written, the page says so, and the machine is handed to the Project.
  await expect(notifications(page).getByText(`已信任 ${ALIAS}，正在安装 Adelie…`)).toBeVisible();
  await expect(page.locator("li").filter({ hasText: ALIAS })).toBeVisible();
  expect(state.trusts).toEqual([
    {
      command: "ssh deploy@203.0.113.5 -p 2222",
      password: "hunter2",
      fingerprint: FINGERPRINT,
    },
  ]);
  expect(state.uses).toEqual([{ machines: [`ssh:${ALIAS}`] }]);
});

test("a renamed machine shows the name, keeps the alias, and the details carry the times", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = { probes: [], trusts: [], uses: [], used: true, refused: null, named: null };
  await stubFleet(page, state);
  // The rename answers the list as the server would: same machine, new label.
  // The id is `ssh:<alias>`, percent-encoded as one path segment.
  await page.route(/\/machines\/ssh(%3A|:)[^/]+\/name$/i, async (route) => {
    const body = route.request().postDataJSON();
    state.named = body.name;
    await answer(route, {
      ...fleet([{ ...INSTALLED, name: body.name === "" ? null : body.name }]),
      job: null,
      jobs: [],
    });
  });

  await page.goto("/machines");
  await page.getByRole("button", { name: `详情: ${ALIAS}` }).click();
  // The record says where the alias goes and since when — the facts a name alone cannot.
  await expect(page.getByText("203.0.113.5", { exact: false })).toBeVisible();
  await expect(page.getByText("首次连接")).toBeVisible();

  await page.getByRole("button", { name: "改名" }).click();
  await page.getByLabel("名称").fill("云主机");
  await page.getByRole("button", { name: "保存名字" }).click();

  await expect(page.getByText("云主机", { exact: true })).toBeVisible();
  await expect(page.getByText(ALIAS, { exact: true }).first()).toBeVisible();
  expect(state.named).toBe("云主机");
});

test("clicking use on a new host shows its job at once, before the install lands", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  // The server reports the host with `installed: null` until the install finishes and the
  // Project owns it, so the list alone has no card to draw during the minutes it runs.
  const runningJob = {
    kind: "use",
    machineId: `ssh:${ALIAS}`,
    alias: ALIAS,
    queued: false,
    running: true,
    phase: "install",
    log: ["Installing 0.9.4 on deploy@203.0.113.5…"],
    result: null,
  };
  const starting = {
    machines: [MACHINE],
    imageVersion: "0.9.4",
    job: runningJob,
    jobs: [runningJob],
  };
  // Before the click the host is only in the config; from the click on the server keeps the
  // job in every answer, which is what the page polls against.
  let used = false;
  await page.route("**/api/projects/*/machines", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, used ? starting : fleet([MACHINE]));
  });
  await page.route("**/api/projects/*/machines/probe", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await answer(route, used ? starting : fleet([MACHINE]));
  });
  await page.route("**/api/projects/*/machines/use", async (route) => {
    used = true;
    await answer(route, { ...starting, refused: [] }, 202);
  });

  await page.goto("/machines");
  await page.getByRole("button", { name: "添加机器…" }).click();
  await page.getByRole("listbox").getByRole("button", { name: ALIAS }).click();
  await page.getByRole("button", { name: "启用这 1 台" }).click();

  // The card is the click's own answer: its stepper names the phase, and the job's log is
  // open without a second tap — the thing a person needs to tell "working" from "nothing".
  await expect(page.getByText("安装程序…")).toBeVisible();
  await expect(page.getByText("Installing 0.9.4 on deploy@203.0.113.5…")).toBeVisible();
});

test("a failed machine can be dismissed without touching the ssh host", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const failedJob = {
    kind: "use",
    machineId: `ssh:${ALIAS}`,
    alias: ALIAS,
    queued: false,
    running: false,
    phase: "connect",
    log: ["Installing 0.9.4 on demo-host…", "Asking what that machine is…"],
    result: {
      ok: false,
      step: "connect",
      message: "Permission denied (publickey,password).",
      canReplaceProgram: true,
    },
  };
  const withFailure = {
    machines: [MACHINE],
    imageVersion: "0.9.4",
    job: failedJob,
    jobs: [failedJob],
  };
  let dismissed = false;
  await page.route("**/api/projects/*/machines", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await answer(route, dismissed ? { ...withFailure, job: null, jobs: [] } : withFailure);
  });
  await page.route("**/api/projects/*/machines/probe", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await answer(route, { ...withFailure, job: null, jobs: [] });
  });
  await page.route(/\/machines\/ssh(%3A|:)[^/]+\/job$/i, async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    dismissed = true;
    await answer(route, { ...withFailure, job: null, jobs: [] });
  });

  await page.goto("/machines");
  await expect(page.getByText("失败", { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: `详情: ${ALIAS}` }).click();
  await page.getByRole("button", { name: "移除" }).click();

  // The card goes; the alias stays in the config, so it is still offered under "add".
  await expect(page.locator("li").filter({ hasText: ALIAS })).toHaveCount(0);
  expect(dismissed).toBe(true);
});

test("a refused sign-in says why in the dialog and never shows a fingerprint", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const state = {
    probes: [],
    trusts: [],
    uses: [],
    used: false,
    refused: "All configured authentication methods failed",
  };
  await stubFleet(page, state);

  await page.goto("/machines");
  // The password path lives at the foot of the add panel, under the public-key list.
  await page.getByRole("button", { name: "添加机器…" }).click();
  await page.getByRole("button", { name: "用密码连接…" }).click();
  await page.getByLabel("ssh 命令或地址").fill("ssh deploy@203.0.113.5 -p 2222");
  await page.locator('input[type="password"]').fill("wrong-one");
  await page.getByRole("button", { name: "验证并查看指纹" }).click();

  // The dialog says the refusal in the app's own words, with ssh's own line kept as a note.
  await expect(page.getByText("用这个密码没能登录那台机器")).toBeVisible();
  await expect(
    page.getByText("服务器原话：All configured authentication methods failed"),
  ).toBeVisible();
  await expect(page.getByText("SHA256:", { exact: false })).toHaveCount(0);
  // The form is still there to correct, and nothing was written.
  await expect(page.locator('input[type="password"]')).toBeVisible();
  expect(state.trusts).toEqual([]);
  expect(state.uses).toEqual([]);
});
