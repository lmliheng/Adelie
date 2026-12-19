/**
 * Server error → display text (`apiErrorText`), and the error the api client builds. The
 * server's messages are English-only by design, so the UI derives its text from the error code;
 * a code missing from the table falls through to the raw English message.
 *
 * - The three "cannot compact" refusals stay three distinct explanations, in both languages.
 * - The Chinese UI shows Chinese text for the errors an ordinary session can surface.
 * - A code nobody mapped still falls back to the server's message; a non-ApiError reads as the
 *   generic failure.
 * - A numeric Retry-After header survives onto the ApiError.
 */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError, apiFetch } from "../src/api/client";
import { apiErrorText, refusalText } from "../src/lib/api-error";
import { S, setActiveStrings, zh as ZH } from "../src/lib/strings";
import { en as EN } from "../src/lib/strings-en";
import { apiError, stubFetch } from "./helpers/fetch";

/** The English message the server actually sends, so an unmapped code is visibly distinguishable. */
const serverError = (code: string): ApiError =>
  new ApiError(409, code, "RAW ENGLISH SERVER MESSAGE");

afterEach(() => {
  setActiveStrings(ZH);
});

describe("apiErrorText", () => {
  it("localizes each compaction refusal separately in both locales", () => {
    const codes = ["compaction_not_configured", "nothing_to_compact", "already_compacted"];

    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = codes.map((c) => apiErrorText(serverError(c)));
      // Mapped, so the raw server message never reaches the user.
      for (const t of texts) expect(t).not.toBe("RAW ENGLISH SERVER MESSAGE");
      // Three reasons, three explanations: telling someone who just compacted that they have
      // not spoken yet is the regression this guards.
      expect(new Set(texts).size).toBe(3);
    }
  });

  it("localizes each model-switch refusal separately in both locales", () => {
    const codes = [
      "same_model",
      "model_not_configured",
      "model_unavailable",
      "compaction_not_configured",
      "task_in_progress",
      "compacting",
    ];
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = codes.map((c) => apiErrorText(serverError(c)));
      for (const t of texts) expect(t).not.toBe("RAW ENGLISH SERVER MESSAGE");
      expect(new Set(texts).size).toBe(codes.length);
    }
  });

  it("gives the Chinese UI Chinese text for the errors it can surface", () => {
    setActiveStrings(ZH);
    // A representative slice of the codes an ordinary session can produce: compaction refusals,
    // stale-resource races, and the catch-all a server bug returns.
    const reachable = [
      "compaction_not_configured",
      "nothing_to_compact",
      "already_compacted",
      "session_not_found",
      "approval_not_found",
      "process_not_found",
      "process_running",
      "memory_file_not_found",
      "memory_scope_not_found",
      "trace_not_found",
      "platform_rate_limited",
      // The Workspace picker's "Allow access" in the desktop app: no shell, or no answer.
      "shell_unreachable",
      "timeout",
      "internal",
    ];
    for (const code of reachable) {
      const text = apiErrorText(serverError(code));
      expect(text, `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      expect(text, `${code} has no Chinese text`).toMatch(/[一-鿿]/);
    }
  });

  it("still falls back to the server message for a code nobody has mapped", () => {
    setActiveStrings(ZH);
    expect(apiErrorText(serverError("some_code_from_the_future"))).toBe(
      "RAW ENGLISH SERVER MESSAGE",
    );
  });

  it("reports a non-ApiError as the generic failure, not a stray object", () => {
    setActiveStrings(ZH);
    expect(apiErrorText(new Error("boom"))).toBe(S.common.unknownError);
  });

  it("keeps a numeric Retry-After header on the ApiError", async () => {
    stubFetch(() => apiError(429, "platform_rate_limited", "slow down", { "retry-after": "7" }));

    await expect(apiFetch("/api/platform-rate-limit-test")).rejects.toMatchObject({
      status: 429,
      code: "platform_rate_limited",
      retryAfterSeconds: 7,
    });
  });
});

/**
 * The device subsystem's refusals reach a dialog through `apiErrorText` too (the Devices page's
 * pairing strip and every failed command), so each of its codes needs a sentence in the reader's
 * language — otherwise a Chinese dialog ends in the server's English line.
 */
describe("device refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // Mirrors `DeviceErrorCode` in packages/device/src/protocol.ts minus the two generic codes, plus
  // the two the bridge hub mints itself (packages/server/src/devices/bridges.ts:
  // bridge_replaced / bridge_gone). `not_found` already has a generic sentence and `bad_request`
  // deliberately keeps the server's own account of the bad argument — asserted below.
  const deviceCodes = [
    "capability_denied",
    "approval_required",
    "device_offline",
    "device_unauthorized",
    "bridge_offline",
    "bridge_mismatch",
    "bridge_replaced",
    "bridge_gone",
    "command_failed",
    "command_timeout",
    "bad_frame",
    "adb_missing",
    "adapter_missing",
    "unsupported",
  ];

  it("names every device code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = deviceCodes.map((code) => apiErrorText(serverError(code)));
      deviceCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // One explanation per condition: "not granted" and "phone offline" are different fixes.
      expect(new Set(texts).size).toBe(deviceCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });

  it("keeps not_found localized and bad_request on the server's own words", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      expect(apiErrorText(serverError("not_found")), "not_found is not localized").not.toBe(
        "RAW ENGLISH SERVER MESSAGE",
      );
      // A 400's sentence names what the server wanted ("defaultModel must be included in
      // models."); a generic line here would throw that account away.
      expect(apiErrorText(serverError("bad_request"))).toBe("RAW ENGLISH SERVER MESSAGE");
    }
  });
});

/**
 * The machine family (`packages/server/src/http/routes/machines.ts` plus `machines/proxy.ts`)
 * reaches the reader through `apiErrorText` too: the Machines page's use / connect / restart
 * controls, the ssh host form, and every request forwarded to a remote machine. Each code needs
 * a sentence in the reader's language, or a Chinese screen ends in the server's English line.
 */
describe("machine refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // One entry per refusal the routes in machines.ts answer with, plus the three the proxy mints
  // when a forwarded request has nobody to reach. `bad_request` (which machine id was missing)
  // and `ssh_host_invalid` (which field, and why) keep the server's own account of the argument —
  // asserted below, exactly as the device block does for `bad_request`. The password bootstrap's
  // five codes are here too: the dialog shows their lead through `passwordBootstrapRefusal` and
  // keeps the server's concrete line as a note (tested in password-bootstrap-refusal.test.ts).
  const machineCodes = [
    "ssh_host_exists",
    "ssh_host_not_found",
    "ssh_host_foreign",
    "ssh_target_invalid",
    "ssh_login_failed",
    "ssh_host_key_changed",
    "ssh_key_install_failed",
    "ssh_host_write_failed",
    "install_running",
    "self_install",
    "no_install_image",
    "connect_running",
    "self_connect",
    "not_installed",
    "connect_unsupported",
    "connect_refused",
    "job_running",
    "self_restart",
    "unknown_machine",
    "machine_not_answering",
    "server_unreachable",
    "not_connected",
  ];

  it("names every machine code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = machineCodes.map((code) => apiErrorText(serverError(code)));
      machineCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // One explanation per condition: "an install is running", "a connect is running" and "a job
      // is running" are three different waits, and "install on another machine" is not "restart
      // it from here".
      expect(new Set(texts).size).toBe(machineCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });

  it("keeps the argument-specific codes on the server's own words", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      // "alias: required" names the field and the rule; a generic line would lose both.
      expect(apiErrorText(serverError("ssh_host_invalid"))).toBe("RAW ENGLISH SERVER MESSAGE");
      expect(apiErrorText(serverError("bad_request"))).toBe("RAW ENGLISH SERVER MESSAGE");
    }
  });
});

/**
 * The Models page's key authorization: Penguin Go's relay and ModelScope's bridge share one
 * dialog (key-auth-dialog.tsx) and the PKCE providers another, and both put a failed attempt
 * through `apiErrorText` — so each of their codes needs a sentence in the reader's language, or
 * a Chinese dialog ends in the server's English line.
 */
describe("authorization refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // One entry per refusal the three chains answer with: platform-auth-service.ts (the relay, its
  // sync and a flow that is already gone), modelscope-auth-service.ts and model-oauth-service.ts.
  // `bad_request` — which field of the flow request was wrong — stays on the server's own words.
  const authCodes = [
    "platform_unreachable",
    "platform_start_failed",
    "platform_sync_failed",
    "platform_reauthorization_required",
    "platform_auth_not_retryable",
    "platform_auth_flow_used",
    "platform_auth_flow_not_found",
    "modelscope_unreachable",
    "modelscope_rate_limited",
    "modelscope_start_failed",
    "modelscope_auth_not_retryable",
    "modelscope_auth_flow_used",
    "modelscope_auth_flow_not_found",
    "model_oauth_flow_not_found",
    "model_oauth_flow_used",
  ];

  it("names every authorization refusal in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = authCodes.map((code) => apiErrorText(serverError(code)));
      authCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // One line per condition: "could not reach it" is not "it refused", and "this flow has
      // expired" is not "its code was already used" — the next step differs for each.
      expect(new Set(texts).size).toBe(authCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * The terminal family (packages/server/src/terminal/{manager,routes}.ts): a shell the dock or
 * standalone terminal page asked to create / attach / kill. Terminal requests do not use
 * `apiFetch`, but the same refusal codes can still reach `apiErrorText` (the kill path is an
 * ApiError) and the refusal helpers read this table directly — each code needs a sentence in
 * the reader's language, or a Chinese screen ends in the server's English line.
 */
describe("terminal refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const terminalCodes = [
    "terminal_not_found",
    "terminal_limit_reached",
    "terminal_exited",
    "terminal_spawn_failed",
    "cwd_not_absolute",
    "cwd_not_found",
    "cwd_not_a_dir",
  ];

  it("names every terminal refusal in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = terminalCodes.map((code) => apiErrorText(serverError(code)));
      terminalCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      expect(new Set(texts).size).toBe(terminalCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * The storage ledger page (packages/server/src/services/storage-service.ts and
 * http/routes/admin-storage.ts): cleanup-mode gate, scan/apply/pin and the trash all put a
 * refusal through `refusalText` / `apiErrorText`, so each code needs a sentence in the reader's
 * language — otherwise a Chinese settings page ends in the server's English line.
 */
describe("storage refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // One entry per refusal the storage service answers with. `path_not_allowed` is also the
  // `reason` on a failed apply row (see features/settings/storage-item-reason.ts).
  const storageCodes = [
    "storage_mode_off",
    "storage_busy",
    "plan_not_found",
    "plan_used",
    "plan_expired",
    "plan_stale",
    "nothing_selected",
    "trash_not_found",
    "trash_unavailable",
    "invalid_trash_id",
    "invalid_trash_ttl",
    "unknown_path",
    "class_not_executable",
    "path_not_allowed",
    "pinned_path",
    "entry_still_live",
    "invalid_pin",
  ];

  it("names every storage refusal in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = storageCodes.map((code) => apiErrorText(serverError(code)));
      storageCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // One explanation per condition: a stale bill, a pinned path and a running operation need
      // different next steps, so they cannot collapse into one sentence.
      expect(new Set(texts).size).toBe(storageCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * The organization service and its organization routes (packages/server/src/runtime/organization/
 * service.ts, http/routes/organizations.ts): channel dialogs, the channel composer, and the
 * employee / ticket / handbook pages all put these refusals through `refusalText` /
 * `apiErrorText`, so each code needs a sentence in the reader's language — otherwise a Chinese
 * page ends in the server's English line.
 */
describe("organization refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // Every code the organization service and its routes answer with that had no sentence before.
  const organizationCodes = [
    "channel_not_found",
    "channel_exists",
    "channel_archived",
    "not_a_member",
    "mention_not_member",
    "invalid_principal",
    "not_employee_session",
    "not_ticket_owner",
    "all_hands_immutable",
    "slug_required",
    "invalid_workspace",
    "invalid_path",
  ];

  it("names every organization refusal in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = organizationCodes.map((code) => apiErrorText(serverError(code)));
      organizationCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // An archived channel, a missing membership and a taken id are different situations with
      // different next steps, so they cannot collapse into one sentence.
      expect(new Set(texts).size).toBe(organizationCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * The messaging channels (`packages/server/src/http/routes/messaging.ts`): the channel card's
 * save, test-connection, toggle and test-message slots, and both scan-to-connect cards, all put
 * these refusals through `refusalText` / `apiErrorText`. The dictionary had sentences only for
 * Feishu and Telegram; each code below would otherwise reach a Chinese screen as the server's
 * English line.
 */
describe("messaging channel refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // Every code the messaging routes answer with for QQ / WeChat / email that had no sentence
  // before: the three per-channel codes `registerChannelRoutes` mints for every channel, each
  // channel's own credential requirement, and the two scan-to-connect codes.
  const messagingCodes = [
    "qq_not_bound",
    "qq_no_chat",
    "qq_send_failed",
    "qq_secret_required",
    "qq_scan_failed",
    "qq_scan_task_unknown",
    "wechat_not_bound",
    "wechat_no_chat",
    "wechat_send_failed",
    "wechat_token_required",
    "wechat_scan_failed",
    "wechat_scan_task_unknown",
    "email_not_bound",
    "email_no_chat",
    "email_send_failed",
    "email_auth_code_required",
  ];

  it("names every channel code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = messagingCodes.map((code) => apiErrorText(serverError(code)));
      messagingCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // "not bound", "no chat yet" and "send failed" are three different situations, and each
      // channel says which one it is about; none of them may collapse into another's sentence.
      expect(new Set(texts).size).toBe(messagingCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * The Workspace files panel and attachment upload routes (`dirs.ts`,
 * `workspace-files-service.ts`, `upload-staging.ts`, `multipart-uploads.ts`, `sessions.ts`): the
 * directory listing, folder move, message send and chunked upload refusals all go through
 * `refusalText` / `apiErrorText`. Without a sentence here a Chinese screen would print the
 * server's English line. The three preview codes are deliberately absent — the panel already
 * answers them with its own localized copy.
 */
describe("workspace file and upload refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const workspaceUploadCodes = [
    "dir_read_failed",
    "cross_device",
    "too_many_uploads",
    "upload_missing",
    "too_many_images",
    "upload_not_found",
    "upload_incomplete",
    "video_too_large",
  ];

  it("names every workspace and upload code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = workspaceUploadCodes.map((code) => apiErrorText(serverError(code)));
      workspaceUploadCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      expect(new Set(texts).size).toBe(workspaceUploadCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * The remaining refusals shown through `refusalText` in the plugin settings card, proxy
 * reachability block and subagent panel (`admin-plugin-config.ts`, `admin-settings.ts`,
 * `sessions.ts`). `plugin_config_invalid` is deliberately absent — the card reads the named
 * field out of the server's message.
 */
describe("plugin settings, proxy probe and subagent refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const panelCodes = ["plugin_config_unknown", "probe_target_not_found", "subagent_busy"];

  it("names every code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = panelCodes.map((code) => apiErrorText(serverError(code)));
      panelCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      expect(new Set(texts).size).toBe(panelCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * Refusals shown through `apiErrorText` while creating or deleting Projects, agents and
 * users, or changing a Project as a non-owner (`project-service.ts`, `agent-service.ts`,
 * `admin-service.ts`, `project-access.ts`). Each lands beside the field or in the confirm
 * dialog's refusal slot, so the reader needs the app's own sentence instead of the server's.
 */
describe("project, agent and user management refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const managementCodes = [
    "invalid_project_id",
    "project_id_prefix_required",
    "cannot_delete_default_project",
    "owner_required",
    "invalid_agent_id",
    "cannot_delete_builtin_agent",
    "invalid_user_id",
  ];

  it("names every code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = managementCodes.map((code) => apiErrorText(serverError(code)));
      managementCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      expect(new Set(texts).size).toBe(managementCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * A send refused because the Session's follow-up queue is full (`runtime/session-manager.ts`
 * answers 429 `queue_full` with the Session id and count in the English body). Both the composer
 * and the subagent panel display it through `sendRefusalLine` → `apiErrorText`, so a Chinese
 * screen needs a sentence of the app's own.
 */
describe("full follow-up queue refusal", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  it("names queue_full in both locales, in Chinese for the Chinese UI", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = apiErrorText(serverError("queue_full"));
      expect(text).not.toBe("RAW ENGLISH SERVER MESSAGE");
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
    }
  });
});

/**
 * Saving the command policy in the Project settings security-policy page
 * (`http/routes/command-policy.ts` PUT, shown through `commandPolicySaveRefused` → `refusalText`).
 * The page already validates the regex locally and mirrors the route's ceilings, so these three
 * server answers are a backstop — still no reason to print the server's English line.
 */
describe("command policy save refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const commandPolicyCodes = ["invalid_rules", "invalid_rule_pattern", "invalid_enabled"];

  it("names every code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = commandPolicyCodes.map((code) => apiErrorText(serverError(code)));
      commandPolicyCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      expect(new Set(texts).size).toBe(commandPolicyCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * Saving the account's keyboard shortcuts (`services/keybindings.ts`) or the draft screen's
 * shortcuts (`services/draft-shortcuts.ts`) through `PUT /api/me/prefs`: the shortcuts page shows
 * the refusal through `refusalText` and the shortcut editor through `apiErrorText`. Both editors
 * check locally first and mirror the server's limits, so these two codes are a backstop — yet the
 * raw English line naming internal fields (`keybindings.linux.…`) must not reach a Chinese screen.
 */
describe("shortcut preference save refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const shortcutPrefCodes = ["invalid_keybindings", "invalid_draft_shortcuts"];

  it("names every code in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = shortcutPrefCodes.map((code) => apiErrorText(serverError(code)));
      shortcutPrefCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      expect(new Set(texts).size).toBe(shortcutPrefCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * A Session's sandbox permission refused by `services/session-service.ts` — when a Session is
 * created, and when the permission pick is written through `PATCH /api/sessions/:id`. The
 * permission menu and the draft's first send show the refusal through `refusalText` /
 * `apiErrorText`; without a sentence of the app's own a Chinese screen prints the server's
 * English line with its stored values (`danger-full-access`, `localhost`) in it.
 */
describe("session sandbox refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const sandboxCodes = ["sandbox_forbidden", "sandbox_unsupported"];

  it("names both codes in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = sandboxCodes.map((code) => apiErrorText(serverError(code)));
      sandboxCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // "Only an admin can loosen it" and "no backend can do it" need different next steps.
      expect(new Set(texts).size).toBe(sandboxCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

/**
 * Deleting an Agent API key (`DELETE …/api/keys/:keyId` in `http/routes/agent-api.ts`): when the
 * key is already gone (deleted in another tab, or a stale list) the route answers 404
 * `key_not_found`. The API tab's delete confirmation shows the refusal through `apiErrorText`;
 * without a sentence of the app's own a Chinese screen prints the server's English line.
 */
describe("Agent API key refusal", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  it("names key_not_found in both locales, in the app's words", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = apiErrorText(serverError("key_not_found"));
      expect(text, "key_not_found is not localized").not.toBe("RAW ENGLISH SERVER MESSAGE");
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
    }
  });
});

/**
 * A Project's plugin deployment (`http/routes/plugins-installed.ts`): asking for a plugin that
 * did not ship with this build answers 400 `plugin_not_shipped`, and a Project config whose
 * plugin table cannot be read answers 400 `invalid_plugins_file`. The Plugins page's install
 * confirmation and the sandbox card's install prompt show both through `apiErrorText` /
 * `refusalText`; without a line a Chinese screen prints the server's English sentence.
 */
describe("plugin deployment refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const deploymentCodes = ["plugin_not_shipped", "invalid_plugins_file"];

  it("names both codes in both locales, each with its own explanation", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const texts = deploymentCodes.map((code) => apiErrorText(serverError(code)));
      deploymentCodes.forEach((code, index) => {
        expect(texts[index], `${code} is not localized`).not.toBe("RAW ENGLISH SERVER MESSAGE");
      });
      // "not shipped with this build" and "the plugin list cannot be read" need different steps.
      expect(new Set(texts).size).toBe(deploymentCodes.length);
      if (dict === ZH) {
        for (const text of texts) expect(text).toMatch(/[一-鿿]/);
      }
    }
  });
});

describe("notification refusal", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  it("names notification_not_found in both locales instead of printing the wire sentence", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = apiErrorText(serverError("notification_not_found"));
      expect(text, "notification_not_found is not localized").not.toBe(
        "RAW ENGLISH SERVER MESSAGE",
      );
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
      else expect(text).toMatch(/notice/i);
    }
  });
});

describe("usage error ignore refusal", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // POST /usage/errors/ignores answers 409 `ignore_rule_exists` when an ignore rule with the same
  // source, code and fragment already exists; the errors panel's ignore dialog shows it through
  // `apiErrorText`, so the wire sentence must not reach a Chinese dialog.
  it("names ignore_rule_exists in both locales instead of printing the wire sentence", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = apiErrorText(
        new ApiError(409, "ignore_rule_exists", "This Project already ignores [http] auth."),
      );
      expect(text, "ignore_rule_exists is not localized").not.toContain("already ignores");
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
      else expect(text).toMatch(/ignore rule/i);
    }
  });
});

describe("plugin file lookup refusal", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // POST /api/plugins/:plugin/translate answers 404 `unknown_file` when the file the reader
  // opened is no longer part of the plugin package (the library is re-read from disk per request);
  // the plugin detail's translation pane shows it through `apiErrorText`, so the wire sentence
  // must not reach a Chinese pane.
  it("names unknown_file in both locales instead of printing the wire sentence", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = apiErrorText(
        new ApiError(404, "unknown_file", "File is not part of the plugin: skills/demo/guide.md"),
      );
      expect(text, "unknown_file is not localized").not.toContain("is not part of the plugin");
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
      else expect(text).toMatch(/plugin/i);
    }
  });
});

describe("goal mode start refusal", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // POST /api/sessions/:id/tasks in goal mode answers 500 `goal_start_failed` when the goal
  // plugin's user_prompt hook gives no round-1 context; the composer's goal-mode send shows it
  // through sendRefusalLine → apiErrorText, so the wire sentence must not reach a Chinese screen.
  it("names goal_start_failed in both locales instead of printing the wire sentence", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = apiErrorText(
        new ApiError(
          500,
          "goal_start_failed",
          "The goal plugin's user_prompt hook gave no round-1 context.",
        ),
      );
      expect(text, "goal_start_failed is not localized").not.toContain("round-1 context");
      expect(text, "goal_start_failed is not localized").not.toContain("user_prompt");
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
      else expect(text).toMatch(/goal/i);
    }
  });
});

describe("admin-only rollback refusal", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // POST /api/version/history/rollback answers 403 `forbidden` ("Rollback is admin-only.") for a
  // non-admin; the Harness history overlay is reachable from the palette by any signed-in user,
  // and its rollback refusal is shown through refusalText → apiErrorText. A Chinese screen must
  // not print the wire sentence.
  it("names forbidden in both locales instead of printing the wire sentence", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const err = new ApiError(403, "forbidden", "Rollback is admin-only.");
      const text = apiErrorText(err);
      expect(text, "forbidden is not localized").not.toContain("admin-only");
      expect(text, "forbidden is not localized").toBe(dict.errors.byCode.forbidden);
      expect(refusalText(err)).toBe(dict.errors.byCode.forbidden);
      if (dict === ZH) expect(text).toMatch(/[一-鿿]/);
      else expect(text).toMatch(/admin/i);
    }
  });
});

describe("session lifecycle refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  const SAID =
    "The original Session's Model is not in the Project config: custom/claude-4-8. Use `penguin config model add` to configure it again before resuming.";
  const codes = ["session_create_failed", "session_unrecoverable"] as const;

  it("leads with the app's sentence and keeps the server's cause as a note in both locales", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      for (const code of codes) {
        const text = apiErrorText(new ApiError(409, code, `  ${SAID}  `));
        expect(text, code).not.toBe(SAID);
        expect(text.startsWith(dict.errors.byCode[code]), `${code} lead`).toBe(true);
        // The concrete cause (which Model or Workspace) only exists on the wire, so it stays
        // after the lead as a labeled note instead of being dropped or left alone in English.
        expect(text.endsWith(dict.errors.detailNote(SAID)), `${code} note`).toBe(true);
      }
    }
  });

  it("shows only the lead when the server's message is empty", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      for (const code of codes) {
        expect(apiErrorText(new ApiError(400, code, "   "))).toBe(dict.errors.byCode[code]);
      }
    }
  });
});

describe("fork position refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // `forkSessionTrace` in services/trace-service.ts throws one code for nine causes; the reply
  // footer's fork dialog shows it through `refusalText`, so the lead must be localized and the
  // cause kept by code, not lost.
  const SAID = "The selected reply no longer exists in this Session.";

  it("leads with the app's sentence and keeps the server's cause as a note in both locales", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      const text = apiErrorText(new ApiError(400, "invalid_fork_position", `  ${SAID}  `));
      expect(text).not.toBe(SAID);
      expect(text.startsWith(dict.errors.byCode.invalid_fork_position), "lead").toBe(true);
      expect(text.endsWith(dict.errors.detailNote(SAID)), "note").toBe(true);
    }
  });

  it("shows only the lead when the server's message is empty", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      expect(apiErrorText(new ApiError(400, "invalid_fork_position", "   "))).toBe(
        dict.errors.byCode.invalid_fork_position,
      );
    }
  });
});

describe("trace import refusals", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  // `parseTraceShard` / `parseTraceBundle` / `importTraceBundle` in services/trace-service.ts
  // throw one code for a dozen causes; the Settings row shows it through `refusalText`, so the
  // lead must be localized and the cause kept by code, not lost.
  const CAUSES = [
    "The file is not valid Trace JSONL.",
    "Shard 3 of 7 belongs to Session session-a, not session-b.",
  ];

  it("leads with the app's sentence and keeps the server's cause as a note in both locales", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      for (const said of CAUSES) {
        const text = apiErrorText(new ApiError(400, "invalid_trace", `  ${said}  `));
        expect(text, said).not.toBe(said);
        expect(text.startsWith(dict.errors.byCode.invalid_trace), "lead").toBe(true);
        expect(text.endsWith(dict.errors.detailNote(said)), "note").toBe(true);
      }
    }
  });

  it("shows only the lead when the server's message is empty", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      expect(apiErrorText(new ApiError(400, "invalid_trace", "   "))).toBe(
        dict.errors.byCode.invalid_trace,
      );
    }
  });
});

describe("refusalText (what a dialog puts in its refusal slot)", () => {
  afterEach(() => {
    setActiveStrings(ZH);
  });

  it("localizes a server refusal by code, exactly as apiErrorText does", () => {
    for (const dict of [ZH, EN]) {
      setActiveStrings(dict);
      // Mapped code: the server's English sentence never reaches the user.
      expect(refusalText(serverError("nothing_to_compact"))).toBe(
        apiErrorText(serverError("nothing_to_compact")),
      );
      expect(refusalText(serverError("nothing_to_compact"))).not.toBe("RAW ENGLISH SERVER MESSAGE");
      // Unmapped code still falls through to the server's own words.
      expect(refusalText(serverError("some_code_from_the_future"))).toBe(
        "RAW ENGLISH SERVER MESSAGE",
      );
    }
  });

  it("shows a sentence this codebase raised itself, instead of the generic failure", () => {
    // The fork dialog stops before the request when the reply's Trace position cannot be
    // resolved; that condition carries its own localized text, and it is the whole reason
    // refusalText exists — apiErrorText would flatten it into `unknownError` and tell the
    // user nothing about what to do next.
    setActiveStrings(ZH);
    expect(S.chat.forkSessionFailed).not.toBe(S.common.unknownError);
    expect(refusalText(new Error(S.chat.forkSessionFailed))).toBe(S.chat.forkSessionFailed);
  });

  it("falls back to the generic failure when there is nothing to say", () => {
    setActiveStrings(ZH);
    expect(refusalText(new Error("   "))).toBe(S.common.unknownError);
    expect(refusalText("not even an error")).toBe(S.common.unknownError);
    expect(refusalText(undefined)).toBe(S.common.unknownError);
  });
});
