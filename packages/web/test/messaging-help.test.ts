/**
 * Which channel's words the three help folds under the binding form use (src/features/
 * messaging/messaging-help.ts).
 *
 * The folds were picked by an inline chain naming every channel except email, which fell
 * through to Feishu: the email channel's setup fold taught the reader to create a self-built
 * Feishu app, and its troubleshooting asked them to message the bot in Feishu. These assertions
 * pin each channel to its own dictionary block, so a channel added later either gets its copy
 * here or fails to compile — never another channel's words, which read as instructions that
 * cannot be followed.
 */
import { afterEach, describe, expect, it } from "vitest";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { messagingHelpCopy } from "../src/features/messaging/messaging-help";
import type { MessagingChannel } from "@adelie/server/api";

afterEach(() => {
  setActiveStrings(ZH);
});

const CHANNELS: readonly MessagingChannel[] = ["feishu", "telegram", "qq", "wechat", "email"];

/** This channel's own block of the dictionary, which its folds must be built from. */
function ownBlock(channel: MessagingChannel): {
  intro: string;
  setupSteps: readonly string[];
  testMessageHint: string;
} {
  if (channel === "email") {
    return {
      intro: S.email.intro,
      setupSteps: S.email.setupSteps,
      testMessageHint: S.email.testMessageNoChat,
    };
  }
  return {
    intro: S[channel].intro,
    setupSteps: S[channel].setupSteps,
    testMessageHint: S[channel].testMessageNoChat,
  };
}

describe("messagingHelpCopy", () => {
  it("gives the email channel its own folds, not Feishu's", () => {
    const email = messagingHelpCopy("email");
    expect(email.setupTitle).toBe(S.email.setupTitle);
    expect(email.setupSteps).toEqual(S.email.setupSteps);
    expect(email.intro).toBe(S.email.intro);
    expect(email.trouble).toEqual([S.email.troubleAuthCode, S.email.troubleConn]);

    // The regression itself: a mailbox is not created in a Feishu developer console.
    const setup = [email.setupTitle, ...email.setupSteps].join("\n");
    expect(setup).not.toContain("飞书");
    expect(setup).toMatch(/授权码/);
    // The one-connection rule is said about a mailbox, not about a bot.
    expect(email.bindingRule).toBe(S.email.faqWhatBinding);
    expect(email.bindingRule).not.toContain("机器人");
  });

  it("builds every channel's folds from that channel's own block", () => {
    for (const channel of CHANNELS) {
      const copy = messagingHelpCopy(channel);
      const own = ownBlock(channel);
      expect(copy.intro, `${channel} intro`).toBe(own.intro);
      expect(copy.setupSteps, `${channel} steps`).toEqual(own.setupSteps);
      expect(copy.testMessageHint, `${channel} test hint`).toBe(own.testMessageHint);
      expect(copy.trouble.length, `${channel} trouble`).toBeGreaterThan(0);
      // Nothing repeated inside one fold: two identical bullet points read as one fact twice.
      expect(new Set(copy.trouble).size, `${channel} trouble dupes`).toBe(copy.trouble.length);
    }
  });

  it("keeps the five channels' introductions distinct", () => {
    const intros = CHANNELS.map((channel) => messagingHelpCopy(channel).intro);
    expect(new Set(intros).size).toBe(CHANNELS.length);
  });

  it("reads the live locale: English folds are English, and still the channel's own", () => {
    // `S` is rebound on a language switch, so the copy must be read at call time.
    setActiveStrings(EN);
    const email = messagingHelpCopy("email");
    expect(email.intro).toBe(EN.email.intro);
    expect(email.trouble).not.toContain("循环");
    for (const text of [email.setupTitle, email.intro, ...email.setupSteps, ...email.trouble]) {
      expect(text).not.toMatch(/[一-鿿]/);
    }
    expect(messagingHelpCopy("feishu").intro).toBe(EN.feishu.intro);
  });
});
