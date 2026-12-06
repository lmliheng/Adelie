/**
 * The Account page of Settings and its change-password dialog, end to end: where the dialog is
 * opened from, what its three fields refuse before a request is sent, which field each server
 * refusal lands under, and what a landed change leaves behind.
 *
 * This is the only flow in the product that changes the credential an account signs in with. Its
 * rules live in two places a node-only vitest can pin and one it cannot: `offersChangePassword` /
 * `omitsOldPassword` / `nagsAboutInitialPassword` (test/account-menu.test.ts) decide who sees the
 * page, the banner and which fields; the server decides the two refusal codes (`password_mismatch`
 * for the current password, `invalid_password` for the new one) and clears `passwordIsInitial`
 * when it commits. The dialog's own render side had no browser coverage at all — a Save that
 * never sent, a required mark that fired on the wrong field, the two server codes swapped onto
 * the wrong fields, or a banner that stayed after the password it nags about had been replaced
 * would all have stayed green.
 *
 * Four tests hold what a reader acts on:
 * 1. the initial-password banner: it opens the dialog, Cancel leaves it (and the password) alone,
 *    its X is remembered across a reload as a preference — not as a password change;
 * 2. the form's own refusals, before anything reaches the server: three empty fields, a mistyped
 *    confirmation, the message going away as it is corrected, and Cancel discarding what was typed;
 * 3. the server's two refusal codes landing under the field each is about, with the values kept
 *    and the same Save retrying until it lands;
 * 4. a landed change from the banner: the dialog closes, the banner goes, the session survives a
 *    reload, and only the new password signs in.
 *
 * The user is unique to the test, so a rerun on one data root starts with an account that has not
 * seen the banner nor changed its password; the Project is given a model because without one the
 * onboarding overlay covers the shell.
 */
import { test, expect, request } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;
/** The password the admin hands the account at creation — the one the banner calls initial. */
const INITIAL = "password123";
const BANNER = "当前账号正在使用初始密码，建议尽快修改";

/** The run's own account id: lowercase, inside 2–32 characters, never seen by another run. */
function freshUserId(tag) {
  return `pwd_${tag}_${Date.now().toString(36)}`;
}

/** Sign in as a fresh account and give its Project a model, so no onboarding overlay covers the shell. */
async function openShell(page, userId) {
  await provisionAndLogin(page.request, userId, INITIAL);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: "claude-4-8" },
      models: [
        {
          provider: "custom",
          modelId: "claude-4-8",
          apiKey: "sk-mock",
          baseUrl: MOCK,
          contextWindow: 200000,
        },
      ],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
  // The auto-provisioned Project is named after the account, so a name of its own keeps the
  // sidebar's account-row assertions pointing at exactly one row.
  const renamed = await page.request.patch(`${BASE}/api/projects/${projectId}`, {
    data: { name: "Probe Project" },
  });
  expect(renamed.ok(), "rename project").toBeTruthy();
  await page.goto(`${BASE}/chat`);
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
}

/** The initial-password notice strip above the conversation — the banner, not any other notice. */
const banner = (page) => page.locator("[data-banner]").filter({ hasText: BANNER });

/**
 * The account menu, then 设置, then 账户, then the row's own 修改密码 — the way a reader opens
 * this dialog from Settings (the banner's 去修改 is the other way, exercised on its own).
 */
async function openFromSettings(page, accountName) {
  await page.getByRole("button", { name: accountName }).last().click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "设置" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "账户", exact: true }).click();
  await settings.getByRole("button", { name: "修改密码", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "修改密码" });
  await expect(dialog).toBeVisible();
  return dialog;
}

/**
 * The dialog's three fields, by the name a screen reader announces them. The current-password
 * field carries a "?" whose trigger is named 说明：当前密码, so the role is part of the locator:
 * label text alone matches the trigger too.
 */
const currentField = (dialog) => dialog.getByRole("textbox", { name: /^当前密码/ });
const newField = (dialog) => dialog.getByRole("textbox", { name: /^新密码/ });
const confirmField = (dialog) => dialog.getByRole("textbox", { name: /^确认新密码/ });

/** What the server stores for this account, read back the way the app reads it. */
async function storedUser(page) {
  return (await (await page.request.get(`${BASE}/api/me`)).json()).user;
}

