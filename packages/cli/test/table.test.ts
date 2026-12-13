/**
 * Display widths as the listing commands count them: a table cell is as wide as the terminal
 * draws it, so a zh title and an English one cut to the same number of columns take the same
 * room, and an emoji is two columns however many UTF-16 units it is built from.
 */
import { describe, expect, it } from "vitest";
import { cutToWidth, displayWidth } from "../src/table.js";

describe("displayWidth", () => {
  it("counts printable ASCII one column per character", () => {
    expect(displayWidth("")).toBe(0);
    expect(displayWidth("hello")).toBe(5);
    expect(displayWidth("a b-c_d!")).toBe(8);
  });

  it("counts a CJK character as two columns", () => {
    expect(displayWidth("我的订单")).toBe(8);
    expect(displayWidth("a我b")).toBe(4);
  });

  it("counts every emoji as two columns, however it is built", () => {
    // One code point (2 units), a pictograph with U+FE0F (2 units + the selector) and a ZWJ
    // sequence (3 code points) all draw as one emoji: two columns, not two / three / five.
    expect(displayWidth("🚀")).toBe(2);
    expect(displayWidth("🛠️")).toBe(2);
    expect(displayWidth("👨‍💻")).toBe(2);
    expect(displayWidth("👍🏽")).toBe(2);
    expect(displayWidth("🚀 ship")).toBe(7);
  });
});

describe("cutToWidth", () => {
  it("keeps an English title to the same number of characters", () => {
    expect(cutToWidth("y".repeat(70), 40)).toBe("y".repeat(40));
    expect(cutToWidth("short", 40)).toBe("short");
  });

  it("cuts a zh title at 40 columns, half the characters an English one keeps", () => {
    // 40 Chinese characters are 80 columns: the cut keeps the 20 that fit, never 40.
    const zh = "我的订单".repeat(10);
    expect(cutToWidth(zh, 40)).toBe("我的订单".repeat(5));
    // A zh title of exactly 40 columns fits whole.
    expect(cutToWidth("我的订单".repeat(5), 40)).toBe("我的订单".repeat(5));
  });

  it("keeps a whole emoji sequence at the boundary and drops it as a whole past it", () => {
    // `🛠️` ends exactly at column 40 and stays with its U+FE0F; `👨‍💻` would end at 41 and goes
    // as a whole, leaving no half of the ZWJ sequence behind.
    expect(cutToWidth(`${"x".repeat(38)}🛠️ tail`, 40)).toBe(`${"x".repeat(38)}🛠️`);
    expect(cutToWidth(`${"z".repeat(39)}👨‍💻 tail`, 40)).toBe("z".repeat(39));
  });

  it("cuts nothing when the text already fits, and never splits a character", () => {
    expect(cutToWidth("", 40)).toBe("");
    expect(cutToWidth("abc", 0)).toBe("");
    // The first character alone is wider than the one column allowed.
    expect(cutToWidth("中文", 1)).toBe("");
  });
});
