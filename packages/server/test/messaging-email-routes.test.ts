/**
 * Email messaging routes — the send-only channel seen from HTTP, over a fake SMTP transport.
 *
 * The mailbox is bound by a form rather than a scan, so its PUT carries the whole contract:
 * the address and the authorization code are checked, the preset supplies the SMTP server,
 * the delivery address defaults to the mailbox, and the save records that address as the
 * binding's chat. That last part is this channel's one structural difference — a mailbox
 * never writes in, so nothing else would ever teach the bridge where to send — and the test
 * message below is what proves it, since it needs no inbound message first.
 *
 * The probe signs in and stops there: a test that mailed something would land in a stranger's
 * inbox the moment the address was mistyped.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type {
  EmailBindingResponse,
  EmailTestResponse,
  MessagingBindingsResponse,
} from "../src/api/types.js";
import type {
  EmailCredentials,
  EmailTransport,
  OutboundMail,
} from "../src/runtime/messaging/email-api.js";
import { forwardingTo } from "./fixtures/forwarding.js";
import { sessionRow, uniqueSessionId } from "./fixtures/session.js";
import { apiClient, createTestApp, provisionUser } from "./helpers.js";
import type { TestApp } from "./helpers.js";

const BASE = (sid: string) => `/api/sessions/${sid}/messaging/email`;
const PROJECT = "birder-default_project";

const ADDRESS = "liheng2137@126.com";
const AUTH_CODE = "MAE5KNDAWipZ2tu6";
const PUT_BODY = {
  address: ADDRESS,
  authCode: AUTH_CODE,
  provider: "126",
};

/**
 * The SMTP transport, recording what it was asked to do.
 *
 * `send` also signs in — the real client authenticates for both verbs — so the two lists are
 * kept apart: a credential probe must show up in `verified` and nowhere in `sent`.
 */
class FakeEmailTransport implements EmailTransport {
  readonly verified: EmailCredentials[] = [];
  readonly sent: OutboundMail[] = [];
  /** What the next `verify` answers; null means the code is accepted. */
  verifyError: Error | null = null;

  async verify(creds: EmailCredentials): Promise<void> {
    this.verified.push(creds);
    if (this.verifyError !== null) throw this.verifyError;
  }

  async send(creds: EmailCredentials, mail: OutboundMail): Promise<void> {
    this.verified.push(creds);
    this.sent.push(mail);
  }
}

