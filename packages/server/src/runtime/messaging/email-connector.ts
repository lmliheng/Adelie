/**
 * Email messaging connector — the fifth implementation of the MessagingChannelConnector
 * seam, and the first one that is deliberately OUTBOUND ONLY.
 *
 * A mailbox is not a chat platform: there is no long connection to hold, no event stream to
 * normalize, and no bot to message first. What the channel adds is a delivery address for
 * what a Session produces — reports, answers, files — through the same SMTP submission path
 * the person's own mail client uses, with the authorization code their provider issues for
 * it. Reading mail back (IMAP, threading, inbound parsing) is a different protocol and a
 * different decision; nothing here pretends otherwise, and `connect` says so in one line.
 *
 * ## Why the recipient is a saved field, not a learned chat
 *
 * Every other channel learns its reply target from the first inbound message. This one has
 * none, so the binding stores the address it delivers to (`to`), and the PUT handler records
 * that address as the binding's chat — which is what every outbound path in the bridge gates
 * on (`lastChatId !== null`). Editing the field and re-saving moves the target with it.
 *
 * ## What a "reply" looks like
 *
 * One email per relayed message, the reply's first non-empty line as the subject and the
 * whole text as the body. There is no threading: an outbound-only channel has no inbound
 * message to answer, and inventing a subject prefix to fake one would only confuse a mail
 * client's own conversation view.
 */
import { Interface, Module, Provide, Component, Use, Bind } from "@adelie/core/kernel";
import type { Opaque } from "@adelie/core/kernel";
import type {
  MessagingAccountInfo,
  MessagingChannelConnector,
  MessagingClient,
  MessagingConnectorHandlers,
  MessagingConnection,
  MessagingOutboundFile,
  MessagingSendNote,
  MessagingSendOptions,
} from "./connector.js";
import { MessagingChannelError } from "./connector.js";
import { createEmailTransport } from "./email-api.js";
import type { EmailCredentials, EmailTransport, OutboundAttachment } from "./email-api.js";

/** A stored email binding's config, parsed and validated. */
export interface EmailConfig {
  /** The mailbox that sends. Its address is also the channel-scoped account identity. */
  address: string;
  /** The provider-issued authorization code. */
  authCode: string;
  /** Where reports go. Defaults to the mailbox itself at save time; always a full address. */
  to: string;
  /** Display name for the From header (optional). */
  fromName?: string;
  smtpHost: string;
  smtpPort: number;
  /** The provider preset this config was written against ("126" | "qq" | "csu" | "custom"). */
  provider: string;
}

/** Addresses go into SMTP verbs and headers, so a newline in one would be command injection. */
const ADDRESS_RE = /^[^\s@"'<>,;:]+@[^\s@"'<>,;:]+\.[^\s@"'<>,;:]+$/;

/** The subject a relayed reply gets when its text has no line worth using. */
const FALLBACK_SUBJECT = "Adelie";

/** Longest subject taken from a reply's first line; mail clients truncate around here anyway. */
const SUBJECT_MAX = 120;

