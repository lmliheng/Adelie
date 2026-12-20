/**
 * The chat page's 待做 card: the pure list edits (add / tick / priority / remove / count), the
 * comparison that decides which entries just completed for the to-do notification, and the
 * written/completed timestamps each edit stamps.
 *
 * The card replaces its whole list on every edit (that is what `PUT /api/sessions/:id/todos`
 * takes), so these pure functions are the page's entire vocabulary for the list — no React tree
 * needed, and none available: this package's tests run without a DOM.
 */
import { describe, expect, it } from "vitest";
import type { SessionTodoItem } from "@adelie/server/api";
import {
  addTodo,
  cycleTodoPriority,
  newTodosSince,
  newlyCompletedTodos,
  nextTodoPriority,
  removeTodo,
  remainingTodos,
  todoIdentity,
  todoPriority,
  toggleTodo,
} from "../src/features/account/session-todos";

const NOW = "2026-12-20T01:02:03.000Z";
const list = (...texts: string[]): SessionTodoItem[] =>
  texts.map((text) => ({ text, done: false }));

describe("the to-do list's edits", () => {
  it("appends a trimmed entry stamped with its written time, priority and no completion time", () => {
    expect(addTodo(list("a"), "  b  ", NOW)).toEqual([
      { text: "a", done: false },
      { text: "b", done: false, priority: "normal", createdAt: NOW, completedAt: null },
    ]);
    const before = list("a");
    expect(addTodo(before, "   ", NOW)).toEqual(before);
    // A new list either way: the caller hands the result straight to save(), which compares
    // lengths, so a blank add must not produce a different array of the same length.
    expect(addTodo(before, "  ", NOW)).not.toBe(before);
  });

  it("ticks one entry and records its completion time; unticking clears it", () => {
    expect(toggleTodo(list("a", "b"), 1, NOW)).toEqual([
      { text: "a", done: false },
      { text: "b", done: true, completedAt: NOW },
    ]);
    expect(toggleTodo([{ text: "a", done: true, completedAt: NOW }], 0, NOW)).toEqual([
      { text: "a", done: false, completedAt: null },
    ]);
  });

  it("cycles a priority through normal → high → low → normal", () => {
    expect(todoPriority({ text: "a", done: false })).toBe("normal");
    expect(nextTodoPriority(undefined)).toBe("high");
    expect(nextTodoPriority("high")).toBe("low");
    expect(nextTodoPriority("low")).toBe("normal");
    expect(cycleTodoPriority([{ text: "a", done: false }], 0)).toEqual([
      { text: "a", done: false, priority: "high" },
    ]);
  });

  it("drops one entry by position, leaving the rest in order", () => {
    expect(removeTodo(list("a", "b", "c"), 1)).toEqual(list("a", "c"));
    expect(removeTodo(list("a"), 0)).toEqual([]);
  });

  it("counts what is left, not what is there", () => {
    expect(
      remainingTodos([
        { text: "a", done: true },
        { text: "b", done: false },
      ]),
    ).toBe(1);
    expect(remainingTodos([])).toBe(0);
  });
});

describe("which entries just completed", () => {
  it("names only entries that went from open to done", () => {
    const before: SessionTodoItem[] = [
      { text: "旧的", done: true, completedAt: NOW },
      { text: "在做的", done: false },
      { text: "还没开始", done: false },
    ];
    const after: SessionTodoItem[] = [
      { text: "旧的", done: true, completedAt: NOW },
      { text: "在做的", done: true, completedAt: "2026-12-20T02:00:00.000Z" },
      { text: "还没开始", done: false },
    ];
    expect(newlyCompletedTodos(before, after)).toEqual([
      { text: "在做的", done: true, completedAt: "2026-12-20T02:00:00.000Z" },
    ]);
  });

  it("does not re-notify when a done entry merely moves or the list is unchanged", () => {
    const done: SessionTodoItem = { text: "完成了", done: true, completedAt: NOW };
    const open: SessionTodoItem = { text: "没完", done: false };
    expect(newlyCompletedTodos([done, open], [open, done])).toEqual([]);
    expect(newlyCompletedTodos([done], [done])).toEqual([]);
    expect(newlyCompletedTodos([], [open])).toEqual([]);
  });

  it("counts same-text entries as a multiset, so a second completion still notifies", () => {
    const one: SessionTodoItem = { text: "同名", done: true, completedAt: NOW };
    const two: SessionTodoItem = { text: "同名", done: true, completedAt: NOW };
    expect(newlyCompletedTodos([one], [one, two])).toEqual([two]);
  });
});

describe("which entries are new for the red badge", () => {
  it("identifies an entry by its written time and text", () => {
    expect(todoIdentity({ text: "a", done: false, createdAt: NOW })).toBe(`${NOW}\u0000a`);
    expect(todoIdentity({ text: "a", done: false })).toBe("\u0000a");
    // Same text written at another moment is another entry.
    expect(todoIdentity({ text: "a", done: false, createdAt: NOW })).not.toBe(
      todoIdentity({ text: "a", done: false, createdAt: "2026-12-21T00:00:00.000Z" }),
    );
  });

  it("lists only entries whose identity is not among the seen ones", () => {
    const old: SessionTodoItem = { text: "旧的", done: false, createdAt: NOW };
    const added: SessionTodoItem = { text: "新加的", done: false, createdAt: NOW };
    const seen = [todoIdentity(old)];
    expect(newTodosSince(seen, [old, added])).toEqual([added]);
    expect(newTodosSince(seen, [old])).toEqual([]);
    expect(newTodosSince(seen, [added])).toEqual([added]);
  });

  it("counts duplicated identities as a multiset", () => {
    const entry: SessionTodoItem = { text: "同名", done: false };
    const key = todoIdentity(entry);
    expect(newTodosSince([key], [entry, { ...entry }])).toEqual([{ ...entry }]);
    expect(newTodosSince([key, key], [entry, { ...entry }])).toEqual([]);
  });
});
