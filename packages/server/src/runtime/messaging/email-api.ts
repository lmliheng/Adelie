/**
 * The SMTP seam behind the email channel: authenticating with a mailbox's authorization code
 * (the app password the provider issues when SMTP is switched on — never the account
 * password) and handing one composed message to the provider's submission server.
 *
 * There is no SDK here for the same reason telegram-api.ts has none: SMTP is a line protocol
 * with a handful of verbs, and the two shapes a mailbox needs — implicit TLS on 465 and
 * STARTTLS on 587 — are both a socket upgrade away from `node:tls`. Pulling in a mail library
 * for that would add a dependency whose own dependency tree is larger than this file.
 *
 * ## What this channel does NOT do
 *
 * It does not read the mailbox. The email channel is send-only (see email-connector.ts):
 * IMAP, threading and inbound parsing are a different protocol and a different problem, and
 * nothing about relaying a report needs them.
 *
 * ## The authorization code is the credential
 *
 * `authCode` is handed to AUTH and nowhere else: it never appears in a message, a log line
 * or an error text. Failures are reported by SMTP status and the server's own reply, which
 * is what a person acts on ("535 authentication failed" is the whole diagnosis).
 */
import { connect as netConnect } from "node:net";
import type { Socket } from "node:net";
import { connect as tlsConnect } from "node:tls";
import { randomUUID } from "node:crypto";
import { MessagingChannelError } from "./connector.js";

/** One mailbox's submission credentials — a binding's stored config, or a test request's draft. */
export interface EmailCredentials {
  /** The mailbox itself, used as EHLO name, envelope sender and `From:`. */
  address: string;
  /** The provider-issued authorization code (app password). Never logged, never echoed. */
  authCode: string;
  /** Submission host, e.g. `smtp.126.com`. */
  smtpHost: string;
  /** 465 (implicit TLS) or 587 (STARTTLS). Any other port is treated as STARTTLS. */
  smtpPort: number;
}

/** One attachment on its way out: the bytes and the name the recipient should see. */
export interface OutboundAttachment {
  fileName: string;
  data: Buffer;
}

/** One message to submit: envelope sender and recipient, and the visible headers they become. */
export interface OutboundMail {
  /** The mailbox sending it (also the envelope sender). */
  from: string;
  /** The envelope recipient and the visible `To:` header. */
  to: string;
  /** Display name for the From header; absent means the bare address. */
  fromName?: string;
  subject: string;
  text: string;
  attachments: readonly OutboundAttachment[];
}

/** The two verbs the connector needs, behind an injectable seam so tests never open a socket. */
export interface EmailTransport {
  /** Authenticates and disconnects. Resolving means the credentials sign in. */
  verify(creds: EmailCredentials): Promise<void>;
  /** Authenticates and submits one message. Resolving means the server accepted it. */
  send(creds: EmailCredentials, mail: OutboundMail): Promise<void>;
}

export interface EmailTransportOpts {
  /** Per-reply and per-connection deadline. */
  timeoutMs?: number;
}

/** SMTP replies past this many lines are treated as a broken server rather than buffered forever. */
const MAX_REPLY_LINES = 400;

/** SMTP puts a 1000-byte ceiling on a line, CRLF included. Base64 bodies are wrapped below it. */
const BASE64_LINE = 76;

/** One SMTP reply: the numeric status and every line it came on (`250-…` continuations included). */
interface SmtpReply {
  code: number;
  lines: string[];
}

/**
 * A 4xx answer says "try again later" and a 5xx one says "this will not work unchanged" —
 * the same split `httpStatusRecovers` draws for HTTP, restated for the SMTP code space.
 * 421 is the one 4xx a server sends when it is shutting the door on this connection
 * specifically, and it does clear.
 */
function smtpStatusRecovers(code: number): boolean {
  return code < 500;
}

/** The reply text without its status prefix, for an error a person has to read. */
function replyText(reply: SmtpReply): string {
  const last = reply.lines[reply.lines.length - 1] ?? "";
  return last.replace(/^\d{3}[ -]?/, "").trim() || `SMTP ${reply.code}`;
}

