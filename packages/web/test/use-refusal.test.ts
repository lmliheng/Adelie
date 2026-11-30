/**
 * What a refused batch "use" leaves on the Machines page (src/features/machines/use-refusal.ts).
 *
 * The server answers refusals by machine id — "this is my own machine", "not in the ssh config",
 * "no image to install with" — and the page used to say the first two with the machine's name
 * while the third quoted the page-wide notice, which never named the host. In a batch that is
 * exactly the question left open: which of the ones I picked will not run.
 *
 * - Nothing refused: no sentence at all (the page keeps the header clear).
 * - Every reason names the machine it is about, in both locales, and each reason reads
 *   differently — they call for different things.
 * - An id with no row to name keeps standing for itself.
 * - Several refusals are one sentence: the strip has a single line.
 */
import { afterEach, describe, expect, it } from "vitest";
import { useRefusalText } from "../src/features/machines/use-refusal";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";

afterEach(() => {
  setActiveStrings(ZH);
});

describe("useRefusalText", () => {
  it("says nothing when the batch was accepted", () => {
    expect(useRefusalText([], (id) => id)).toBeNull();
  });

  it("names the machine in each reason, in both locales", () => {
    const reasons = ["self", "unknown-machine", "no-image"] as const;
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = reasons.map((why) => useRefusalText([{ machineId: "lab", why }], (id) => id));
      for (const text of texts) expect(text).toContain("lab");
      // Three conditions, three explanations: "this is my own machine" and "no image to install
      // with" send the reader to different places.
      expect(new Set(texts).size).toBe(reasons.length);
      if (dict === ZH) for (const text of texts) expect(text).toMatch(/[一-鿿]/);
    }
  });

  it("says why the host without the program cannot be brought in", () => {
    setActiveStrings(ZH);
    const text = useRefusalText([{ machineId: "ssh:nas", why: "no-image" }], () => "nas");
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
    const text = useRefusalText([{ machineId: "ssh:ghost", why: "unknown-machine" }], (id) => id);
    expect(text).toContain("ssh:ghost");
  });

  it("joins a batch into one sentence, one clause per refused machine", () => {
    setActiveStrings(ZH);
    const text = useRefusalText(
      [
        { machineId: "a", why: "self" },
        { machineId: "b", why: "no-image" },
      ],
      (id) => id.toUpperCase(),
    );
    expect(text?.startsWith(S.machines.refusedSelf("A"))).toBe(true);
    expect(text?.endsWith(S.machines.refusedNoImage("B"))).toBe(true);
    expect(text?.match(/[。]/g)?.length).toBe(2);
  });
});
