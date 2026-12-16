/**
 * Which Settings pages each viewer gets (lib/settings-sections.ts), pinned by value: a rail
 * showing a forbidden entry leaks that the setting exists, and a page rendered without the same
 * filter hands a non-admin the form. The admin APIs answer a non-admin with 403 either way; this
 * filter is convenience, not the boundary.
 *
 * - A web admin gets every page in rail order; a non-admin only their own pages and the network
 *   record, nothing else server-global; the desktop shell's window drops the account page and
 *   user management; a password session against a desktop-mode server keeps the account page.
 * - The rail lists the groups once each, in page order: personal, server, app.
 * - Plugin/sandbox options and admin notices have no page here (they open from the Plugins page
 *   gear and the account menu's notices dialog).
 * - A requested page passes through when the viewer may open it; a forbidden or unknown page,
 *   or none, falls back to the first visible page; nothing visible resolves to nothing.
 */
import { describe, expect, it } from "vitest";
import {
  resolveSettingsSection,
  settingsGroups,
  visibleSettingsSections,
} from "../src/lib/settings-sections";

/** Admin signed into a plain `penguin server` through the login form. */
const admin = visibleSettingsSections({
  isAdmin: true,
  desktopMode: false,
  sessionVia: "password",
});
/** Ordinary account on the same server. */
const plain = visibleSettingsSections({
  isAdmin: false,
  desktopMode: false,
  sessionVia: "password",
});
/** The desktop shell's own window: single-user, token session, no password to change. */
const shell = visibleSettingsSections({
  isAdmin: true,
  desktopMode: true,
  sessionVia: "desktop",
});
/** A browser signed into that same desktop-mode server over loopback, with a real password. */
const desktopBrowser = visibleSettingsSections({
  isAdmin: true,
  desktopMode: true,
  sessionVia: "password",
});

describe("visibleSettingsSections", () => {
  it("gives a web admin every page, in rail order", () => {
    expect(admin.map((s) => s.key)).toEqual([
      "profile",
      "general",
      "appearance",
      "shortcuts",
      "account",
      "network",
      "proxy",
      "uploads",
      "speech",
      "realtime",
      "company",
      "agentApi",
      "storage",
      "users",
      "credits",
      "about",
      "privacy",
    ]);
  });

  it("gives a non-admin their own pages and nothing server-global", () => {
    // Not "fewer pages" — the exact list. Proxy, upload limits, the company-mode master
    // switch, the storage ledger and user management are admin surfaces, and the whole point of
    // dropping them is that a non-admin is never
    // told they exist. Updating is not among them either way: it lives in the sidebar user
    // menu, outside this dialog, for every account.
    expect(plain.map((s) => s.key)).toEqual([
      "profile",
      "general",
      "appearance",
      "shortcuts",
      "account",
      "network",
      "credits",
      "about",
      "privacy",
    ]);
  });

  it("strips the desktop shell's window down to what a token session can use", () => {
    // No account page (no password to change — see offersChangePassword), no user
    // management (single-user server). The profile page stays: an avatar and a nickname need
    // no password, and this window is the only session a desktop install has. The storage
    // ledger stays as well: it is the same data root and the same admin, and opening a report
    // writes nothing the single-user rule is there to protect.
    expect(shell.map((s) => s.key)).toEqual([
      "profile",
      "general",
      "appearance",
      "shortcuts",
      "network",
      "proxy",
      "uploads",
      "speech",
      "realtime",
      "company",
      "agentApi",
      "storage",
      "credits",
      "about",
      "privacy",
    ]);
  });

  it("keeps the account page for a password session against a desktop-mode server", () => {
    // Mirrors the old menu row's two-field rule: that session typed a real password and
    // can still change it, while user management stays desktop-hidden.
    expect(desktopBrowser.map((s) => s.key)).toEqual([
      "profile",
      "general",
      "appearance",
      "shortcuts",
      "account",
      "network",
      "proxy",
      "uploads",
      "speech",
      "realtime",
      "company",
      "agentApi",
      "storage",
      "credits",
      "about",
      "privacy",
    ]);
  });
});

