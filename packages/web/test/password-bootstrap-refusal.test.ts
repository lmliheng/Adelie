/**
 * A refused password sign-in or key install (src/features/machines/password-bootstrap-refusal.ts):
 * the lead in the reader's language, plus the server's concrete line as a note when it carries
 * something the lead cannot say.
 *
 * The five codes `POST /ssh-hosts/password/probe` and `/password` answer each have their own
 * sentence in both locales. Four of them carry ssh's stderr, the known_hosts reason or the
 * filesystem's words in the server message — that line rides under the lead as a labeled note.
 * `ssh_target_invalid` only carries an internal token (`shape` / `port` / `user`), so it gets no
 * note. A Host-block write failure's fixed English clause is stripped, leaving the reason alone.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "../src/api/client";
import { en as EN } from "../src/lib/strings-en";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { passwordBootstrapRefusal } from "../src/features/machines/password-bootstrap-refusal";

afterEach(() => {
  setActiveStrings(ZH);
});

const BOOTSTRAP_CODES = [
  "ssh_target_invalid",
  "ssh_login_failed",
  "ssh_host_key_changed",
  "ssh_key_install_failed",
  "ssh_host_write_failed",
];

const SSH_SAID = "Permission denied (publickey,password).";

describe("passwordBootstrapRefusal", () => {
  it("speaks every bootstrap code in both locales, each with its own sentence", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = BOOTSTRAP_CODES.map(
        (code) => passwordBootstrapRefusal(new ApiError(400, code, "RAW ENGLISH")).lead,
      );
      BOOTSTRAP_CODES.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH");
      });
      expect(new Set(texts).size).toBe(BOOTSTRAP_CODES.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });

  it("keeps ssh's own stderr as a labeled note under the lead", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const byCode = dict.errors.byCode as Record<string, string>;
      for (const code of ["ssh_login_failed", "ssh_key_install_failed", "ssh_host_key_changed"]) {
        const refused = passwordBootstrapRefusal(new ApiError(400, code, SSH_SAID));
        expect(refused.lead).toBe(byCode[code]);
        expect(refused.note).toBe(dict.machines.bootstrap.detailNote(SSH_SAID));
        expect(refused.note).toContain(SSH_SAID);
      }
    }
  });

  it("strips the fixed clause from a Host-block write failure, leaving only the reason", () => {
    const message =
      "The host block could not be written to ~/.ssh/config: EACCES: permission denied";
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const refused = passwordBootstrapRefusal(new ApiError(400, "ssh_host_write_failed", message));
      expect(refused.lead).toBe(dict.errors.byCode.ssh_host_write_failed);
      expect(refused.note).toBe(dict.machines.bootstrap.detailNote("EACCES: permission denied"));
      expect(refused.note).not.toContain("The host block could not be written");
    }
    // A message without the known clause is kept whole rather than silently dropped.
    const changed = passwordBootstrapRefusal(
      new ApiError(400, "ssh_host_write_failed", "ENOSPC: no space left on device"),
    );
    expect(changed.note).toBe(S.machines.bootstrap.detailNote("ENOSPC: no space left on device"));
  });

  it("adds no note for a malformed command: its detail is an internal token", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const refused = passwordBootstrapRefusal(
        new ApiError(
          400,
          "ssh_target_invalid",
          "That is not an ssh command this page can use (shape). Write it as: ssh user@host -p port",
        ),
      );
      expect(refused.lead).toBe(dict.errors.byCode.ssh_target_invalid);
      expect(refused.note).toBeNull();
      expect(refused.lead).not.toContain("shape");
    }
  });

  it("stands on the lead alone when the server said nothing, and falls back off ApiError", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      for (const message of ["", "   "]) {
        const refused = passwordBootstrapRefusal(new ApiError(400, "ssh_login_failed", message));
        expect(refused.note).toBeNull();
      }
      const local = passwordBootstrapRefusal(new Error("something local"));
      expect(local).toEqual({ lead: S.common.unknownError, note: null });
    }
  });
});
