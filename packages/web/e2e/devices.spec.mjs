/**
 * The Devices page: the phones a device bridge reported, drawn as cards.
 *
 * A fake bridge connects to the socket the platform opened (the data root's
 * `run/device-bridge.sock`, the path `@adelie/device`'s `bridgeEndpoint` gives on every platform
 * but Windows) and speaks the protocol's JSON lines: `hello`, then a device and its readings.
 * What the bridge says is the only data source the page has, so a phone on screen proves the
 * whole chain — socket, registry, view.
 *
 * - An admin reads a card and its detail: the state line, the battery figure on the folded card,
 *   and inside — serial, platform, power, screen, network, and the audit trail that starts at
 *   `paired`.
 * - "添加设备" asks the bridge to start wireless pairing and draws the QR once the bridge answers.
 * - A member sees the same card but none of the admin actions (pair, permissions, forget).
 * - A bridge that goes away leaves its phone offline with the reason in its trail; the phone of
 *   a bridge that stayed keeps saying 在线, and the page-wide "no bridge" notice stays away.
 * - The same bridge id coming back puts its phone online again without pairing it anew, and the
 *   trail keeps the drop and appends the return.
 * - A phone that comes online while the reader is elsewhere in the app says so in a toast — once,
 *   and not for the phone that was already connected when the app opened.
 * - A bridge whose machine has no adb raises one notice: the page's own sentence, with the
 *   bridge's line under it as a note rather than glued into it.
 */
import fs from "node:fs";
import net from "node:net";
import { test, expect, request } from "@playwright/test";
import { login, provisionAndLogin, ADMIN_ID, ADMIN_PASSWORD } from "./auth.mjs";

const BASE = process.env.BASE_URL;
/** run.sh exports the served data root; the bridge's socket sits in its `run/`. */
const HOME = process.env.ADELIE_HOME;
if (!HOME) throw new Error("ADELIE_HOME is not set — the runner exports the served data root");
const ENDPOINT = `${HOME.replace(/[\\/]+$/, "")}/run/device-bridge.sock`;

const DEVICE_ID = "android-E2E1";
const DEVICE_NAME = "Pixel 8 (e2e)";

/**
 * The bridge and the phone the cases below read. `connect()` takes overrides so a throwaway
 * bridge can own its own phone — the last case drops one, and the shared bridge must survive it.
 */
const IDENTITY = {
  bridge: { id: "bridge-e2e", name: "This computer", kind: "desktop", version: "0.8.8" },
  device: { id: DEVICE_ID, name: DEVICE_NAME, serial: "E2E1" },
};

/** One frame per line; an uninteresting line is not an error, the host may send `ping` anytime. */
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

  /** Resolves once a frame the predicate names has arrived — current or later. */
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

  static async connect(identity = IDENTITY) {
    // The server starts listening before the first page load; a missing socket here means the
    // platform differs from what this spec assumes, and the failure should say so.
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
        ...identity.bridge,
        protocol: 1,
        capabilities: ["info:read", "apps:read", "screen:view", "notifications:read"],
      },
    });
    await bridge.waitForFrame((frame) => frame.t === "hello_ok", "the handshake");
    const at = new Date().toISOString();
    bridge.send({
      t: "devices",
      devices: [
        {
          id: identity.device.id,
          kind: "android",
          name: identity.device.name,
          serial: identity.device.serial,
          transport: "usb",
          platform: "Android 15",
          state: "online",
          capabilities: ["info:read", "apps:read", "screen:view", "notifications:read"],
        },
      ],
    });
    bridge.send({
      t: "snapshot",
      deviceId: identity.device.id,
      snapshot: {
        static: { at, data: { serial: identity.device.serial, buildId: "AP4A.250105.002" } },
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
    return bridge;
  }
}

let bridge;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  bridge = await FakeBridge.connect();
});

test.afterAll(() => {
  bridge.close();
});

