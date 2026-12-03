/**
 * The animated pet, in the real page: a clip decodes (the manifest was there and the stage took
 * over), the right-click menu opens and stays inside the window, and the panel is the menu's.
 *
 * The animation set is desktop-only (packages/desktop/assets/pet-anim, mapped into the packaged
 * web-dist by electron-builder), so the e2e harness — which serves packages/web/dist — does not
 * have it and this spec skips itself. To run it for real, stage the set into the web dist first:
 *
 *   ln -sfn ../../desktop/assets/pet-anim packages/web/dist/pet-anim
 */
import { test, expect } from "@playwright/test";
import { provisionAndLogin } from "./auth.mjs";

const BASE = process.env.BASE_URL;

test("the pet plays clips and answers a right-click", async ({ page }) => {
  // The response has to BE the manifest: an install without the set answers unknown paths with
  // the SPA's index.html (status 200), so a status check alone would run the rest of this spec
  // against a page that never plays a clip.
  const manifest = await page.request.get(`${BASE}/pet-anim/manifest.json`);
  const body = manifest.ok() ? await manifest.json().catch(() => null) : null;
  test.skip(body?.version !== 1, "no pet-anim set staged into this web dist (see the header)");

  await provisionAndLogin(page.request, "petanim", "password123");
  // The shell's resting window at the medium size (packages/desktop/src/pet-window.ts).
  await page.setViewportSize({ width: 260, height: 277 });
  await page.goto("/pet");

  // The stage renders two videos (A/B cross-fade) once the manifest loaded.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const videos = [...document.querySelectorAll("video")];
          return videos.some((v) => v.readyState >= 2 && v.videoWidth === 640);
        }),
      { timeout: 20_000 },
    )
    .toBe(true);

  await page.waitForTimeout(600);
  const pet = page.locator('[role="button"][aria-label]').last();

  await pet.click({ button: "right" });
  await expect(page.getByText("表演一个")).toBeVisible();
  await page.getByText("表演一个").click();
  await expect(page.getByText("写代码")).toBeVisible();

  // The menu is the window's, not the screen's: it must not overflow the 260×277 it was drawn in.
  const box = await page.getByRole("menu").boundingBox();
  expect(box).not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(260);
  expect(box.y + box.height).toBeLessThanOrEqual(277);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  // The panel is the menu's "看看状态"; the pet stays visible under it. (The shell grows the
  // window for the panel; a browser tab is stuck at the resting size and scrolls instead.)
  await pet.click({ button: "right" });
  await page.getByText("看看状态").click();
  await expect(page.getByText("模型余额", { exact: true })).toBeVisible();
  await pet.click();
  await expect(page.getByText("模型余额", { exact: true })).toHaveCount(0);

  // The stage is the square the clips are cropped to, and the video is scaled beyond it.
  const sizes = await page.evaluate(() => {
    const stage = document.querySelector('[role="button"][aria-label]');
    const video = [...document.querySelectorAll("video")].find((v) => v.readyState >= 2);
    if (stage === null || video === undefined) return null;
    const s = stage.getBoundingClientRect();
    const rect = video.getBoundingClientRect();
    return {
      stage: [Math.round(s.width), Math.round(s.height)],
      video: [Math.round(rect.width), Math.round(rect.height)],
    };
  });
  expect(sizes).not.toBeNull();
  expect(sizes.stage[0]).toBe(sizes.stage[1]);
  expect(sizes.video[0]).toBeGreaterThan(sizes.stage[0]);
});
