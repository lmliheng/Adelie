/**
 * The mark that identifies a "Create with AI" conversation (src/lib/agent-creation-chat.ts):
 * the first typed message carries the dialog's fixed tail, which is the only thing the Session
 * DTO does not hide from us. The excluded cases matter as much as the included ones — the
 * scheduled-task and Benchmark dialogs use the same modal with their own tails, and neither may
 * offer to delete a conversation that is still the person's workspace.
 */
import { describe, expect, it } from "vitest";
import {
  agentCreationNoticeKept,
  agentCreationNoticeKey,
  isAgentCreationPrompt,
  keepAgentCreationNotice,
  startedWithAgentCreation,
  type AgentCreationNoticeStorage,
} from "../src/lib/agent-creation-chat";
import { composeAiPrompt } from "../src/features/ai-create/ai-create-prompt";
import { S } from "../src/lib/strings";
import { en } from "../src/lib/strings-en";

describe("isAgentCreationPrompt", () => {
  it("recognizes the agent-creation tail in both languages", () => {
    expect(isAgentCreationPrompt(composeAiPrompt("做一个写作助手", S.agent.aiCreateTail))).toBe(
      true,
    );
    expect(isAgentCreationPrompt(composeAiPrompt("A writing helper", en.agent.aiCreateTail))).toBe(
      true,
    );
  });

  it("leaves the other AI-create tails alone", () => {
    // Same dialog, different object: a scheduled task and a Benchmark are not agent creation.
    expect(isAgentCreationPrompt(S.schedule.aiCreateTail("writer"))).toBe(false);
    expect(isAgentCreationPrompt(S.benchmark.aiCreateTail("writer"))).toBe(false);
    expect(isAgentCreationPrompt("帮我看看这个接口为什么超时")).toBe(false);
  });
});

describe("startedWithAgentCreation", () => {
  const creation = composeAiPrompt("做一个写作助手", S.agent.aiCreateTail);

  it("reads the first typed message, skipping harness inputs", () => {
    expect(
      startedWithAgentCreation([
        { kind: "user_text", id: 1, text: "goal round 1", sender: "harness" },
        { kind: "user_text", id: 2, text: creation },
        { kind: "assistant_text", id: 3, text: "建好了", streaming: false },
      ]),
    ).toBe(true);
  });

  it("is false when the conversation merely mentions the tail later", () => {
    expect(
      startedWithAgentCreation([
        { kind: "user_text", id: 1, text: "你好" },
        { kind: "user_text", id: 2, text: creation },
      ]),
    ).toBe(false);
  });

  it("is false for an empty transcript", () => {
    expect(startedWithAgentCreation([])).toBe(false);
  });
});

describe("the kept answer", () => {
  function memoryStorage(): AgentCreationNoticeStorage & { data: Map<string, string> } {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
    };
  }

  it("is remembered per Session and nowhere else", () => {
    const storage = memoryStorage();
    expect(agentCreationNoticeKept("s1", storage)).toBe(false);
    keepAgentCreationNotice("s1", storage);
    expect(agentCreationNoticeKept("s1", storage)).toBe(true);
    expect(agentCreationNoticeKept("s2", storage)).toBe(false);
    expect(storage.data.get(agentCreationNoticeKey("s1"))).toBe("1");
  });

  it("fails open when storage is absent or refuses", () => {
    expect(agentCreationNoticeKept("s1", null)).toBe(false);
    keepAgentCreationNotice("s1", null);
    const throwing: AgentCreationNoticeStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(agentCreationNoticeKept("s1", throwing)).toBe(false);
    expect(() => keepAgentCreationNotice("s1", throwing)).not.toThrow();
  });
});