/** The card for the reported phone — the list's only item, matched on its name. */
const card = (page) => page.getByRole("listitem").filter({ hasText: DEVICE_NAME });
/** Any card by its name — the last case has two phones on screen. */
const cardNamed = (page, name) => page.getByRole("listitem").filter({ hasText: name });

/**
 * The row `GET …/devices` returns for `id`: the server's state, read through the page's own
 * request context. The page polls that list every 15 s, so a case waits on the server here and
 * reloads once, rather than sitting out a poll.
 */
async function listedDevice(page, id) {
  const res = await page.request.get(`${BASE}/api/projects/default_project/devices`);
  const body = await res.json();
  return body.devices.find((device) => device.id === id);
}

test("an admin reads the card and unfolds it into the readings the bridge sent", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto(`${BASE}/devices`);
  const phone = card(page);
  await expect(phone).toBeVisible();
  // The folded card is two lines: name + battery, state + platform + last seen + id.
  await expect(phone.getByText("87%")).toBeVisible();
  await expect(phone.getByText("在线", { exact: true })).toBeVisible();
  await expect(phone.getByText("USB")).toBeVisible();

  await phone.getByRole("button").first().click();
  // Overview, power, screen and network come from the static and dynamic layers.
  await expect(phone.getByText("序列号")).toBeVisible();
  await expect(phone.getByText("E2E1").first()).toBeVisible();
  await expect(phone.getByText("AP4A.250105.002")).toBeVisible();
  await expect(phone.getByText("31.2 °C")).toBeVisible();
  await expect(phone.getByText("1080×2400")).toBeVisible();
  await expect(phone.getByText("lab-5g")).toBeVisible();
  await expect(phone.getByText("-52 dBm")).toBeVisible();
  // The trail starts at the moment the bridge first reported it — named in the page's words,
  // not the writer's identifier (`paired`), and attributed to the system rather than to it.
  // («系统» is also the overview's label for the platform, so the row is matched as a whole.)
  await expect(phone.getByText("最近操作")).toBeVisible();
  const firstRow = phone.locator("li").filter({ hasText: "接入" });
  await expect(firstRow).toContainText("接入");
  await expect(firstRow).toContainText("系统");
});

test("adding a phone asks the bridge for a pairing code and draws the QR it answers with", async ({
  page,
}) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto(`${BASE}/devices`);
  await card(page).waitFor();
  await page.getByRole("button", { name: "添加设备" }).first().click();

  // The page says it is waiting until the bridge answers; the bridge answers `pair.wifi.start`.
  const command = await bridge.waitForFrame(
    (frame) => frame.t === "command" && frame.command?.op === "pair.wifi.start",
    "the pairing command",
  );
  bridge.send({
    t: "result",
    result: {
      id: command.command.id,
      ok: true,
      data: {
        pairing: {
          qr: "WIFI:T:ADB;S:adb-e2e;P:123456;;",
          serviceName: "adb-e2e",
          code: "123456",
          expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
        },
      },
    },
  });

  await expect(page.getByRole("img", { name: "无线接入一台手机" })).toBeVisible();
  await expect(page.getByText("配对码 123456")).toBeVisible();
});

test("a member reads the card but is offered no admin action", async ({ page }) => {
  const member = "deviceviewer";
  await provisionAndLogin(page.request, member, "password123");

  // An admin has to make the Project a member and grant the device to it; both are idempotent.
  const admin = await request.newContext();
  await login(admin, ADMIN_ID, ADMIN_PASSWORD);
  await admin.post(`${BASE}/api/projects/default_project/members`, { data: { userId: member } });
  await admin.post(`${BASE}/api/projects/default_project/devices/${DEVICE_ID}/grants`, {
    data: { projectId: "default_project" },
  });
  await admin.dispose();

  await page.goto(`${BASE}/devices`);
  const phone = card(page);
  await expect(phone).toBeVisible();
  await expect(page.getByRole("button", { name: "添加设备" })).toHaveCount(0);

  await phone.getByRole("button").first().click();
  await expect(phone.getByText("序列号")).toBeVisible();
  await expect(phone.getByRole("button", { name: "权限…" })).toHaveCount(0);
  await expect(phone.getByRole("button", { name: "移除设备" })).toHaveCount(0);
  // Reads are on by default; writes need a capability this device has not been granted.
  await expect(phone.getByRole("button", { name: "截图" })).toBeDisabled();
  await expect(phone.getByRole("button", { name: "通知" })).toBeDisabled();
});

