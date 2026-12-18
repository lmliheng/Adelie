/**
 * A refused ssh host save (src/features/machines/ssh-host-refusal.ts): which field under the form
 * the sentence goes under, and in whose words.
 *
 * The ssh-host routes answer 400 `ssh_host_invalid` with `<field>: <rule>` in the server's
 * English, and 409 `ssh_host_exists` for a taken alias. The dialog used to hand everything to
 * `apiErrorText`, which leaves `ssh_host_invalid` on the server's sentence — so a Chinese form
 * ended in English under the alias field, even when the server named another field. Each rule now
 * has a field-level sentence in both locales; an unrecognised field or rule keeps the server's
 * words rather than inventing a summary.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { sshHostRefusal } from "../src/features/machines/ssh-host-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

const ONE_WORD =
  "must be one word without invalid characters; aliases, host names, and users cannot start with a dash";

describe("sshHostRefusal", () => {
  it("puts ssh_host_exists under the alias field in both locales", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      expect(sshHostRefusal(new ApiError(409, "ssh_host_exists", "RAW ENGLISH"))).toEqual({
        field: "alias",
        text: dict.machines.host.exists,
      });
    }
  });

  it("splits ssh_host_invalid by the field the server named, in the reader's language", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const cases = [
        ["alias", ONE_WORD, dict.machines.host.invalidAlias],
        ["hostName", ONE_WORD, dict.machines.host.invalidHostName],
        ["user", ONE_WORD, dict.machines.host.invalidUser],
        ["identityFile", ONE_WORD, dict.machines.host.invalidIdentityFile],
        ["port", "must be an integer between 1 and 65535", dict.machines.host.portRange],
        ["alias", "required", dict.common.requiredField],
        ["hostName", "required", dict.common.requiredField],
      ] as const;
      for (const [field, why, expected] of cases) {
        const refused = sshHostRefusal(new ApiError(400, "ssh_host_invalid", `${field}: ${why}`));
        expect(refused, `${field} / ${why}`).toEqual({ field, text: expected });
        expect(refused.text).not.toBe(`${field}: ${why}`);
      }
      if (dict === ZH) {
        const fieldSentence = sshHostRefusal(
          new ApiError(400, "ssh_host_invalid", `user: ${ONE_WORD}`),
        );
        expect(fieldSentence.text).toMatch(/[一-鿿]/);
      }
    }
  });

  it("keeps the server's own words for a field or rule this build does not recognise", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      // A new field the server learned, or a reworded rule: no summary, and still under alias.
      expect(sshHostRefusal(new ApiError(400, "ssh_host_invalid", "proxyJump: required"))).toEqual({
        field: "alias",
        text: "proxyJump: required",
      });
      expect(sshHostRefusal(new ApiError(400, "ssh_host_invalid", "alias: too long"))).toEqual({
        field: "alias",
        text: "alias: too long",
      });
    }
  });

  it("lands other refusals under the alias field through the shared code table", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const byCode = dict.errors.byCode as Record<string, string>;
      expect(sshHostRefusal(new ApiError(404, "ssh_host_not_found", "RAW ENGLISH"))).toEqual({
        field: "alias",
        text: byCode.ssh_host_not_found,
      });
      expect(sshHostRefusal(new ApiError(500, "internal", "RAW ENGLISH"))).toEqual({
        field: "alias",
        text: byCode.internal,
      });
      expect(sshHostRefusal(new Error("offline"))).toEqual({
        field: "alias",
        text: dict.common.unknownError,
      });
    }
  });
});