describe("email messaging routes", () => {
  let t: TestApp;
  let api: ReturnType<typeof apiClient>;
  let fake: FakeEmailTransport;
  let SID: string;

  beforeAll(async () => {
    // One app serves the whole describe; each case swaps the transport behind the stand-in.
    t = await createTestApp({ emailTransport: forwardingTo(() => fake) });
    const { cookie } = await provisionUser(t.app, "birder");
    api = apiClient(t.app, cookie);
  });
  afterAll(async () => {
    await t.cleanup();
  });
  beforeEach(() => {
    fake = new FakeEmailTransport();
    SID = uniqueSessionId();
    t.deps.sessionsRepo.insert(sessionRow(SID, { projectId: PROJECT }));
  });
  afterEach(() => {
    for (const row of t.deps.messagingRepo.listAll()) t.deps.messaging.unbindSession(row.sessionId);
  });

  it("refuses a save with no mailbox, and one with no authorization code", async () => {
    const noAddress = await api.put(BASE(SID), { authCode: AUTH_CODE });
    expect(noAddress.status).toBe(400);

    const noCode = await api.put(BASE(SID), { address: ADDRESS, provider: "126" });
    expect(noCode.status).toBe(400);
    expect(((await noCode.json()) as { error: { code: string } }).error.code).toBe(
      "email_auth_code_required",
    );
  });

  it("refuses an address that is not a mailbox, on either field", async () => {
    const badAddress = await api.put(BASE(SID), { ...PUT_BODY, address: "liheng2137" });
    expect(badAddress.status).toBe(400);
    expect(((await badAddress.json()) as { error: { message: string } }).error.message).toContain(
      "name@126.com",
    );

    const badTo = await api.put(BASE(SID), { ...PUT_BODY, to: "boss@" });
    expect(badTo.status).toBe(400);
  });

  it("saves the preset's server, defaults delivery to the mailbox, and masks the code", async () => {
    const res = await api.put(BASE(SID), PUT_BODY);
    expect(res.status).toBe(200);
    const body = (await res.json()) as EmailBindingResponse;
    expect(body.binding?.channel).toBe("email");
    expect(body.binding?.address).toBe(ADDRESS);
    // One field fewer for the user who wants exactly this: a report sent to the mailbox that
    // wrote it is the common case.
    expect(body.binding?.to).toBe(ADDRESS);
    expect(body.binding?.provider).toBe("126");
    expect(body.binding?.smtpHost).toBe("smtp.126.com");
    expect(body.binding?.smtpPort).toBe(465);
    expect(body.binding?.authCodeMasked).toBeDefined();
    expect(JSON.stringify(body)).not.toContain(AUTH_CODE);
    // Saving is not connecting.
    expect(body.binding?.enabled).toBe(false);
  });

  it("keeps a different delivery address, and a re-save carries the stored code", async () => {
    expect((await api.put(BASE(SID), { ...PUT_BODY, to: "boss@example.com" })).status).toBe(200);
    // No auth code this time: the masked value stays masked, the stored one keeps working.
    const res = await api.put(BASE(SID), { address: ADDRESS, provider: "126", fromName: "Adelie" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as EmailBindingResponse;
    expect(body.binding?.to).toBe("boss@example.com");
    expect(body.binding?.fromName).toBe("Adelie");
    expect(body.binding?.smtpHost).toBe("smtp.126.com");
    expect(t.deps.messagingRepo.find(SID, "email")?.config.authCode).toBe(AUTH_CODE);
  });

  it("takes a custom SMTP server, and refuses a first save that names neither", async () => {
    // On a fresh binding there is nothing to fall back to: a provider off the preset list
    // has to bring its own server.
    const missingHost = await api.put(BASE(SID), { ...PUT_BODY, provider: "custom" });
    expect(missingHost.status).toBe(400);
    expect(((await missingHost.json()) as { error: { message: string } }).error.message).toContain(
      "smtpHost",
    );

    const custom = await api.put(BASE(SID), {
      ...PUT_BODY,
      provider: "custom",
      smtpHost: "mail.example.com",
      smtpPort: 587,
    });
    expect(custom.status).toBe(200);
    const body = (await custom.json()) as EmailBindingResponse;
    expect(body.binding?.smtpHost).toBe("mail.example.com");
    expect(body.binding?.smtpPort).toBe(587);

    // Switching back onto a preset takes that preset's server, not the stored custom one.
    const preset = await api.put(BASE(SID), { ...PUT_BODY, provider: "qq" });
    expect(((await preset.json()) as EmailBindingResponse).binding?.smtpHost).toBe("smtp.qq.com");
  });

  it("the probe signs in and sends nothing", async () => {
    const res = await api.post(`${BASE(SID)}/test`, PUT_BODY);
    expect(res.status).toBe(200);
    const body = (await res.json()) as EmailTestResponse;
    expect(body.ok).toBe(true);
    expect(body.accountLabel).toBe(ADDRESS);
    expect(fake.verified).toHaveLength(1);
    expect(fake.verified[0]?.smtpHost).toBe("smtp.126.com");
    expect(fake.sent).toHaveLength(0);
  });

  it("the probe reports a refused code without quoting the code", async () => {
    fake.verifyError = new Error("AUTH failed (535): authentication failed");
    const res = await api.post(`${BASE(SID)}/test`, PUT_BODY);
    expect(res.status).toBe(200);
    const body = (await res.json()) as EmailTestResponse;
    expect(body.ok).toBe(false);
    expect(body.error).toContain("535");
    expect(JSON.stringify(body)).not.toContain(AUTH_CODE);
  });

  it("the channel joins the channel-agnostic read, and enabling needs no socket", async () => {
    expect((await api.put(BASE(SID), PUT_BODY)).status).toBe(200);
    const list = (await (
      await api.get(`/api/sessions/${SID}/messaging`)
    ).json()) as MessagingBindingsResponse;
    expect(list.bindings.map((b) => b.binding.channel)).toEqual(["email"]);

    const on = await api.post(`${BASE(SID)}/state`, { enabled: true });
    expect(on.status).toBe(200);
    const enabled = (await on.json()) as EmailBindingResponse;
    expect(enabled.binding?.enabled).toBe(true);
    // A send-only channel has nothing to open: connecting is a readiness check, not a socket.
    expect(fake.verified).toHaveLength(0);
  });

  it("the test message reaches the saved address before anything was ever received", async () => {
    expect((await api.put(BASE(SID), { ...PUT_BODY, to: "boss@example.com" })).status).toBe(200);
    const res = await api.post(`${BASE(SID)}/test-message`, {});
    expect(res.status).toBe(200);
    expect(fake.sent).toHaveLength(1);
    // The saved recipient, not the mailbox: the bridge's chat is the delivery address.
    expect(fake.sent[0]?.to).toBe("boss@example.com");
    expect(fake.sent[0]?.from).toBe(ADDRESS);
  });

  it("a cleared code leaves a binding that cannot be enabled until one is saved again", async () => {
    expect((await api.put(BASE(SID), PUT_BODY)).status).toBe(200);
    expect((await api.put(BASE(SID), { address: ADDRESS, clearAuthCode: true })).status).toBe(200);
    expect(t.deps.messagingRepo.find(SID, "email")?.config.authCode).toBe("");

    const gate = await api.post(`${BASE(SID)}/state`, { enabled: true });
    expect(gate.status).toBe(400);
    expect(((await gate.json()) as { error: { code: string } }).error.code).toBe(
      "email_auth_code_required",
    );
  });
});
