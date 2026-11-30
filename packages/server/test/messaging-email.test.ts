/**
 * Email messaging — the send-only channel, tested at its own seam.
 *
 * Three layers, none of which open a socket:
 * - `composeMail` writes the bytes that follow DATA: headers encoded for non-ASCII, a base64
 *   body that decodes back to the text, and a multipart message whose attachment comes back
 *   byte for byte.
 * - `parseEmailConfig` decides what a stored document may contain, and says which of its
 *   failures can be fixed by trying again (none of them — they are all data).
 * - The connector, over a fake transport: the test signs in and names the mailbox; a relayed
 *   reply goes to the SAVED recipient (the chat id the bridge passes is not what decides it);
 *   a file travels as an attachment; and `connect` reports ready without speaking to anything,
 *   because this channel has no inbound side to open.
 *
 * The SMTP conversation itself is deliberately not faked here: a loopback server would need a
 * certificate the transport trusts, and testing our own fake instead would prove nothing. It
 * was exercised against a real submission server when the channel was built (a message was
 * accepted by smtp.126.com), which is the evidence that belongs to a protocol this thin.
 */
import { describe, expect, it } from "vitest";
import {
  composeMail,
  dataPayload,
  type EmailCredentials,
  type OutboundMail,
} from "../src/runtime/messaging/email-api.js";
import {
  EmailConnector,
  parseEmailConfig,
  subjectFor,
} from "../src/runtime/messaging/email-connector.js";
import { MessagingChannelError } from "../src/runtime/messaging/connector.js";

const CONFIG = {
  address: "liheng@126.com",
  authCode: "AUTH-CODE-123",
  to: "boss@example.com",
  provider: "126",
  smtpHost: "smtp.126.com",
  smtpPort: 465,
};

/** The message a plain relayed reply produces. */
function mailOf(over: Partial<OutboundMail> = {}): OutboundMail {
  return {
    from: CONFIG.address,
    to: CONFIG.to,
    subject: "线报告",
    text: "第一行\n第二行\n",
    attachments: [],
    ...over,
  };
}

describe("composeMail", () => {
  it("keeps ASCII headers as written and encodes a non-ASCII subject", () => {
    const ascii = composeMail(mailOf({ subject: "Nightly report" }), { now: new Date(0) });
    expect(ascii).toContain("Subject: Nightly report\r\n");

    const cn = composeMail(mailOf(), { now: new Date(0) });
    const encoded = Buffer.from("线报告", "utf8").toString("base64");
    expect(cn).toContain(`Subject: =?UTF-8?B?${encoded}?=\r\n`);
  });

  it("writes From, To, Date and a Message-ID, and base64s a body that decodes back", () => {
    const message = composeMail(mailOf(), { now: new Date("2026-11-30T00:00:00Z") });
    const [head = "", body = ""] = message.split("\r\n\r\n");
    expect(head).toContain("From: liheng@126.com\r\n");
    expect(head).toContain("To: boss@example.com\r\n");
    expect(head).toContain("Date: Mon, 30 Nov 2026 00:00:00 +0000\r\n");
    expect(head).toMatch(/Message-ID: <[0-9a-f-]{36}@126\.com>\r\n/);
    expect(head).toContain("Content-Type: text/plain; charset=UTF-8\r\n");
    // The last header line carries no trailing CRLF of its own: the blank line that ends
    // the header block is the one that follows it.
    expect(head.endsWith("Content-Transfer-Encoding: base64")).toBe(true);
    const decoded = Buffer.from(body.replace(/\r\n/g, ""), "base64").toString("utf8");
    expect(decoded).toBe("第一行\n第二行\n");
  });

  it("quotes a display name in front of the address", () => {
    const message = composeMail(mailOf({ fromName: "Adelie, the agent" }), { now: new Date(0) });
    expect(message).toContain('From: "Adelie, the agent" <liheng@126.com>\r\n');
  });

  it("sends a file as a multipart attachment that comes back byte for byte", () => {
    const data = Buffer.from([0x00, 0x01, 0xfe, 0xff, 0x10]);
    const message = composeMail(
      mailOf({ text: "见附件", attachments: [{ fileName: "report.bin", data }] }),
      { boundary: "BOUNDARY-1", now: new Date(0) },
    );
    expect(message).toContain('Content-Type: multipart/mixed; boundary="BOUNDARY-1"');
    expect(message).toContain('Content-Disposition: attachment; filename="report.bin"');
    const parts = message.split("--BOUNDARY-1");
    // text part, attachment part, and the closing marker.
    expect(parts).toHaveLength(4);
    const attachment = parts[2]!.split("\r\n\r\n")[1]!.replace(/\r\n/g, "").trim();
    expect(Buffer.from(attachment, "base64")).toEqual(data);
  });

  it("never emits a bare dot line in the body (the DATA terminator)", () => {
    // A base64 body cannot contain one; this is the property that keeps dot-stuffing a
    // no-op, and it is worth pinning so nobody "simplifies" the body back to raw text.
    const message = composeMail(mailOf({ text: ".\n.\n." }), { now: new Date(0) });
    const body = message.split("\r\n\r\n")[1]!;
    expect(body.split("\r\n")).not.toContain(".");
  });
});