test("a bridge that goes away leaves its phone offline, with the reason in its trail", async ({
  page,
}) => {
  // Its own bridge and its own phone: dropping this socket is the only thing that changes, and
  // the bridge the cases above share keeps the other card online.
  const leavingName = "Pixel 7 (e2e)";
  const leavingId = "android-E2E2";
  const leaving = await FakeBridge.connect({
    bridge: {
      id: "bridge-e2e-leaving",
      name: "Leaving computer",
      kind: "desktop",
      version: "0.8.8",
    },
    device: { id: leavingId, name: leavingName, serial: "E2E2" },
  });

  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto(`${BASE}/devices`);
  const going = cardNamed(page, leavingName);
  await expect(going).toBeVisible();
  await expect(going.getByText("在线", { exact: true })).toBeVisible();
  // A live bridge earns no badge — the badge is about the bridge, not about the phone.
  await expect(going.getByText("桥接离线")).toHaveCount(0);

  leaving.close();

  // The server notices the closed socket by itself; wait for it through the list the page reads
  // rather than sitting out the page's 15 s poll. Then reload — the list a reload fetches is the
  // same request, with the state the server just wrote.
  await expect
    .poll(async () => (await listedDevice(page, leavingId))?.bridgeOnline, {
      message: "the server marks the phone's bridge offline",
    })
    .toBe(false);
  await page.reload();

  await expect(going.getByText("桥接离线")).toBeVisible();
  await expect(going.getByText("离线", { exact: true })).toBeVisible();
  // The other bridge is still here, so the page-wide "no bridge connected" notice must stay away.
  await expect(page.getByText("设备桥没有连上")).toHaveCount(0);
  // The phone that stayed says nothing changed about its bridge.
  await expect(card(page).getByText("桥接离线")).toHaveCount(0);
  await expect(card(page).getByText("在线", { exact: true })).toBeVisible();

  await going.getByRole("button").first().click();
  await expect(going.getByText("最近操作")).toBeVisible();
  // The newest row is this drop. The trail is append-only, so a rerun on the same data root
  // leaves an older 「设备桥断开」 underneath — the newest row is what this run wrote.
  const rows = going.locator("li");
  await expect(rows.first()).toContainText("设备桥断开");
  await expect(rows.first()).toContainText("系统");
});

