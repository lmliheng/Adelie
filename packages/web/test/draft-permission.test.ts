/**
 * A draft's permission defaults (features/chat/draft-permission.ts). The hook that asks a server
 * is exercised through the e2e suites; what the page decides from its answer is here:
 *
 * - The create request names a mode only when it is a choice — the person's pick, else the
 *   Project's pin, else nothing, and the server creating the Session applies its own default.
 * - The button shows the pick, else the target's default preset, else `allow-all` — only once the
 *   target has answered, so it never draws a mode borrowed from another server.
 */
import { describe, expect, it } from "vitest";
import type { ApprovalMode, ChatDefaultsDto } from "@adelie/server/api";
import {
  requestedApproval,
  shownApproval,
  type TargetDefaults,
} from "../src/features/chat/draft-permission";

/** A server's sandbox view whose default preset gives `mode`. */
const SANDBOX_WITH = (mode: ApprovalMode) => ({
  mode: "danger-full-access" as const,
  network: "open" as const,
  defaultApprovalMode: mode,
});

const local = (answer: ChatDefaultsDto | null, machine: string | null = null): TargetDefaults => ({
  machine,
  answer,
});

describe("requestedApproval", () => {
  it("names the person's pick over everything the servers say", () => {
    const target = local({ approvalMode: "read-only", sandbox: SANDBOX_WITH("always-ask") });
    expect(requestedApproval("deny-all", target, "read-only")).toBe("deny-all");
  });

  it("names the Project's pin the target holds a copy of", () => {
    expect(requestedApproval(null, local({ approvalMode: "read-only" }), undefined)).toBe(
      "read-only",
    );
  });

  it("names this server's pin while the target has not answered", () => {
    expect(requestedApproval(null, local(null, "lab"), "read-only")).toBe("read-only");
    expect(requestedApproval(null, local(null, "lab"), undefined)).toBeUndefined();
  });

  it("leaves the mode out when the answer holds neither a pin nor a pick", () => {
    // The target's default preset decides that — sending it back would pin whatever this page
    // last read.
    const target = local({ sandbox: SANDBOX_WITH("always-ask") });
    expect(requestedApproval(null, target, undefined)).toBeUndefined();
  });
});

describe("shownApproval", () => {
  it("shows nothing until the target has answered", () => {
    expect(shownApproval(null, local(null, "lab"), "read-only")).toBeNull();
    expect(shownApproval("deny-all", local(null, "lab"), undefined)).toBeNull();
  });

  it("shows the person's pick", () => {
    expect(shownApproval("deny-all", local({ approvalMode: "read-only" }), undefined)).toBe(
      "deny-all",
    );
  });

  it("shows the target's default preset when nothing is picked or pinned", () => {
    const target = local({ sandbox: SANDBOX_WITH("always-ask") });
    expect(shownApproval(null, target, undefined)).toBe("always-ask");
  });

  it("shows allow-all when the target reports no default preset", () => {
    expect(shownApproval(null, local({}), undefined)).toBe("allow-all");
  });

  it("follows the pin once the target answers with it", () => {
    // The Project's block travelled to the machine, so its pin is what the button shows there.
    expect(shownApproval(null, local({ approvalMode: "read-only" }), undefined)).toBe("read-only");
  });
});
