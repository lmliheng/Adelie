/**
 * Regression: forgetting a device is asked in a confirmation card. A refused DELETE leaves the
 * card open with the phone still listed — and the reason used to land in the page-level error
 * strip, which sits behind the card's overlay while the card is still on screen. Now the reason
 * is drawn inside the card, under its sentence and above the button that retries it, in the
 * app's words (the refusal code's sentence, not the server's English message); closing the card
 * and opening a new question clears it.
 *
 * A fake bridge (same wire protocol as devices.spec.mjs) reports two throwaway phones on its own
 * socket; the DELETE itself is stubbed so the refusals are deterministic — the retry goes to the
 * real server and forgets the phone for good.
 */
import fs from "node:fs";
import net from "node:net";
import { test, expect } from "@playwright/test";
import { login, ADMIN_ID, ADMIN_PASSWORD } from "./auth.mjs";

const BASE = process.env.BASE_URL;
const HOME = process.env.ADELIE_HOME;
if (!HOME) throw new Error("ADELIE_HOME is not set — the runner exports the served data root");
const ENDPOINT = `${HOME.replace(/[\\/]+$/, "")}/run/device-bridge.sock`;

const DEVICE_A = { id: "android-FORGET-A", name: "Pixel Forget A (e2e)", serial: "FORGEA" };
const DEVICE_B = { id: "android-FORGET-B", name: "Pixel Forget B (e2e)", serial: "FORGEB" };

/** The sentence the card draws: the app's words plus the localized text for the code. */
const REFUSED = "没能移除这台设备，它仍在列表里：服务器内部错误，请稍后重试。";

class FakeBridge {
  constructor(socket) {
    this.socket = socket;
    this.buffer = "";
    this.seen = [];
    socket.on("data", (chunk) => {
      this.buffer += chunk.toString("utf8");
      let index = this.buffer.indexOf("\n");
      while (index !== -1) {
        const line = this.buffer.slice(0, index);
        this.buffer = this.buffer.slice(index + 1);
        if (line.trim() !== "") this.receive(JSON.parse(line));
        index = this.buffer.indexOf("\n");
      }
    });
  }

  receive(frame) {
    this.seen.push(frame);
    if (frame.t === "ping") this.send({ t: "pong" });
  }

  send(frame) {
    this.socket.write(`${JSON.stringify(frame)}\n`);
  }

  async waitForFrame(match, what) {
    const deadline = Date.now() + 10_000;
    for (;;) {
      const hit = this.seen.find(match);
      if (hit !== undefined) return hit;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  close() {
    this.socket.destroy();
  }

  static async connect(devices) {
    expect(fs.existsSync(ENDPOINT), `bridge socket at ${ENDPOINT}`).toBeTruthy();
    const socket = net.connect(ENDPOINT);
    await new Promise((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("error", reject);
    });
    const bridge = new FakeBridge(socket);
    bridge.send({
      t: "hello",
      bridge: {
        id: "bridge-e2e-forget",
        name: "Forget computer",
        kind: "desktop",
        version: "0.8.8",
        protocol: 1,
        capabilities: ["info:read", "apps:read"],
      },
    });
    await bridge.waitForFrame((frame) => frame.t === "hello_ok", "the handshake");
    const at = new Date().toISOString();
    bridge.send({
      t: "devices",
      devices: devices.map((device) => ({
        id: device.id,
        kind: "android",
        name: device.name,
        serial: device.serial,
        transport: "usb",
        platform: "Android 15",
        state: "online",
        capabilities: ["info:read", "apps:read"],
      })),
    });
    for (const device of devices) {
      bridge.send({
        t: "snapshot",
        deviceId: device.id,
        snapshot: {
          static: { at, data: { serial: device.serial, buildId: "AP4A.250105.002" } },
          dynamic: {
            at,
            data: {
              foreground: "com.android.settings",
              power: { level: 87, charging: false, health: "good", temperatureC: 31.2 },
              screen: {
                widthPx: 1080,
                heightPx: 2400,
                densityDpi: 420,
                refreshHz: 120,
                orientation: "portrait",
                locked: false,
              },
              network: { wifi: { ssid: "lab-5g", rssi: -52 }, addresses: ["192.168.1.23"] },
              storage: { usedBytes: 43_000_000_000, totalBytes: 128_000_000_000 },
              memory: { availableBytes: 3_100_000_000, totalBytes: 7_900_000_000 },
            },
          },
        },
      });
    }
    return bridge;
  }
}

let bridge;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  bridge = await FakeBridge.connect([DEVICE_A, DEVICE_B]);
});

test.afterAll(() => {
  bridge.close();
});

const cardNamed = (page, name) => page.getByRole("listitem").filter({ hasText: name });

/** The DELETE the test holds open: answers the server's own error envelope while `fail` is set. */
async function holdForget(page, deviceId, state) {
  await page.route(`**/api/projects/default_project/devices/${deviceId}`, (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    state.hits += 1;
    if (!state.fail) return route.fallback();
    return route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "internal", message: "device registry is locked" } }),
    });
  });
}

/** Opens the confirmation for a phone's "移除设备" button and returns the dialog. */
async function openForget(page, name) {
  const phone = cardNamed(page, name);
  await expect(phone).toBeVisible();
  await phone.getByRole("button").first().click();
  const forget = phone.getByRole("button", { name: "移除设备" });
  await expect(forget).toBeVisible();
  await forget.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return { phone, dialog };
}

test("a refused forget keeps its reason inside the confirmation, then a retry forgets the phone", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto(`${BASE}/devices`);
  const state = { fail: true, hits: 0 };
  await holdForget(page, DEVICE_A.id, state);

  const { phone, dialog } = await openForget(page, DEVICE_A.name);
  await dialog.getByRole("button", { name: "移除设备" }).click();

  // The card stays open and says why, in the app's words — not the server's English message.
  const sentence = dialog.getByRole("alert");
  await expect(sentence).toHaveText(REFUSED);
  await expect(dialog).toBeVisible();
  await expect(phone).toBeVisible();
  // The page-level error strip behind the card must not carry it (nor a notification).
  await expect(page.locator(".ui-notice").filter({ hasText: "移除失败" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "通知" }).getByRole("button")).toHaveCount(0);
  expect(state.hits).toBe(1);

  // Six seconds is how long a toast lives; this sentence has to still be there.
  await page.waitForTimeout(6500);
  await expect(sentence).toHaveText(REFUSED);

  // Let the same button retry: the phone is forgotten and the card closes.
  state.fail = false;
  await dialog.getByRole("button", { name: "移除设备" }).click();
  await expect(dialog).toBeHidden();
  await expect(phone).toHaveCount(0);
  expect(state.hits).toBe(2);
});

test("closing the refused confirmation and opening it again starts with no reason", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto(`${BASE}/devices`);
  const state = { fail: true, hits: 0 };
  await holdForget(page, DEVICE_B.id, state);

  const { phone, dialog } = await openForget(page, DEVICE_B.name);
  await dialog.getByRole("button", { name: "移除设备" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(REFUSED);

  // Cancel: the card goes, the phone stays, and the question starts clean next time.
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).toBeHidden();
  await expect(phone).toBeVisible();

  await phone.getByRole("button", { name: "移除设备" }).click();
  const again = page.getByRole("dialog");
  await expect(again).toBeVisible();
  await expect(again.getByRole("alert")).toHaveCount(0);

  // Retry from the fresh card: this time the real server forgets the phone.
  state.fail = false;
  await again.getByRole("button", { name: "移除设备" }).click();
  await expect(again).toBeHidden();
  await expect(phone).toHaveCount(0);
  expect(state.hits).toBe(2);
});