/**
 * One conversation with a submission server: line framing in, commands out.
 *
 * A reply may arrive as several lines (`250-…` continuations ending in `250 …`), and the
 * socket may deliver them split across chunks, so the reader accumulates until it sees a
 * line whose fourth character is a space — the protocol's own end-of-reply marker.
 */
class SmtpConversation {
  private buffer = "";
  private collected: string[] = [];
  private pending: { resolve: (reply: SmtpReply) => void; reject: (err: Error) => void } | null =
    null;
  private failure: Error | null = null;

  constructor(
    private readonly socket: Socket,
    private readonly timeoutMs: number,
  ) {
    socket.setEncoding("utf8");
    socket.setTimeout(timeoutMs);
    socket.on("data", (chunk: string) => this.feed(chunk));
    socket.on("timeout", () =>
      this.fail(new MessagingChannelError("The mail server did not answer in time.", true)),
    );
    socket.on("error", (err) => this.fail(err));
    socket.on("close", () =>
      this.fail(new MessagingChannelError("The mail server closed the connection.", true)),
    );
  }

  private feed(chunk: string): void {
    this.buffer += chunk;
    for (;;) {
      const end = this.buffer.indexOf("\r\n");
      if (end < 0) return;
      const line = this.buffer.slice(0, end);
      this.buffer = this.buffer.slice(end + 2);
      this.collected.push(line);
      if (this.collected.length > MAX_REPLY_LINES) {
        this.fail(new MessagingChannelError("The mail server sent an overlong reply.", true));
        return;
      }
      if (/^\d{3} /.test(line)) {
        const reply: SmtpReply = { code: Number(line.slice(0, 3)), lines: this.collected };
        this.collected = [];
        const waiting = this.pending;
        this.pending = null;
        waiting?.resolve(reply);
      }
    }
  }

  private fail(err: Error): void {
    this.failure ??= err;
    const waiting = this.pending;
    this.pending = null;
    waiting?.reject(this.failure);
  }

  /** Waits for the next reply; a connection already failed rejects immediately. */
  read(): Promise<SmtpReply> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
    });
  }

  /** Sends one command line (CRLF appended) and waits for its reply. */
  async command(line: string): Promise<SmtpReply> {
    if (this.socket.destroyed) {
      throw new MessagingChannelError("The mail server closed the connection.", true);
    }
    this.socket.write(`${line}\r\n`);
    return this.read();
  }

  /**
   * Hands the message over. Dot-stuffing is the protocol's rule, not the composer's: a line
   * that starts with a dot is doubled so it cannot be read as the terminator, and the
   * terminator itself (`<CRLF>.<CRLF>`) is appended HERE, after the stuffing — stuffing it
   * too would leave the server waiting for an end that never comes.
   */
  async data(message: string): Promise<SmtpReply> {
    return this.command(dataPayload(message));
  }

  destroy(): void {
    this.socket.destroy();
  }
}

/** A reply the SMTP verb could not accept, carrying the server's own sentence. */
function refused(verb: string, reply: SmtpReply): MessagingChannelError {
  return new MessagingChannelError(
    `${verb} refused (${reply.code}): ${replyText(reply)}`,
    smtpStatusRecovers(reply.code),
  );
}

/**
 * Upgrades a plain connection to TLS.
 *
 * The certificate is verified against the system trust store with `servername` set to the
 * configured host: these are public mail servers with public certificates, and a channel
 * that silently accepted a self-signed one would hand the mailbox's authorization code to
 * whatever answered on the port.
 */
function startTls(socket: Socket, host: string, timeoutMs: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const secure = tlsConnect({ socket, servername: host, timeout: timeoutMs }, () =>
      resolve(secure),
    );
    secure.once("error", reject);
  });
}