test("a bridge that comes back puts its phone online again without pairing it anew", async ({
  page,
}) => {
  // Its own bridge and phone again: closing and reopening this socket is the only thing that
  // changes, so the phone that left in the case above is not involved.
  const returningName = "Pixel 6 (e2e)";
  const returningId = "android-E2E3";
  const identity = {
    bridge: {
      id: "bridge-e2e-returning",
      name: "Returning computer",
      kind: "desktop",
      version: "0.8.8",
    },
    device: { id: returningId, name: returningName, serial: "E2E3" },
  };
  let returning = await FakeBridge.connect(identity);

  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto(`${BASE}/devices`);
  const phone = cardNamed(page, returningName);
  await expect(phone.getByText("在线", { exact: true })).toBeVisible();

  returning.close();
  await expect
    .poll(async () => (await listedDevice(page, returningId))?.bridgeOnline, {
      message: "the server marks the returning phone's bridge offline",
    })
    .toBe(false);

  // The same bridge id comes back. Its report is what moves the phone, so the server has to
  // recognise the device rather than pair it a second time.
  returning = await FakeBridge.connect(identity);
  await expect
    .poll(
      async () => {
        const device = await listedDevice(page, returningId);
        return device === undefined ? undefined : [device.bridgeOnline, device.state];
      },
      { message: "the server marks the phone online again" },
    )
    .toEqual([true, "online"]);
  await page.reload();

  await expect(phone.getByText("在线", { exact: true })).toBeVisible();
  // Its bridge is back, so the badge the drop earned is gone.
  await expect(phone.getByText("桥接离线")).toHaveCount(0);
  // The phone of the bridge this case never touched is still online.
  await expect(card(page).getByText("在线", { exact: true })).toBeVisible();

  await phone.getByRole("button").first().click();
  await expect(phone.getByText("最近操作")).toBeVisible();
  // The newest row is the report that brought it back — a state change, so it reads as the
  // state's own word, attributed to the system. Under it the drop it came back from: the trail
  // is append-only, a return is a new row, not a rewrite of the old ones.
  const rows = phone.locator("li");
  await expect(rows.first()).toContainText("在线");
  await expect(rows.first()).toContainText("系统");
  await expect(rows.nth(1)).toContainText("设备桥断开");

  // No second pairing, anywhere in the trail — the first sight is the only 接入 row.
  const events = await page.request.get(
    `${BASE}/api/projects/default_project/devices/${returningId}/events`,
  );
  const paired = (await events.json()).events.filter((event) => event.action === "paired");
  expect(paired).toHaveLength(1);

  // The socket is this case's alone; the shared bridge is closed in `afterAll`.
  returning.close();
});

test("a phone that comes online says so wherever the reader is", async ({ page }) => {
  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  // The app opens on the Devices page; its first list read is the baseline, so the phone the
  // shared bridge reported before this case stays quiet — a reload is not news.
  await page.goto(`${BASE}/devices`);
  await card(page).waitFor();
  // Both the page and the app-level watcher read the list at mount; let that baseline land
  // before another bridge turns up, or the newcomer would be part of it.
  await page.waitForTimeout(500);

  // Another computer plugs in its own phone while the reader is already here.
  const arrival = await FakeBridge.connect({
    bridge: {
      id: "bridge-e2e-arriving",
      name: "Other computer",
      kind: "desktop",
      version: "0.8.8",
    },
    device: { id: "android-E2E9", name: "Pixel 10 (e2e)", serial: "E2E9" },
  });

  // The toast follows the list's own 15-second beat, not a page reload.
  const toast = page.getByText("Pixel 10 (e2e) 已上线", { exact: true });
  await expect(toast).toBeVisible({ timeout: 30_000 });
  // It is a change, said once: the toast leaves by itself and the next reading does not repeat it.
  await expect(toast).toHaveCount(0, { timeout: 15_000 });

  arrival.close();
});

test("a bridge with no adb says so, with its own line as a note under the sentence", async ({
  page,
}) => {
  // The hub keeps the last `env` a bridge reported, instance-wide; the shared bridge is already
  // connected, so it can say what its machine has. This case runs last, so no other case sees
  // the notice it leaves behind.
  const said =
    "No adb found. Install Android platform-tools (or Android Studio), put adb on PATH, or set ADELIE_ADB_PATH.";
  bridge.send({
    t: "env",
    data: { adb: { found: false, path: null, version: null, source: "missing", message: said } },
  });

  await login(page.request, ADMIN_ID, ADMIN_PASSWORD);
  await page.goto(`${BASE}/devices`);

  // The lead is the page's own sentence — what to install and where to point it …
  const notice = page.locator(".ui-notice").filter({ hasText: "设备桥那台机器上找不到 adb" });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("ADELIE_ADB_PATH");
  // … and the bridge's own English line sits under it, whole. Glued together, as it used to be,
  // the lead would read 「设备桥没找到 adb：No adb found…」 — so that form must be gone.
  await expect(notice.getByText(said)).toBeVisible();
  await expect(page.getByText("设备桥没找到 adb")).toHaveCount(0);
  // One notice about adb, not one per line: a page-wide strip above the list.
  await expect(page.locator(".ui-notice").filter({ hasText: "No adb found" })).toHaveCount(1);
});
