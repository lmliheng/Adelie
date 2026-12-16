/**
 * Settings dialog: one popup holding the settings that used to sit as separate rows
 * in the sidebar user menu, on the PagedDialog shell (left rail of pages, ChatGPT-style
 * rows on the right). The rail is grouped — Personal for the viewer's own preferences,
 * App for the app's identity and policy, Server for the server-global settings an admin
 * writes — and both the rail and the pane
 * go through visibleSettingsSections, so a viewer neither sees a page they may not open
 * nor lands on one: the active page is re-resolved against that list on every render, and
 * anything not on it falls back to the first page they can actually open.
 */
import { useEffect, useState } from "react";
import { ICONS, PagedDialog } from "@adelie/ui";
import type { PagedDialogGroup } from "@adelie/ui";
import { S } from "../../lib/strings";
import {
  resolveSettingsSection,
  settingsGroups,
  visibleSettingsSections,
} from "../../lib/settings-sections";
import type { SettingsGroupKey, SettingsSectionKey } from "../../lib/settings-sections";
import { useAuth } from "../../state/auth";
import { Icon } from "../../components/ui/group-list";
import { ProfileSection } from "./profile-section";
import { GeneralSection } from "./general-section";
import { AppearanceSection } from "./appearance-section";
import { NetworkSection } from "./network-section";
import { ShortcutsSection } from "./shortcuts-section";
import { AccountSection } from "./account-section";
import { ProxySection } from "./proxy-section";
import { UploadsSection } from "./uploads-section";
import { AsrSection } from "./asr-section";
import { RealtimeSection } from "./realtime-section";
import { CompanySection } from "./company-section";
import { AgentApiSection } from "./agent-api-section";
import { StorageSection } from "./storage-section";
import { AdminUsersSection } from "../admin/admin-users-page";
import { CreditsSection } from "./credits-section";
import { AboutSection } from "./about-section";
import { PrivacySection } from "./privacy-section";

/** Rail glyphs, on the shared 24x24 stroke grid (see NAV_ICONS' conventions). */
const SECTION_ICONS: Record<SettingsSectionKey, string> = {
  /** Person in a circle: the account's own identity, distinct from the bust used for credentials. */
  profile:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.2 18.4a6 6 0 0 1 11.6 0",
  general: ICONS.gear,
  /** Sun: appearance. */
  appearance:
    "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4l1.4-1.4",
  /** An activity line: the Network panel's own record. */
  network: "M3 12h4l2.5-7 5 14L17 12h4",
  /** Keyboard: a rounded plate, two rows of keys and a space bar. */
  shortcuts:
    "M3 6h18a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM6 9.5h.01M9.5 9.5h.01M13 9.5h.01M16.5 9.5h.01M6 12.5h.01M9.5 12.5h.01M13 12.5h.01M16.5 12.5h.01M8.5 15.5h7",
  /** Single person: the signed-in account. */
  account: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  /** Circled C: credits and licences. */
  credits: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15 9.5a3.5 3.5 0 1 0 0 5",
  /** Circled i: which build answers this window. */
  about: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01",
  /** Globe: outbound traffic. */
  proxy:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.6 9h16.8M3.6 15h16.8M12 3a15 15 0 0 0 0 18M12 3a15 15 0 0 1 0 18",
  /** Up arrow over a base: uploads. */
  uploads: "M12 15V4m0 0L7 9m5-5l5 5M4 20h16",
  /** Microphone: speech input. */
  speech: ICONS.microphone,
  /** A telephone handset: the pet's spoken call — the same medium as `speech`, a different use. */
  realtime:
    "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z",
  /** The building the mode switch wears: company mode. */
  company: ICONS.building,
  /** Angle brackets: programs calling the Agents. */
  agentApi: ICONS.angleBrackets,
  /** A drive: the data root's storage report. */
  storage: ICONS.hardDrive,
  /** A shield with a check: the privacy policy. */
  privacy: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3zM9 12l2 2 4-4",
  /** Two people: user management. */
  users:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
};