/**
 * The storage ledger is a read-only report, so nothing but its admin-only visibility separates it
 * from the pages around it: it sits in the Server group, and a non-admin is answered exactly as
 * they are for any other page they may not open (settings-sections.ts).
 */
describe("the storage report's place in the rail", () => {
  it("is a Server page, and every admin gets it", () => {
    for (const sections of [admin, shell, desktopBrowser]) {
      expect(sections.find((s) => s.key === "storage")).toEqual({
        key: "storage",
        group: "server",
      });
    }
  });

  it("is never offered to a non-admin, and asking for it falls back like any forbidden page", () => {
    expect(plain.map((s) => s.key)).not.toContain("storage");
    expect(resolveSettingsSection("storage", plain)).toBe("profile");
  });
});

/**
 * Credits, About and Privacy are the app's own identity and policy: their own App group, open to
 * every session (the desktop shell included).
 */
describe("the App group", () => {
  it("puts credits, about and privacy in the app group for every viewer", () => {
    for (const sections of [admin, plain, shell, desktopBrowser]) {
      expect(sections.find((s) => s.key === "credits")?.group).toBe("app");
      expect(sections.find((s) => s.key === "about")?.group).toBe("app");
      expect(sections.find((s) => s.key === "privacy")?.group).toBe("app");
    }
  });
});

/**
 * The network record's rules are kept in this browser, but sit under Server as requested; every
 * signed-in session still sees the page.
 */
describe("the network record's place in the rail", () => {
  it("is a Server page every viewer gets", () => {
    for (const sections of [admin, plain, shell, desktopBrowser]) {
      expect(sections.find((s) => s.key === "network")).toEqual({
        key: "network",
        group: "server",
      });
    }
  });
});

/**
 * Plugin options and admin notices no longer occupy Settings pages: plugins open from the
 * Plugins page's gear and notices from the account menu; neither key exists any more.
 */
describe("pages moved out of the rail", () => {
  it("falls back like an unknown page when asked for plugins or notifications", () => {
    expect(resolveSettingsSection("plugins", admin)).toBe("profile");
    expect(resolveSettingsSection("notifications", admin)).toBe("profile");
  });
});

describe("settingsGroups", () => {
  it("lists the groups once each, in page order", () => {
    expect(settingsGroups(admin)).toEqual(["personal", "server", "app"]);
    expect(settingsGroups(plain)).toEqual(["personal", "server", "app"]);
  });

  it("collapses to a single group when only one remains, the rail's cue to draw no heading", () => {
    expect(settingsGroups([{ key: "profile", group: "personal" }])).toEqual(["personal"]);
  });
});

describe("resolveSettingsSection", () => {
  it("passes through a page the viewer may open", () => {
    expect(resolveSettingsSection("proxy", admin)).toBe("proxy");
    expect(resolveSettingsSection("appearance", plain)).toBe("appearance");
    expect(resolveSettingsSection("profile", plain)).toBe("profile");
  });

  it("sends a non-admin asking for an admin page to their own first page", () => {
    // Answering identically to an unknown request is the point: a requested key cannot be
    // used to find out that "users" is a real page.
    expect(resolveSettingsSection("users", plain)).toBe("profile");
    expect(resolveSettingsSection("proxy", plain)).toBe("profile");
    expect(resolveSettingsSection("no-such-section", plain)).toBe("profile");
  });

  it("falls back to the first visible page for a missing request", () => {
    expect(resolveSettingsSection(null, admin)).toBe("profile");
    expect(resolveSettingsSection(undefined, admin)).toBe("profile");
  });

  it("returns null when nothing is visible, rather than inventing a page", () => {
    expect(resolveSettingsSection("general", [])).toBe(null);
  });
});