test("the initial-password banner opens the dialog, and dismissing it is remembered", async ({
  page,
}) => {
  const userId = freshUserId("banner");
  await openShell(page, userId);

  // An admin-set password is unclaimed: the strip above the conversation says so, naming the one
  // account it is about.
  const strip = banner(page);
  await expect(strip).toHaveCount(1);
  await expect(strip).toContainText(BANNER);

  // Its 去修改 is the direct way into the dialog.
  await strip.getByRole("button", { name: "去修改", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "修改密码" });
  await expect(dialog).toBeVisible();
  // A password-established session typed an old password once, so all three fields are here —
  // the server would refuse the request if the form left the old one out.
  await expect(currentField(dialog)).toHaveValue("");
  await expect(newField(dialog)).toHaveValue("");
  await expect(confirmField(dialog)).toHaveValue("");

  // Cancel is not a dismissal: nothing changed, so the banner still says the password is initial.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(strip).toHaveCount(1);

  // The X remembers itself per account: the write is a pref, so it is read back from the server,
  // and it says nothing about the password — which is still the initial one.
  await strip.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(strip).toHaveCount(0);
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`${BASE}/api/me/prefs`)).json()).prefs
          .initialPasswordBannerDismissed,
    )
    .toBe(true);
  expect((await storedUser(page)).passwordIsInitial).toBe(true);

  // A reload starts from the stored answer: no flash of a banner that was already dismissed.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  // Settings is the other entrance, and it does not depend on the banner: the Account page is
  // still there and its row still opens the same dialog, empty.
  const reopened = await openFromSettings(page, userId);
  await expect(currentField(reopened)).toHaveValue("");
  await expect(newField(reopened)).toHaveValue("");
  await expect(reopened.getByRole("button", { name: "取消", exact: true })).toBeVisible();
});

test("the form refuses empty fields and a mistyped confirmation before asking the server", async ({
  page,
}) => {
  const userId = freshUserId("form");
  await openShell(page, userId);
  const dialog = await openFromSettings(page, userId);

  // Nothing leaves the browser unless all three fields are filled and the two new ones agree.
  const writes = [];
  page.on("request", (r) => {
    if (r.method() === "PUT" && r.url().endsWith("/api/me/password")) writes.push(r.postDataJSON());
  });
  const save = dialog.getByRole("button", { name: "保存", exact: true });

  await save.click();
  // Each empty field is marked and carries its own sentence — not one message under the dialog.
  await expect(dialog.getByRole("alert")).toHaveCount(3);
  await expect(dialog.getByRole("alert").filter({ hasText: "此项必填" })).toHaveCount(3);
  for (const field of [currentField(dialog), newField(dialog), confirmField(dialog)]) {
    await expect(field).toHaveAttribute("aria-invalid", "true");
  }

  // A mistyped confirmation is the confirmation's fault alone.
  await currentField(dialog).fill(INITIAL);
  await newField(dialog).fill("changed-pass-1");
  await confirmField(dialog).fill("changed-pass-2");
  await save.click();
  await expect(dialog.getByRole("alert")).toHaveCount(1);
  await expect(dialog.getByRole("alert")).toHaveText("两次输入的新密码不一致");
  await expect(confirmField(dialog)).toHaveAttribute("aria-invalid", "true");
  await expect(currentField(dialog)).not.toHaveAttribute("aria-invalid", "true");
  await expect(newField(dialog)).not.toHaveAttribute("aria-invalid", "true");

  // Correcting the confirmation clears the sentence while typing; the fields keep what was typed.
  await confirmField(dialog).fill("changed-pass-1");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(confirmField(dialog)).not.toHaveAttribute("aria-invalid", "true");
  await expect(currentField(dialog)).toHaveValue(INITIAL);
  await expect(newField(dialog)).toHaveValue("changed-pass-1");

  // Cancelling is a discard, and reopening starts from empty boxes — including the secret typed
  // into them.
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const again = page.getByRole("dialog", { name: "设置" });
  await again.getByRole("button", { name: "修改密码", exact: true }).click();
  const reopened = page.getByRole("dialog", { name: "修改密码" });
  await expect(reopened).toBeVisible();
  await expect(currentField(reopened)).toHaveValue("");
  await expect(newField(reopened)).toHaveValue("");
  await expect(confirmField(reopened)).toHaveValue("");
  await expect(reopened.getByRole("alert")).toHaveCount(0);

  expect(writes).toEqual([]);
});

