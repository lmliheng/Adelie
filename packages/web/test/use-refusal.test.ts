/**
 * What a refused batch "use" leaves on the Machines page (src/features/machines/use-refusal.ts).
 *
 * The server answers refusals by machine id — "this is my own machine", "not in the ssh config",
 * "no image to install with" — and the page used to say the first two with the machine's name
 * while the third quoted the page-wide notice, which never named the host. In a batch that is
 * exactly the question left open: which of the ones I picked will not run.
 *
 * - Nothing refused: no line at all (the page keeps the header clear).
 * - Every reason names the machine it is about, in both locales, and each reason reads
 *   differently — they call for different things.
 * - An id with no row to name keeps standing for itself.
 * - Several refusals stay several: one sentence per machine, in the order the server answered.
 *   The page draws a single refusal as plain text and several as a list, so two machines refused
 *   for two different causes are two lines rather than one paragraph about the batch.
 * - The "where images come from" sentence rides along only when a machine was actually refused
 *   for want of one: that reason raises the question, the others do not.
 */
import { afterEach, describe, expect, it } from "vitest";
import { refusalMentionsImage, useRefusalLines } from "../src/features/machines/use-refusal";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("useRefusalLines", () => {
  it("says nothing when the batch was accepted", () => {
    expect(useRefusalLines([], (id) => id)).toBeNull();
  });

  it("names the machine in each reason, in both locales", () => {
    const reasons = ["self", "unknown-machine", "no-image"] as const;
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = reasons.map(
        (why) => useRefusalLines([{ machineId: "lab", why }], (id) => id)?.[0] ?? "",
      );
      for (const text of texts) expect(text).toContain("lab");
      // Three conditions, three explanations: "this is my own machine" and "no image to install
      // with" send the reader to different places.
      expect(new Set(texts).size).toBe(reasons.length);
      if (dict === ZH) for (const text of texts) expect(text).toMatch(/[一-鿿]/);
    }
  });

  it("says why the host without the program cannot be brought in", () => {
    setActiveStrings(ZH);
    const lines = useRefusalLines([{ machineId: "ssh:nas", why: "no-image" }], () => "nas");
    expect(lines).toHaveLength(1);
    const text = lines?.[0] ?? "";
    expect(text).toBe(S.machines.refusedNoImage("nas"));
    // The two facts the reader needs: which host, and that installing is what is missing.
    expect(text).toContain("nas");
    expect(text).toContain("安装镜像");
    // The id is not what a person saw, so it does not stand in for the name.
    expect(text).not.toContain("ssh:nas");
  });

  it("keeps an id with no row to name as itself", () => {
    setActiveStrings(ZH);
    // A host that is not in the ssh config has no alias: the page passes the id through.
    const lines = useRefusalLines([{ machineId: "ssh:ghost", why: "unknown-machine" }], (id) => id);
    expect(lines?.[0]).toContain("ssh:ghost");
  });

  it("keeps a batch apart: one sentence per refused machine, in the server's order", () => {
    setActiveStrings(ZH);
    const lines = useRefusalLines(
      [
        { machineId: "a", why: "self" },
        { machineId: "b", why: "no-image" },
      ],
      (id) => id.toUpperCase(),
    );
    // Not joined with a space: two machines are two answers, and each line stands on its own.
    expect(lines).toEqual([S.machines.refusedSelf("A"), S.machines.refusedNoImage("B")]);
    for (const line of lines ?? []) expect(line).toMatch(/[。]$/);
  });
});

describe("refusalMentionsImage", () => {
  it("answers yes when one machine of the batch was refused for want of an image", () => {
    // A batch can refuse for several causes at once; the image sentence is about the fact it
    // raises, so one such machine is enough to bring it along.
    expect(
      refusalMentionsImage([
        { machineId: "a", why: "self" },
        { machineId: "b", why: "no-image" },
      ]),
    ).toBe(true);
  });

  it("answers no when the refusals are about something else", () => {
    // "This is my own machine" and "not in the ssh config" send the reader somewhere else;
    // an answer about where images come from would be one to a question nobody asked.
    expect(
      refusalMentionsImage([
        { machineId: "a", why: "self" },
        { machineId: "b", why: "unknown-machine" },
      ]),
    ).toBe(false);
  });

  it("answers no when nothing was refused", () => {
    expect(refusalMentionsImage([])).toBe(false);
  });
});