function textField(config: Record<string, unknown>, key: string): string {
  const value = config[key];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Reads one stored document, throwing a readable error on anything a connector could not
 * work with. Called by `createClient` and by `connect`, so a malformed row fails the same way
 * whether the bridge is saving, testing or relaying.
 */
export function parseEmailConfig(config: Record<string, unknown>): EmailConfig {
  const address = textField(config, "address");
  const authCode = textField(config, "authCode");
  const to = textField(config, "to") || address;
  const smtpHost = textField(config, "smtpHost");
  const portRaw = config.smtpPort;
  const smtpPort = typeof portRaw === "number" ? portRaw : Number(textField(config, "smtpPort"));
  const fromName = textField(config, "fromName");
  const provider = textField(config, "provider") || "custom";
  if (!ADDRESS_RE.test(address)) {
    throw new MessagingChannelError(`The sending address is not a valid email address.`, false);
  }
  if (!ADDRESS_RE.test(to)) {
    throw new MessagingChannelError(`The recipient address is not a valid email address.`, false);
  }
  if (authCode === "") {
    throw new MessagingChannelError("The authorization code is missing.", false);
  }
  if (smtpHost === "" || !Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new MessagingChannelError("The SMTP host or port is not usable.", false);
  }
  return {
    address,
    authCode,
    to,
    ...(fromName !== "" ? { fromName } : {}),
    smtpHost,
    smtpPort,
    provider,
  };
}

/** The credentials half of a parsed config, for the transport. */
function credentialsOf(config: EmailConfig): EmailCredentials {
  return {
    address: config.address,
    authCode: config.authCode,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
  };
}

/**
 * The subject for one relayed reply: its first line that has something in it, with the
 * Markdown markers a heading or a bullet left in front removed. Whole reply dropped into a
 * subject line would be unreadable in every mail client's list.
 */
export function subjectFor(text: string): string {
  for (const raw of text.split(/\r?\n/)) {
    // Block markers are the ones a subject line should not carry: a heading's hashes, a
    // quote's bracket and a bullet's dash. Inline emphasis is left alone unless it wraps
    // the whole line, where it is a bold heading rather than a word in a sentence.
    const line = raw
      .trim()
      .replace(/^#{1,6}\s+/, "")
      .replace(/^[>*-]\s+/, "")
      .trim()
      .replace(/^\*\*(.+)\*\*$/, "$1")
      .replace(/^__(.+)__$/, "$1")
      .trim();
    if (line === "") continue;
    return line.length > SUBJECT_MAX ? `${line.slice(0, SUBJECT_MAX - 1)}…` : line;
  }
  return FALLBACK_SUBJECT;
}

/** The outbound half: one mailbox, one recipient. */
class EmailClient implements MessagingClient {
  constructor(
    private readonly transport: EmailTransport,
    private readonly config: EmailConfig,
  ) {}

  /** Where this binding delivers; the bridge's chat id for the channel is the same address. */
  get recipient(): string {
    return this.config.to;
  }

  async checkCredentials(): Promise<MessagingAccountInfo | null> {
    await this.transport.verify(credentialsOf(this.config));
    return { accountLabel: this.config.address };
  }

  /**
   * The bridge's chat id is the recipient the binding saved; the config is authoritative
   * here for the same reason `to` exists at all — it is the field a person edits, and a row
   * whose chat was never recorded (a binding saved before this channel existed) still sends.
   */
  sendText(
    _chatId: string,
    text: string,
    _opts?: MessagingSendOptions,
  ): Promise<MessagingSendNote | void> {
    return this.send(text, []);
  }

  /** No inbound message to thread onto: a reply is an ordinary message. */
  replyText(
    _messageId: string,
    text: string,
    _opts?: MessagingSendOptions,
  ): Promise<MessagingSendNote | void> {
    return this.send(text, []);
  }

  async sendImage(_chatId: string, file: MessagingOutboundFile): Promise<void> {
    await this.send("", [toAttachment(file)]);
  }

  async sendFile(_chatId: string, file: MessagingOutboundFile): Promise<void> {
    await this.send("", [toAttachment(file)]);
  }

  private async send(text: string, attachments: readonly OutboundAttachment[]): Promise<void> {
    await this.transport.send(credentialsOf(this.config), {
      from: this.config.address,
      to: this.config.to,
      ...(this.config.fromName !== undefined ? { fromName: this.config.fromName } : {}),
      subject: subjectFor(text),
      // A file-only send has no text to speak of; the attachment's own name is what the
      // reader sees, and an empty body would look like a mail client failure.
      text:
        text === "" && attachments.length > 0
          ? `（附件：${attachments.map((a) => a.fileName).join("、")}）`
          : text,
      attachments,
    });
  }
}

function toAttachment(file: MessagingOutboundFile): OutboundAttachment {
  return { fileName: file.fileName, data: file.data };
}

/** The email connector behind the channel-neutral seam. */
export class EmailConnector implements MessagingChannelConnector {
  readonly channel = "email" as const;
  /** No per-answer budget: one reply is one message, however long it is. */
  readonly replyBudget = undefined;

  constructor(private readonly transport: EmailTransport) {}

  async createClient(config: Record<string, unknown>): Promise<MessagingClient> {
    return new EmailClient(this.transport, parseEmailConfig(config));
  }

  /**
   * Nothing to listen to, and saying so: the config is validated (so a broken row still
   * reports the error the panel should show) and readiness is reported once, which is what
   * the panel's "connected" state means for a channel that only sends.
   */
  async connect(
    config: Record<string, unknown>,
    handlers: MessagingConnectorHandlers,
  ): Promise<MessagingConnection> {
    parseEmailConfig(config);
    queueMicrotask(() => handlers.onReady?.());
    return { close() {} };
  }
}

/** The email connector, contributed to messaging.connectors like any third-party one would be. */
@Component({
  contributes: {
    "MessagingModule.connectors": [
      {
        id: "messaging-email.connector",
        channel: "email",
      },
    ],
  },
})
export class EmailMessaging {
  @Use() private readonly email!: EmailTransportHandle;
  @Bind("messaging-email.connector") connector!: MessagingChannelConnector;
  setup() {
    this.connector = new EmailConnector(this.email.transport);
  }
}

/** The SMTP transport as a node, so a test stands in a fake for the network. */
@Interface()
export abstract class EmailTransportHandle {
  abstract transport: Opaque<"EmailTransport", EmailTransport>;
}
@Module()
export class EmailTransportProvider {
  @Provide() emailTransport!: EmailTransportHandle;
  setup() {
    this.emailTransport = { transport: createEmailTransport() };
  }
}
