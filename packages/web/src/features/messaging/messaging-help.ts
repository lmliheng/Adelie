/**
 * The three help folds under the binding form, one channel at a time.
 *
 * They are per-channel prose: what to prepare before this channel can work, what binding does
 * with the conversation, and which faults it produces. They used to be picked by an inline chain
 * that named every channel except email and fell through to Feishu — so choosing 邮箱 showed
 * "create a self-built Feishu app" and "message the bot in Feishu first", steps and faults that
 * a mailbox does not have, while the form above them asked for an SMTP authorization code.
 *
 * A `Record` keyed by the channel instead: a channel added to `MessagingChannel` without copy
 * here is a typecheck error rather than another silent borrow. The values are read from the live
 * locale binding `S` at call time, never captured at module load, so switching languages re-reads
 * them (`S` is rebound, not mutated).
 *
 * `bindingRule` is the channel-neutral half about moving a connection between conversations —
 * one line per channel rather than one for all, because what moves (a bot, a mailbox) is named
 * in it.
 */
import type { MessagingChannel } from "@adelie/server/api";
import { S } from "../../lib/strings";

/** What one channel's three help folds say, plus the hint behind its "send test message" button. */
export interface MessagingHelpCopy {
  /** The setup fold's title. Only the channels whose first step is "create a bot" share the neutral one. */
  setupTitle: string;
  /** The "what binding does" fold's body, in this channel's own words. */
  intro: string;
  /** Extra paragraphs under that body — facts about this channel's delivery, not faults. */
  introExtras: readonly string[];
  /** The rule about one connection per conversation, naming what moves on this channel. */
  bindingRule: string;
  /** The setup fold's numbered steps. */
  setupSteps: readonly string[];
  /** The troubleshooting list, in this channel's own words. */
  trouble: readonly string[];
  /** Why the second probe button is held back while no chat/recipient is known yet. */
  testMessageHint: string;
}

/**
 * One entry per channel, each read at call time. `setupTitle` is the shared "how to create a
 * bot" line wherever creating a bot IS the setup; email says what it asks for instead
 * (`S.email.setupTitle`), because a mailbox is prepared rather than created.
 */
const COPY: Record<MessagingChannel, () => MessagingHelpCopy> = {
  feishu: () => ({
    setupTitle: S.messaging.faqSetupTitle,
    intro: S.feishu.intro,
    introExtras: [],
    bindingRule: S.messaging.faqWhatBinding,
    setupSteps: S.feishu.setupSteps,
    trouble: [S.messaging.troubleNoChat, S.messaging.troubleConnError],
    testMessageHint: S.feishu.testMessageNoChat,
  }),
  telegram: () => ({
    setupTitle: S.messaging.faqSetupTitle,
    intro: S.telegram.intro,
    introExtras: [],
    bindingRule: S.messaging.faqWhatBinding,
    setupSteps: S.telegram.setupSteps,
    trouble: [
      S.messaging.troubleNoChat,
      S.messaging.troubleConnError,
      S.messaging.troubleOnePoller,
      S.messaging.troubleGroupPrivacy,
      S.messaging.troubleNoGroupInbound,
    ],
    testMessageHint: S.telegram.testMessageNoChat,
  }),
  qq: () => ({
    setupTitle: S.messaging.faqSetupTitle,
    intro: S.qq.intro,
    // QQ's reply budget belongs to "what binding does" rather than troubleshooting: it is not
    // a fault, it is how the channel delivers a long answer.
    introExtras: [S.qq.replyBudget],
    bindingRule: S.messaging.faqWhatBinding,
    setupSteps: S.qq.setupSteps,
    trouble: [
      S.messaging.troubleNoChat,
      S.messaging.troubleConnError,
      S.messaging.troubleQQPassive,
    ],
    testMessageHint: S.qq.testMessageNoChat,
  }),
  wechat: () => ({
    setupTitle: S.messaging.faqSetupTitle,
    intro: S.wechat.intro,
    // What actually travels on this channel, which is more than on any other here.
    introExtras: [S.wechat.media],
    bindingRule: S.messaging.faqWhatBinding,
    setupSteps: S.wechat.setupSteps,
    trouble: [
      S.messaging.troubleNoChat,
      S.messaging.troubleConnError,
      S.messaging.troubleWeChatDirect,
    ],
    testMessageHint: S.wechat.testMessageNoChat,
  }),
  email: () => ({
    setupTitle: S.email.setupTitle,
    intro: S.email.intro,
    introExtras: [],
    bindingRule: S.email.faqWhatBinding,
    setupSteps: S.email.setupSteps,
    trouble: [S.email.troubleAuthCode, S.email.troubleConn],
    testMessageHint: S.email.testMessageNoChat,
  }),
};

/** The three folds' copy for `channel`, in the interface language in force right now. */
export function messagingHelpCopy(channel: MessagingChannel): MessagingHelpCopy {
  return COPY[channel]();
}
