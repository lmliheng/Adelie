/**
 * What a batch "use" was refused with, one sentence per refused machine.
 *
 * The server answers per machine id, with the reasons it can decide without ssh
 * (`packages/server/src/machines/service.ts`): the machine is this server's own, the id is not in
 * the ssh config, or bringing it in would mean installing and this server has no image to push.
 * Every one of them is about ONE machine of the batch, so every sentence names it — a batch of
 * several otherwise leaves "which of the ones I picked will not run" unanswered. That is 7.19's
 * rule at this spot: the reason belongs to the thing the reader chose.
 *
 * The reasons are kept apart rather than joined with spaces: two refusals are two answers to two
 * machines, and a batch can refuse for different causes at once (this server's own machine next
 * to a host that would need installing). Run together they read as one long sentence about the
 * batch; set one per line the reader can see which sentence belongs to which machine. The page
 * draws one line for a single refusal (plain text) and a list for several.
 *
 * The image sentence used to be the page-wide notice, word for word: it explains where images
 * come from (a packaged install, or the first hot push), which is the right account of the
 * missing image but says nothing about the host that was refused. Naming the host and saying what
 * it lacks keeps both halves; the header still carries the where-images-come-from notice.
 *
 * The mapping lives here rather than inside the component so that it is one function with a test,
 * not a condition inside a render.
 */
import type { MachineUseRefusal } from "@adelie/server/api";
import { S } from "../../lib/strings";

/** One refused machine, as the server answers it. */
export interface RefusedMachine {
  machineId: string;
  why: MachineUseRefusal;
}

/**
 * One sentence per refused machine, in the order the server answered them, or null when nothing
 * was refused. `aliasOf` turns an id into the name the reader saw; an id that is not in the list
 * (the "not in the ssh config" case) keeps standing for itself.
 */
export function useRefusalLines(
  refused: readonly RefusedMachine[],
  aliasOf: (machineId: string) => string,
): string[] | null {
  if (refused.length === 0) return null;
  return refused.map(({ machineId, why }) => {
    const alias = aliasOf(machineId);
    if (why === "self") return S.machines.refusedSelf(alias);
    if (why === "no-image") return S.machines.refusedNoImage(alias);
    return S.machines.refusedUnknown(alias);
  });
}
