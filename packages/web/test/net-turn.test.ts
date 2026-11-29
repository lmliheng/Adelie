import { describe, expect, it } from "vitest";
import type { ChatItem } from "../src/lib/omni/stream-model";
import { countNetTurns, opensNetTurn } from "../src/features/chat/net-turn";

let nextId = 1;
const user = (text = "hi", sender?: "harness"): ChatItem => ({
  kind: "user_text",
  id: nextId++,
  text,
  ...(sender === undefined ? {} : { sender }),
});
const image = (): ChatItem => ({
  kind: "user_image",
  id: nextId++,
  imageUrl: "data:image/png;base64,AA",
});
const video = (): ChatItem => ({
  kind: "user_video",
  id: nextId++,
  videoUrl: "data:video/mp4;base64,AA",
});
const answer = (): ChatItem => ({
  kind: "assistant_text",
  id: nextId++,
  text: "ok",
  streaming: false,
});
const thinking = (): ChatItem => ({
  kind: "thinking",
  id: nextId++,
  thinking: "hmm",
  streaming: false,
});
const steering = (): ChatItem => ({ kind: "user_steering", id: nextId++, text: "also this" });
const notice = (): ChatItem => ({ kind: "background_notice", id: nextId++, text: "done" });

describe("countNetTurns", () => {
  it("counts one turn per prompt, however many parts the prompt arrived in", () => {
    // A prompt with two images and a clip is one message: the stream must not number each part.
    expect(countNetTurns([image(), image(), video(), user("describe these")])).toBe(1);
    expect(countNetTurns([user(), image()])).toBe(1);
  });

  it("opens a new turn after the reply, and only then", () => {
    expect(countNetTurns([user(), answer(), user()])).toBe(2);
    expect(countNetTurns([user(), thinking(), user(), answer(), user()])).toBe(3);
  });

  it("does not count steering messages or in-task notices as turns", () => {
    expect(countNetTurns([user(), steering(), notice(), answer()])).toBe(1);
  });

  it("counts harness-injected prompts, which are ordinary user messages in the stream", () => {
    expect(countNetTurns([user(), answer(), user("continue", "harness"), answer()])).toBe(2);
  });

  it("an empty transcript has no turns", () => {
    expect(countNetTurns([])).toBe(0);
    expect(countNetTurns([answer(), thinking()])).toBe(0);
  });
});

describe("opensNetTurn", () => {
  it("agrees with countNetTurns on what opens a turn", () => {
    const first = user();
    const second = image();
    expect(opensNetTurn(first, false)).toBe(true);
    expect(opensNetTurn(second, true)).toBe(false);
    expect(opensNetTurn(second, false)).toBe(true);
    expect(opensNetTurn(answer(), false)).toBe(false);
    expect(opensNetTurn(steering(), false)).toBe(false);
  });
});