describe("dataPayload", () => {
  it("doubles a line that starts with a dot and appends the terminator once", () => {
    const payload = dataPayload("hello\r\n.world\r\nbye\r\n");
    // The command layer writes the CRLF after the dot, so the payload stops at the lone dot.
    expect(payload.endsWith("\r\n.")).toBe(true);
    expect(payload.match(/^\.$/gm)).toHaveLength(1);
    const lines = payload.split("\r\n");
    expect(lines[1]).toBe("..world");
    // Exactly one terminator: the last line is a lone dot, nothing after it.
    expect(lines.at(-1)).toBe(".");
    expect(lines.at(-2)).toBe("bye");
  });

  it("adds the one line break it needs without doubling the message's own", () => {
    expect(dataPayload("no newline")).toBe("no newline\r\n.");
    expect(dataPayload("one newline\r\n")).toBe("one newline\r\n.");
  });

  it("escapes a message that begins with a dot as well", () => {
    expect(dataPayload(".start\r\nok").startsWith("..start")).toBe(true);
  });
});

describe("subjectFor", () => {
  it("takes the first non-blank line without its block markers", () => {
    expect(subjectFor("\n## 汇报\n细节")).toBe("汇报");
    expect(subjectFor("- 第一条")).toBe("第一条");
    // Emphasis that wraps the whole line is a bold heading, not a word in a sentence.
    expect(subjectFor("**汇报**")).toBe("汇报");
    // …but emphasis inside a sentence stays: stripping it would change the words.
    expect(subjectFor("这是**重点**")).toBe("这是**重点**");
  });

  it("truncates a long line and falls back when there is nothing to take", () => {
    const long = subjectFor("字".repeat(200));
    expect(long.endsWith("…")).toBe(true);
    expect(long.length).toBe(120);
    expect(subjectFor("   \n\n  ")).toBe("Adelie");
  });
});

describe("parseEmailConfig", () => {
  it("reads a full document and defaults the recipient to the sending address", () => {
    const { to: _to, ...withoutTo } = CONFIG;
    const parsed = parseEmailConfig({ ...withoutTo, smtpPort: "465" });
    expect(parsed).toMatchObject({
      address: "liheng@126.com",
      to: "liheng@126.com",
      smtpHost: "smtp.126.com",
      smtpPort: 465,
    });
  });

  it("refuses a document a person has to fix, and marks it as not retryable", () => {
    for (const bad of [
      { ...CONFIG, address: "not-an-address" },
      { ...CONFIG, to: "boss@" },
      { ...CONFIG, authCode: "" },
      { ...CONFIG, smtpHost: "" },
      { ...CONFIG, smtpPort: 0 },
    ]) {
      let error: unknown;
      try {
        parseEmailConfig(bad);
      } catch (err) {
        error = err;
      }
      expect(error).toBeInstanceOf(MessagingChannelError);
      expect((error as MessagingChannelError).recovers).toBe(false);
    }
  });
});

describe("EmailConnector", () => {
  /** A transport that records what it was asked to do. */
  function fakeTransport() {
    const calls: {
      verify: EmailCredentials[];
      send: { subject: string; to: string; text: string; files: string[] }[];
    } = {
      verify: [],
      send: [],
    };
    return {
      calls,
      transport: {
        async verify(creds: EmailCredentials) {
          calls.verify.push(creds);
        },
        async send(_creds: EmailCredentials, mail: OutboundMail) {
          calls.send.push({
            subject: mail.subject,
            to: mail.to,
            text: mail.text,
            files: mail.attachments.map((a) => a.fileName),
          });
        },
      },
    };
  }

  it("signs in for the credential test and names the mailbox", async () => {
    const fake = fakeTransport();
    const client = await new EmailConnector(fake.transport).createClient(CONFIG);
    const info = await client.checkCredentials();
    expect(info).toEqual({ accountLabel: "liheng@126.com" });
    expect(fake.calls.verify).toHaveLength(1);
  });

  it("delivers to the SAVED recipient, not to whatever chat id the bridge passes", async () => {
    const fake = fakeTransport();
    const client = await new EmailConnector(fake.transport).createClient(CONFIG);
    await client.sendText("some-other-chat", "**汇报**\n第二行");
    expect(fake.calls.send).toEqual([
      { to: "boss@example.com", subject: "汇报", text: "**汇报**\n第二行", files: [] },
    ]);
  });

  it("sends a file as an attachment with a readable body when there is no text", async () => {
    const fake = fakeTransport();
    const client = await new EmailConnector(fake.transport).createClient(CONFIG);
    await client.sendFile("ignored", {
      fileName: "report.pdf",
      data: Buffer.from("pdf"),
    });
    expect(fake.calls.send[0]!.files).toEqual(["report.pdf"]);
    expect(fake.calls.send[0]!.text).toContain("report.pdf");
  });

  it("connects without speaking to anything, and says it is ready", async () => {
    const fake = fakeTransport();
    let ready = false;
    const connection = await new EmailConnector(fake.transport).connect(CONFIG, {
      onMessage: () => {},
      onReady: () => {
        ready = true;
      },
    });
    await Promise.resolve();
    expect(ready).toBe(true);
    expect(fake.calls.verify).toHaveLength(0);
    expect(fake.calls.send).toHaveLength(0);
    connection.close();
  });

  it("refuses to connect on a document it cannot use", async () => {
    const connector = new EmailConnector(fakeTransport().transport);
    await expect(
      connector.connect({ ...CONFIG, authCode: "" }, { onMessage: () => {} }),
    ).rejects.toThrow(MessagingChannelError);
  });
});