/** Opens the socket for one credentials set (implicit TLS on 465, otherwise STARTTLS). */
async function openSocket(
  creds: EmailCredentials,
  timeoutMs: number,
): Promise<{ conversation: SmtpConversation; greeting: SmtpReply }> {
  const implicit = creds.smtpPort === 465;
  const socket: Socket = implicit
    ? tlsConnect({ host: creds.smtpHost, port: creds.smtpPort, servername: creds.smtpHost })
    : netConnect({ host: creds.smtpHost, port: creds.smtpPort });

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new MessagingChannelError("Connecting to the mail server timed out.", true)),
      timeoutMs,
    );
    socket.once(implicit ? "secureConnect" : "connect", () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  let conversation = new SmtpConversation(socket, timeoutMs);
  let greeting = await conversation.read();
  if (greeting.code !== 220) throw refused("Greeting", greeting);

  const helo = await conversation.command(`EHLO ${creds.address.split("@")[1] ?? "localhost"}`);
  if (helo.code !== 250) throw refused("EHLO", helo);

  if (!implicit) {
    const ready = await conversation.command("STARTTLS");
    if (ready.code !== 220) throw refused("STARTTLS", ready);
    const secure = await startTls(socket, creds.smtpHost, timeoutMs);
    conversation = new SmtpConversation(secure, timeoutMs);
    const again = await conversation.command(`EHLO ${creds.address.split("@")[1] ?? "localhost"}`);
    if (again.code !== 250) throw refused("EHLO", again);
  }

  return { conversation, greeting };
}

/**
 * Logs in. AUTH PLAIN first (one base64 blob, accepted by every provider here); AUTH LOGIN
 * as the fallback because some Coremail deployments advertise only that.
 */
async function authenticate(
  conversation: SmtpConversation,
  creds: EmailCredentials,
): Promise<void> {
  const plain = Buffer.from(`\0${creds.address}\0${creds.authCode}`, "utf8").toString("base64");
  const tried = await conversation.command(`AUTH PLAIN ${plain}`);
  if (tried.code === 235) return;
  // 504 = "that mechanism is not supported"; anything else (535) is the provider refusing
  // this credential, and LOGIN with the same credential would only be refused again.
  if (tried.code !== 504 && tried.code !== 500) {
    throw new MessagingChannelError(
      `Sign-in failed (${tried.code}): ${replyText(tried)}`,
      smtpStatusRecovers(tried.code),
    );
  }
  const user = await conversation.command(
    `AUTH LOGIN ${Buffer.from(creds.address).toString("base64")}`,
  );
  if (user.code !== 334) throw refused("AUTH LOGIN", user);
  const pass = await conversation.command(Buffer.from(creds.authCode).toString("base64"));
  if (pass.code !== 235) {
    throw new MessagingChannelError(
      `Sign-in failed (${pass.code}): ${replyText(pass)}`,
      smtpStatusRecovers(pass.code),
    );
  }
}

/**
 * The bytes that follow DATA: the message with every line that starts with a dot doubled,
 * and the protocol's own `<CRLF>.<CRLF>` terminator appended AFTER that.
 *
 * Exported and tested on its own because getting the order wrong hangs the connection rather
 * than failing it — stuffing the terminator leaves the server waiting for an end of message
 * that never arrives, and the only symptom is a timeout.
 */
export function dataPayload(message: string): string {
  const stuffed = message.replace(/\r\n\./g, "\r\n..").replace(/^\./, "..");
  // One line break before the dot: the message's own trailing CRLF would otherwise add an
  // empty line to every mail, and the command layer writes the CRLF that follows the dot.
  const body = stuffed.endsWith("\r\n") ? stuffed.slice(0, -2) : stuffed;
  return `${body}\r\n.`;
}

/** Quotes a display name for a header, falling back to the bare address when it adds nothing. */
function encodeHeaderText(text: string): string {
  // RFC 2047 encoded-word: non-ASCII has to be transported as ASCII-safe text, and a
  // Chinese name or subject is the normal case here.
  // eslint-disable-next-line no-control-regex
  return /^[\x20-\x7e]*$/.test(text)
    ? text
    : `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`;
}

