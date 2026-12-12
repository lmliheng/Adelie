/**
 * The settings rail reads its labels in full: every entry of the left column fits its row, in
 * both dictionaries, at the dialog's widest and at `sm` — the breakpoint where the rail becomes
 * that fixed-width column beside the pane.
 *
 * Why a browser: the rail's width is layout. `NavRow` clips its label (`truncate`), so an entry
 * wider than the row loses its tail to an ellipsis and the reader has no other way to read the
 * page's name. The English dictionary is the long one: "Keyboard shortcuts" measured 129px of
 * label inside a 176px rail (`sm:w-44`), whose row padding and glyph leave the label 107px — the
 * ellipsis was always there, and nothing in vitest can see a box.
 *
 * The two widths are the two postures the rail takes above the breakpoint-vs-at-it pair the
 * narrow spec covers: the dialog is `sm:max-w-3xl`, so at 1280 the rail keeps its fixed width
 * while the pane grows, and at 640 the dialog itself is squeezed to the viewport — the label's
 * share must survive both.
 */
import { test, expect } from "@playwright/test";
import { ADMIN_ID, ADMIN_PASSWORD, login } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const MOCK = process.env.MOCK_URL;

/**
 * Sign in as the seeded administrator and make sure the Project has a model (the onboarding
 * overlay covers the page without one). The model row is ADDED to the table rather than swapping
 * it out: the suite shares one data root, and other specs' rows must survive this one.
 */
async function ready(page, lang) {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  const projectId = (await (await page.request.get(`${BASE}/api/projects`)).json()).projects[0]
    .projectId;
  const held = (await (await page.request.get(`${BASE}/api/projects/${projectId}/models`)).json())
    .models;
  const rows = new Map(
    held.map((m) => [`${m.provider}/${m.modelId}`, { provider: m.provider, modelId: m.modelId }]),
  );
  rows.set("custom/claude-4-8", {
    provider: "custom",
    modelId: "claude-4-8",
    apiKey: "sk-mock",
    baseUrl: MOCK,
    contextWindow: 200000,
  });
  const put = await page.request.put(`${BASE}/api/projects/${projectId}/models`, {
    data: {
      defaultModel: { provider: "custom", modelId: "claude-4-8" },
      models: [...rows.values()],
    },
  });
  expect(put.ok(), "put models").toBeTruthy();
  // The stored choice, before the app boots: without one the interface is Chinese whatever the
  // device language says.
  await page.addInitScript((stored) => localStorage.setItem("penguin.lang", stored), lang);
}

/** The settings dialog, opened the way a person opens it: the user menu, then the dialog. */
async function openSettings(page, title, settingsItem) {
  await page.getByRole("button", { name: ADMIN_ID }).last().click();
  await page.getByRole("menuitem", { name: settingsItem, exact: true }).click();
  const settings = page.getByRole("dialog", { name: title });
  await expect(settings).toBeVisible();
  return settings;
}

/** Every rail row whose label the row cuts off, with the numbers that say so. */
async function cutLabels(rail) {
  return rail.getByRole("button").evaluateAll((els) =>
    els
      .map((el) => {
        const label = el.querySelector("span.truncate");
        if (label === null) return { text: (el.textContent ?? "").trim(), cut: true };
        return {
          text: (label.textContent ?? "").trim(),
          client: Math.round(label.clientWidth),
          scroll: Math.round(label.scrollWidth),
          cut: label.scrollWidth > label.clientWidth + 1,
        };
      })
      .filter((row) => row.cut),
  );
}

test("every settings rail label fits its row in English, at 1280 and at 640", async ({ page }) => {
  await ready(page, "en");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("en");
  const settings = await openSettings(page, "Settings", "Settings");
  const rail = settings.getByRole("navigation", { name: "Settings" });

  // The full rail, so an empty match cannot pass the assertion below: the pages an admin gets on
  // a server build, the two groups' headings included.
  const rows = rail.getByRole("button");
  await expect(rows).toHaveCount(18);
  await expect(rail.getByRole("button", { name: "Keyboard shortcuts", exact: true })).toBeVisible();
  await expect(rail.getByRole("button", { name: "Company mode", exact: true })).toBeVisible();

  // The label that used to end in an ellipsis, then every other one: none of them is cut.
  expect(await cutLabels(rail), "no cut label at 1280").toEqual([]);

  // The same dialog squeezed to the breakpoint: the rail is still the column, so the label keeps
  // only what the fixed width leaves it — the case `sm:w-44` failed at either width.
  await page.setViewportSize({ width: 640, height: 900 });
  await expect(settings).toBeVisible();
  expect(await cutLabels(rail), "no cut label at 640").toEqual([]);
});

test("every settings rail label fits its row in Chinese, at 1280 and at 640", async ({ page }) => {
  await ready(page, "zh");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("zh-CN");
  const settings = await openSettings(page, "设置", "设置");
  const rail = settings.getByRole("navigation", { name: "设置" });

  const rows = rail.getByRole("button");
  await expect(rows).toHaveCount(18);
  await expect(rail.getByRole("button", { name: "快捷键", exact: true })).toBeVisible();
  expect(await cutLabels(rail), "no cut label at 1280").toEqual([]);

  await page.setViewportSize({ width: 640, height: 900 });
  await expect(settings).toBeVisible();
  expect(await cutLabels(rail), "no cut label at 640").toEqual([]);
});