export function SettingsDialog({
  open,
  onClose,
  section,
}: {
  open: boolean;
  onClose: () => void;
  /** The page an opening starts on; a page this viewer may not open falls back like any other. */
  section?: SettingsSectionKey;
}) {
  // uploadLimits feeds the Upload limits page's "?" (sectionInfo below); the rest pick pages.
  const { user, desktopMode, sessionVia, uploadLimits } = useAuth();
  const sections = visibleSettingsSections({
    isAdmin: user?.isAdmin === true,
    desktopMode,
    sessionVia,
  });
  const [active, setActive] = useState<SettingsSectionKey | null>(null);

  // Each opening starts on the requested page, or the viewer's first: `current` below
  // resolves the choice against the live list. Deliberately keyed on `open` (and the
  // request) alone — re-running on every sections identity change would yank the user off a
  // page they navigated to.
  useEffect(() => {
    if (open) setActive(section ?? null);
  }, [open, section]);

  const current = resolveSettingsSection(active, sections);
  if (current === null) return null;

  // Read inside the component: after a language switch remount, these pick up the current dictionary.
  const sectionLabel: Record<SettingsSectionKey, string> = {
    profile: S.settings.profile,
    general: S.settings.generalTitle,
    appearance: S.settings.appearanceTitle,
    network: S.settings.networkTitle,
    shortcuts: S.settings.shortcutsTitle,
    account: S.settings.accountTitle,
    credits: S.settings.creditsTitle,
    about: S.settings.aboutTitle,
    privacy: S.settings.privacyTitle,
    proxy: S.settings.proxyTitle,
    uploads: S.settings.uploadLimitsTitle,
    speech: S.settings.speechTitle,
    realtime: S.settings.realtimeTitle,
    company: S.settings.companyModeTitle,
    agentApi: S.settings.agentApiTitle,
    storage: S.settings.storageTitle,
    users: S.admin.users,
  };
  const groupLabel: Record<SettingsGroupKey, string> = {
    personal: S.settings.groupPersonal,
    app: S.settings.groupApp,
    server: S.settings.groupServer,
  };
  // Page-level explanations, disclosed by the "?" the shell draws beside the pane heading.
  // Pages whose rows explain themselves one by one carry none.
  const sectionInfo: Partial<Record<SettingsSectionKey, string>> = {
    network: S.settings.networkInfo,
    shortcuts: S.settings.shortcutsInfo,
    proxy: S.settings.proxyInfo,
    uploads: S.settings.uploadLimitsInfo(uploadLimits.attachmentMaxCount, uploadLimits.imageMaxMb),
    speech: S.settings.speechInfo,
    realtime: S.settings.realtimeInfo,
    company: S.settings.companyModeServerInfo,
    agentApi: S.settings.agentApiHint,
    storage: S.settings.storageInfo,
  };

  const groups: Array<PagedDialogGroup<SettingsSectionKey>> = settingsGroups(sections).map(
    (group) => ({
      key: group,
      label: groupLabel[group],
      items: sections
        .filter((s) => s.group === group)
        .map((s) => ({
          key: s.key,
          label: sectionLabel[s.key],
          icon: <Icon d={SECTION_ICONS[s.key]} size={16} />,
          ...(sectionInfo[s.key] !== undefined ? { info: sectionInfo[s.key] } : {}),
        })),
    }),
  );

  /**
   * The user backend's table carries seven columns and two row actions, and the shared width
   * leaves it scrolling sideways to reach its own buttons: that page asks for a wider panel
   * (a Session title under its time is what pushed it past the previous 5xl, measured at 861px
   * of table inside a 796px pane). Every other page keeps the default.
   */
  const panelWidthClass = current === "users" ? "sm:max-w-6xl" : undefined;

  return (
    <PagedDialog
      open={open}
      onClose={onClose}
      title={S.settings.title}
      groups={groups}
      active={current}
      onSelect={setActive}
      widthClass={panelWidthClass}
    >
      {current === "profile" && <ProfileSection />}
      {current === "general" && <GeneralSection />}
      {current === "appearance" && <AppearanceSection />}
      {current === "network" && <NetworkSection />}
      {current === "shortcuts" && <ShortcutsSection />}
      {current === "account" && <AccountSection />}
      {current === "credits" && <CreditsSection />}
      {current === "about" && <AboutSection />}
      {current === "privacy" && <PrivacySection />}
      {current === "proxy" && <ProxySection />}
      {current === "uploads" && <UploadsSection />}
      {current === "speech" && <AsrSection />}
      {current === "realtime" && <RealtimeSection />}
      {current === "company" && <CompanySection />}
      {current === "agentApi" && <AgentApiSection />}
      {current === "storage" && <StorageSection />}
      {current === "users" && <AdminUsersSection />}
    </PagedDialog>
  );
}