test("each server refusal lands under the field it is about, and the same Save retries", async ({
  page,
}) => {
  const userId = freshUserId("codes");
  await openShell(page, userId);
  const dialog = await openFromSettings(page, userId);

  const writes = [];
  page.on("request", (r) => {
    if (r.method() === "PUT" && r.url().endsWith("/api/me/password")) writes.push(r.postDataJSON());
  });
  const save = dialog.getByRole("button", { name: "保存", exact: true });

  // password_mismatch is about the CURRENT password: the sentence sits under it, the boxes keep
  // what was typed, and the dialog stays open for the retry.
  await currentField(dialog).fill("definitely-wrong-1");
  await newField(dialog).fill("changed-pass-1");
  await confirmField(dialog).fill("changed-pass-1");
  await save.click();
  await expect(dialog.getByRole("alert")).toHaveText("当前密码不正确。");
  await expect(currentField(dialog)).toHaveAttribute("aria-invalid", "true");
  await expect(newField(dialog)).not.toHaveAttribute("aria-invalid", "true");
  await expect(dialog).toBeVisible();
  await expect(currentField(dialog)).toHaveValue("definitely-wrong-1");
  await expect(newField(dialog)).toHaveValue("changed-pass-1");

  // invalid_password is about the NEW password: fixing the current one moves the sentence, and
  // the earlier one goes with it.
  await currentField(dialog).fill(INITIAL);
  await newField(dialog).fill("short");
  await confirmField(dialog).fill("short");
  await save.click();
  await expect(dialog.getByRole("alert")).toHaveText("密码至少 8 位。");
  await expect(newField(dialog)).toHaveAttribute("aria-invalid", "true");
  await expect(currentField(dialog)).not.toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByText("当前密码不正确。")).toHaveCount(0);

  // The same Save retries: a valid pair lands, the dialog closes, and the account is claimed.
  await newField(dialog).fill("changed-pass-1");
  await confirmField(dialog).fill("changed-pass-1");
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect((await storedUser(page)).passwordIsInitial).toBe(false);

  // Both refusals and the one that landed carried the same two-field body, and nothing else.
  expect(writes).toEqual([
    { oldPassword: "definitely-wrong-1", newPassword: "changed-pass-1" },
    { oldPassword: INITIAL, newPassword: "short" },
    { oldPassword: INITIAL, newPassword: "changed-pass-1" },
  ]);
});

test("a landed change clears the banner, survives a reload, and only the new password signs in", async ({
  page,
}) => {
  const userId = freshUserId("land");
  await openShell(page, userId);
  const strip = banner(page);
  await expect(strip).toHaveCount(1);

  await strip.getByRole("button", { name: "去修改", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "修改密码" });
  await currentField(dialog).fill(INITIAL);
  await newField(dialog).fill("changed-pass-4");
  await confirmField(dialog).fill("changed-pass-4");
  await dialog.getByRole("button", { name: "保存", exact: true }).click();

  // The dialog closes on its own and the flag the banner reads was refetched with the save.
  await expect(dialog).toHaveCount(0);
  await expect(strip).toHaveCount(0);
  expect((await storedUser(page)).passwordIsInitial).toBe(false);

  // A password change does not sign this window out: a reload keeps the session and shows no
  // banner, because there is nothing left to nag about.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Adelie" })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  // The login page's own button would be the other way this window could be showing: it is not.
  await expect(page.getByRole("button", { name: "登录", exact: true })).toHaveCount(0);

  // The old password is gone and the new one is the account's: checked from contexts of their own,
  // so neither answer rides on the session above.
  const oldCtx = await request.newContext();
  const oldLogin = await oldCtx.post(`${BASE}/api/auth/login`, {
    data: { userId, password: INITIAL },
  });
  expect(oldLogin.status(), await oldLogin.text()).toBe(401);
  await oldCtx.dispose();

  const newCtx = await request.newContext();
  const newLogin = await newCtx.post(`${BASE}/api/auth/login`, {
    data: { userId, password: "changed-pass-4" },
  });
  expect(newLogin.ok(), await newLogin.text()).toBeTruthy();
  const me = await (await newCtx.get(`${BASE}/api/me`)).json();
  expect(me.user.passwordIsInitial).toBe(false);
  await newCtx.dispose();
});