/** Base64 with the protocol's line length, which is what keeps a body under the 998-byte rule. */
function base64Lines(data: Buffer): string {
  return (data.toString("base64").match(new RegExp(`.{1,${BASE64_LINE}}`, "g")) ?? []).join("\r\n");
}

/** RFC 2822 date, in GMT — the form every mail client reads without a locale guess. */
function mailDate(now: Date): string {
  return now.toUTCString().replace(/GMT$/, "+0000");
}

/**
 * The message itself, as the bytes that follow DATA.
 *
 * Every body part is base64: it survives 8-bit-unclean relays, needs no quoted-printable
 * escaping of dots or trailing spaces, and is what makes the DATA dot-stuffing a no-op.
 */
export function composeMail(
  mail: OutboundMail,
  opts: { boundary?: string; now?: Date } = {},
): string {
  const boundary = opts.boundary ?? `adelie-${randomUUID()}`;
  const now = opts.now ?? new Date();
  const host = mail.from.split("@")[1] ?? "localhost";
  // A display name rides as an encoded word in front of the address, quoted so that a name
  // carrying a comma or a colon cannot be read as another address.
  const from = mail.fromName ? `"${encodeHeaderText(mail.fromName)}" <${mail.from}>` : mail.from;
  const lines: string[] = [
    `From: ${from}`,
    `To: ${mail.to}`,
    `Subject: ${encodeHeaderText(mail.subject)}`,
    `Date: ${mailDate(now)}`,
    `Message-ID: <${randomUUID()}@${host}>`,
    "MIME-Version: 1.0",
  ];
  if (mail.attachments.length === 0) {
    lines.push("Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64");
    return `${lines.join("\r\n")}\r\n\r\n${base64Lines(Buffer.from(mail.text, "utf8"))}\r\n`;
  }
  lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  const parts: string[] = [
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(Buffer.from(mail.text, "utf8")),
  ];
  for (const file of mail.attachments) {
    parts.push(
      `--${boundary}`,
      `Content-Type: application/octet-stream; name="${encodeHeaderText(file.fileName)}"`,
      `Content-Disposition: attachment; filename="${encodeHeaderText(file.fileName)}"`,
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(file.data),
    );
  }
  parts.push(`--${boundary}--`);
  return `${lines.join("\r\n")}\r\n\r\n${parts.join("\r\n")}\r\n`;
}

export function createEmailTransport(opts: EmailTransportOpts = {}): EmailTransport {
  const timeoutMs = opts.timeoutMs ?? 20_000;

  async function withSession<T>(
    creds: EmailCredentials,
    work: (conversation: SmtpConversation) => Promise<T>,
  ): Promise<T> {
    let conversation: SmtpConversation | null = null;
    try {
      conversation = (await openSocket(creds, timeoutMs)).conversation;
      await authenticate(conversation, creds);
      const result = await work(conversation);
      // QUIT is courtesous, never required: a server that drops the socket here has already
      // accepted the message, and turning that into a failure would invite a duplicate send.
      await conversation.command("QUIT").catch(() => undefined);
      return result;
    } finally {
      conversation?.destroy();
    }
  }

  return {
    async verify(creds) {
      await withSession(creds, async (conversation) => {
        // The mailbox exists and the code signs in; NOOP proves the session is usable.
        const noop = await conversation.command("NOOP");
        if (noop.code !== 250) throw refused("NOOP", noop);
      });
    },

    async send(creds, mail) {
      await withSession(creds, async (conversation) => {
        const from = await conversation.command(`MAIL FROM:<${creds.address}>`);
        if (from.code !== 250) throw refused("MAIL FROM", from);
        const rcpt = await conversation.command(`RCPT TO:<${mail.to}>`);
        if (rcpt.code !== 250 && rcpt.code !== 251) throw refused("RCPT TO", rcpt);
        const ready = await conversation.command("DATA");
        if (ready.code !== 354) throw refused("DATA", ready);
        // `data` doubles a line that starts with a dot and appends the end-of-message
        // terminator itself.
        const done = await conversation.data(composeMail(mail));
        if (done.code !== 250) throw refused("Message", done);
      });
    },
  };
}
