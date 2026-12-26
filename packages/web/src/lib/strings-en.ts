/**
 * English dictionary (constrained by the `Strings` type to the same shape as zh):
 * locale switching goes through state/locale.tsx.
 * Keep domain terms capitalized — Workspace, Token, Task, Session, Project, Trace.
 * "agent" is a common noun: lowercase mid-sentence, capitalized only at the start
 * of a label/sentence or in a proper name (Agent State, AgentHub).
 */
import type { PeakWindows } from "../features/models/model-grouping";
import type { Strings } from "./strings";

export const en: Strings = {
  appName: "Adelie",

  nav: {
    chat: "Chat",
    newChat: "New chat",
    agents: "Agents",
    apps: "Apps",
    models: "Models",
    machines: "Machines",
    devices: "Devices",
    plugins: "Plugins",
    usage: "Cost Center",
    traces: "Trajectories",
    benchmark: "Evaluation Center",
    // Collapsed-rail tooltips (product-specified wording; new chat reuses chat.newSessionMenu, the other pages reuse the page names above).
    lastConversation: "Last conversation",
    // The rail avatar's tooltip says what the control does; who is signed in stays in its accessible name.
    userSettings: "User settings",
    collapseSidebar: "Collapse sidebar",
    expandSidebar: "Expand sidebar",
    collapseGroup: "Collapse",
    expandGroup: "Expand",
    pinGroup: "Pin group",
    unpinGroup: "Unpin group",
    /** A nav entry's pin toggle: a pinned entry stays visible when the collapsible area folds. */
    pinEntry: "Pin",
    unpinEntry: "Unpin",
    /** Company mode's page entries (S.nav.org.<key>, the COMPANY_NAV_KEYS manifest), and the mode switch's option names. */
    org: {
      overview: "Overview",
      chart: "Org Chart",
      calendar: "Calendar",
      tickets: "Tickets",
      finance: "Finance",
      handbook: "Handbook",
    },
  },

  /** Machines page: the server's own ssh hosts, and installing this build on one. */
  machines: {
    pageTitle: "Machines",
    imageVersion: (version: string) => `This server: ${version}`,
    noImage:
      "This server has no install image to push. A packaged or tarball install carries one; a source checkout gets one from its first hot push. A machine that already carries the program can still be connected; it cannot be installed or updated.",
    /**
     * The short form of `noImage`, for a refused batch: those reasons already say the image is
     * missing and which host lacks it, so only the part they leave open is added beside them —
     * what would ever make an image appear.
     */
    imageSource:
      "The image comes from a packaged or tarball install; a source checkout has one after its first hot push.",
    empty: "No host in ~/.ssh/config left to add.",
    search: "Search hosts…",
    pickerTitle: "Hosts reached with this server's key",
    pickerHint:
      "These hosts are already in the ssh config and are reached with a key; if the key has not been installed on the far side yet, connecting is where it stops.",
    noMatch: "No host matches.",
    localTitle: "this server",
    noneInUse: "No machine in use yet.",
    sshHint:
      "A machine can be added when this server's account can ssh into it by key (`ssh <alias>` works in a terminal here). Whoever set up ssh can put it in ~/.ssh/config — or write one in the Add machine… panel with the + at its foot.",
    now: "now",
    allHosts: (count: number) => `${count} more in ~/.ssh/config`,
    expand: "Expand",
    fewer: "Collapse",
    host: {
      addTitle: "New ssh host",
      newVerb: "New",
      configureVerb: "Configure",
      add: "Write to ssh config",
      alias: "Alias (Host)",
      aliasHint: "One word; `ssh <alias>` and this page will call the machine by it.",
      hostName: "Address (HostName)",
      hostNameHint: "An IP or a domain name.",
      user: "User",
      userHint: "Empty means this server account's own user name.",
      port: "Port",
      portHint: "Empty means 22.",
      identityFile: "Key file (IdentityFile)",
      identityFileHint: "Empty means ssh's default key.",
      oneWord: "Must be one word: no space, no #.",
      portRange: "A whole number from 1 to 65535.",
      // The server's ssh_host_invalid reasons, split by field (`ssh-host-refusal.ts`): mirrors
      // the rules in `packages/server/src/machines/ssh-config.ts`, which the client's own check
      // is looser than — so a value the form lets through still hears a field-level sentence in
      // the reader's language rather than the server's English account of the rule.
      invalidAlias:
        "An alias may use letters, digits and . _ + - only — not . or .., no leading dash, and no colon, space, quote or #.",
      invalidHostName:
        "An address must be an IP or domain name: letters, digits and . _ : - only — no leading dash, no percent sign.",
      invalidUser:
        "A user name may use letters, digits and . _ @ \\ - only — no leading dash, not ending in a backslash.",
      invalidIdentityFile:
        "A key file path may not contain spaces, quotes or # and may not start with =.",
      exists: "The ssh config already has this alias.",
      added: (alias: string) => `Wrote ${alias}. Enable it from Add machines….`,
      configure: "Configure ssh host",
      editTitle: "Configure ssh host",
      saved: (alias: string) => `Updated ${alias} in the ssh config.`,
      foreign:
        "This block was not written by Adelie and may carry options this form does not know; edit it in ~/.ssh/config.",
    },
    /** The password sign-in that makes a fresh server reachable with a key. */
    bootstrap: {
      verb: "Connect with a password…",
      title: "Connect to a machine with a password",
      sectionTitle: "A machine without the key yet",
      sectionHint:
        "Sign in once with its password: Adelie installs a key made for that machine and writes its ssh block. From then on it connects by key like the hosts above; the password is never stored.",
      intro:
        "Paste the ssh command you would type, and give the password once. Adelie checks the machine's fingerprint and installs a key made for it; the password is used this once and never stored.",
      command: "ssh command or address",
      commandHint: "ssh user@host -p port; user@host is enough too.",
      password: "Password",
      passwordHint: "Used for this sign-in only.",
      verify: "Sign in and show the fingerprint",
      verifying: "Signing in…",
      trust: "Trust and install",
      installing: "Installing the key…",
      back: "Back",
      fingerprintTitle: "Check this machine's fingerprint",
      fingerprintIntro: (fingerprint: string, where: string) =>
        `${where} presents the host key fingerprint ${fingerprint}. Continue only if it is what you see on that server.`,
      fingerprintHint:
        "Run ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub on the server to compare.",
      where: (user: string, host: string, port: number) =>
        `${user === "" ? "" : `${user}@`}${host}${port === 22 ? "" : `:${port}`}`,
      done: (alias: string) => `Trusted ${alias}; installing Adelie…`,
      // The password bootstrap's refusals carry ssh's stderr or the filesystem's own words
      // (`password-bootstrap-refusal.ts`): the lead speaks for the app, and the server's line
      // rides under it as a note so the concrete cause is kept without gluing two languages.
      detailNote: (message: string) => `The server said: ${message}`,
    },
    add: "Add machines…",
    addSelected: (count: number) => `Enable these ${count}`,
    use: "Enable",
    stopUsing: "Disable",
    updateAll: (count: number) => `Update all (${count})`,
    selectedCount: (count: number) => `${count} selected`,
    pickAll: "all",
    pickNone: "none",
    state: {
      serving: "Serving",
      queued: "Queued",
      working: "Working",
      ready: "Connected",
      failed: "Failed",
      installedOnly: "Installed",
      behind: "Behind",
      notConnected: "Offline",
      unreachable: "Unreachable",
      stopped: "Stopped",
      linkedStopped: "Connected, not serving",
      unknown: "Unchecked",
    },
    phase: {
      check: "Checking the machine…",
      install: "Installing the program…",
      handover: "Handing over the build…",
      restart: "Restarting its server…",
      connect: "Connecting…",
      sync: "Handing over the Model config…",
    },
    stepOf: (step: number, total: number) => `step ${step} of ${total}`,
    queued: "Waiting its turn behind the machines before it.",
    working: "Working…",
    failedAt: (step: string) => `Failed at "${step}".`,
    replaceProgram: "Force install",
    replaceProgramWhy:
      "Whatever is on that machine now, put this build's program there and restart its server — anyone using it will be interrupted.",
    refusedSelf: (alias: string) => `${alias} is the machine this server runs on; nothing to add.`,
    refusedUnknown: (alias: string) => `${alias} is not in this server's ssh config.`,
    refusedNoImage: (alias: string) =>
      `${alias} does not carry the program yet and would need an install, but this server has no install image to push.`,
    details: "Details",
    detailInstalled: "Installed",
    detailSince: "Since",
    detailVersion: "Version",
    detailStarted: "Started",
    detailServer: "Server",
    detailChecked: "Checked",
    detailMachineId: "Machine id",
    detailHost: "Host",
    detailAlias: "SSH alias",
    detailAdded: "Added",
    detailFirstConnect: "First connected",
    detailLastConnect: "Last connected",
    detailRoot: "Server root",
    /** Renaming: a label in this app, never an ssh argument. */
    rename: "Rename",
    renameTitle: "Name this machine",
    renameIntro: (alias: string) =>
      `Shown only in Adelie; ssh still uses ${alias}. Leave it empty to show the alias again.`,
    renamePlaceholder: "e.g. the build box at home",
    renameSave: "Save name",
    renameLabel: "Name",
    renameDone: "Name saved.",
    renameCleared: "Showing the alias again.",
    /** Dismissing a failed job's card: the record goes, the machine and its program stay. */
    dismiss: "Dismiss",
    dismissTitle:
      "Remove this failure from the list; the ssh entry and the program over there stay.",
    serverUpOn: (port: number) => `up on port ${port}`,
    output: "Output",
    agentsUnreachable: "That machine is not connected — use it from the Machines page",
    adminOnly: "Only an admin can manage machines.",
  },

  /** Keyboard shortcuts: the registry's command and group labels (lib/shortcuts/registry.ts). */
  shortcuts: {
    commands: {
      "palette.toggle": "Command palette",
      "sessions.search": "Search sessions",
      "chat.new": "New chat",
      "sidebar.toggle": "Show or hide the sidebar",
      "dock.toggleRight": "Show or hide the right sidebar",
      "dock.toggleBottom": "Show or hide the bottom panel",
      "terminal.toggle": "Show or hide the terminal",
      "terminal.new": "New terminal",
      "terminal.close": "Close the focused terminal",
      "editor.save": "Save",
    },
    groups: {
      general: "General",
      panels: "Panels",
      terminal: "Terminal",
      editor: "Editor",
    },
    /** Where a focus-scoped command wins, for the shadowed-conflict hint. */
    scopes: {
      terminal: "the terminal",
      editor: "the editor",
    },
    unbound: "Not set",
    /** The recorder button's tooltip. */
    rebind: "Change shortcut",
    record: "Press the new shortcut…",
    recordHint: "Esc cancels · Backspace clears",
    needsModifier:
      "Hold Ctrl or Alt (⌘ or ⌃ on macOS); Shift only together with them. Or use an F key",
    resetRow: "Restore default",
    resetAll: "Reset all",
    resetAllBody: (n: number): string => `Restore ${n} shortcuts to their defaults?`,
    conflictSame: (other: string): string =>
      `Shares its shortcut with "${other}"; only the first in the list fires`,
    conflictShadowed: (other: string, surface: string): string =>
      `In ${surface}, "${other}" takes this shortcut first`,
    browserReserved:
      "The browser keeps this combination for itself; it only works in the desktop app",
    browserCommon:
      "The browser also uses this combination; in a browser tab it takes over that browser function",
    desktopMenuReserved: "Overrides the desktop app's menu shortcut of the same keys",
    saveRefused: (reason: string): string =>
      `Shortcuts could not be saved to the account; the change applies in this browser only and reverts to the account's shortcuts on the next load: ${reason}`,
    /**
     * A read the account refused: the rows below are the browser mirror, not the account's copy, and a
     * write would replace the account's whole document with it — so the sentence names both costs.
     */
    loadRefused: (reason: string): string =>
      `The account's shortcuts could not be read; these come from this browser instead (a previous account's, or just the defaults), and an edit is written back as the whole document, replacing the account's own bindings. Reloading this page reads them again: ${reason}`,
  },

  /** Server-side terminal (the in-app dock and the standalone /terminal page). */
  terminal: {
    title: "Terminal",
    newShell: "New terminal",
    /** Tab strip ×: kills the shell itself (server-side), unlike closing the dock. */
    killShell: "Kill this terminal",
    /** Boundary drag handle between the dock and the main content (double-click resets). */
    /** Hover menu when the user has no live terminal yet. */
    /** A create the server refused: under the picker's row, above the dock's tabs, or toasted. */
    createRefused: (reason: string): string => `Could not open a terminal: ${reason}`,
    /** A create that 404s: the server predates the terminal API (or the shell attached to an older one). */
    noTerminalApi:
      "this server has no terminal API: the running runtime predates it. A hot push replaces the platform and Web App, but the terminal endpoints are runtime-owned — the runtime itself has to be updated (restarting will not help)",
    /** Codex-style handoff: opens /terminal?id=… in a new window, the dock lets go. */
    detach: "Open in new window",
    status: {
      connecting: "connecting",
      ready: "ready",
      /** The pty is fine; this page's socket dropped and is being reattached. */
      reconnecting: "reconnecting",
      exited: "exited",
      error: "error",
    },
    /** Suffix shown after `status.exited`; `code` is the shell's numeric exit code. */
    exitedWithCode: (code: string): string => `exit code ${code}`,
    touchKeys: {
      label: "Terminal keys",
      esc: "Escape",
      tab: "Tab",
      ctrl: "Ctrl (tap, then the next character)",
      alt: "Alt (tap, then the next character)",
      up: "Arrow up",
      down: "Arrow down",
      left: "Arrow left",
      right: "Arrow right",
      interrupt: "Interrupt (Ctrl+C)",
      /** Arms the touch selection mode; a finger then drags a selection out. */
      select: "Select text (then drag on the terminal)",
      /** Shown only while the terminal has a selection. */
      copy: "Copy selection",
      paste: "Paste",
      hideKeyboard: "Dismiss the keyboard",
      showKeyboard: "Show the keyboard",
    },
  },

  dock: {
    addTab: "Add panel",
    closeTab: "Close panel",
    hideDock: "Hide sidebar",
    moveToRight: "Move to the right",
    moveToBottom: "Move to the bottom",
    resize: "Resize panel",
    rightDock: "Right sidebar",
    bottomDock: "Bottom panel",
    draftEmpty: "Available once the conversation starts",
    killConfirmTitle: "Close this terminal?",
    killConfirmBody: (name: string): string =>
      `This ends the shell "${name}" — it cannot be restored.`,
    launcher: "Shortcuts",
    launcherCaption: "Shortcuts",
    launcherOpen: "Open",
    launcherClose: "Close",
    launcherPending: "a subagent awaits approval",
    launcherPanels: "Shortcuts",
    launcherHide: "Hide launcher",
    launcherHiddenToast: "Launcher hidden — turn it back on in Settings › Appearance",
    fullscreen: "Full screen",
    exitFullscreen: "Exit full screen",
    panelUnavailable: "This panel isn't available",
  },

  builtinBrowser: {
    panelTitle: "Browser",
    tabs: "Tabs",
    newTab: "New tab",
    closeTab: "Close tab",
    untitled: "New tab",
    back: "Back",
    forward: "Forward",
    reload: "Reload",
    stop: "Stop loading",
    address: "Address",
    addressPlaceholder: "Search or enter address",
    suggestions: "History",
    more: "More",
    importAction: "Import from browser…",
    clearDataAction: "Clear browsing data…",
    setHomepageAction: "Set homepage…",
    openExternal: "Open in system browser",
    devTools: "Developer tools",
    home: "Home",
    agentBusy: (action: string): string => `An agent is using the browser: ${action}`,
    agentBusyTab: "An agent is using this tab",
    actions: {
      navigate: "opening a page",
      scan: "reading the page",
      exec: "running a script",
      click: "clicking",
      type: "typing",
      screenshot: "taking a screenshot",
      cdp: "sending a DevTools command",
    },
    unavailableTitle: "Built-in browser unavailable",
    unavailableDesktop: "The built-in browser runs in the Adelie desktop app.",
    unavailableShell: "This desktop app is too old for the built-in browser. Update it to use it.",
    unavailableWindow: "No app window is available to show the browser.",
    openFailed: (reason: string): string => `Could not open a tab: ${reason}`,
    importTitle: "Import from browser",
    importIntro:
      "Copies sign-ins and history from a browser on this computer into the built-in browser. The browser you import from is left unchanged.",
    importLoading: "Looking for browsers…",
    importNone: "No browser to import from was found on this computer.",
    importSourcesFailed: (reason: string): string => `Could not list the browsers: ${reason}`,
    importSource: "Import from",
    importWhat: "What to import",
    importCookies: "Cookies and sign-ins",
    importHistory: "History",
    importDomains: "Only these sites",
    importDomainsHint:
      "Comma separated, for example amazon.com, github.com. Leave empty to import every site.",
    importDomainsPlaceholder: "amazon.com, github.com",
    importKeychainNote: "Your Mac may ask for Keychain access.",
    importRun: "Import",
    importRunning: "Importing…",
    importDone: "Done",
    importCookiesResult: (c: {
      found: number;
      imported: number;
      skipped: number;
      failed: number;
    }): string =>
      `Cookies: ${c.imported} of ${c.found} imported` +
      (c.skipped > 0 ? `, ${c.skipped} skipped` : "") +
      (c.failed > 0 ? `, ${c.failed} failed` : ""),
    importHistoryResult: (h: { found: number; imported: number }): string =>
      `History: ${h.imported} of ${h.found} entries imported`,
    importFailed: (reason: string): string => `Import failed: ${reason}`,
    clearTitle: "Clear browsing data",
    clearBody: "Choose what to remove from the built-in browser. This cannot be undone.",
    clearCookies: "Cookies and sign-ins",
    clearCache: "Cached images and files",
    clearStorage: "Site storage",
    clearHistory: "History",
    clearConfirm: "Clear",
    clearDone: "Browsing data cleared",
    clearFailed: (reason: string): string => `Could not clear the data: ${reason}`,
    homepageTitle: "Set homepage",
    homepageIntro: "New tabs and the Home button open this page.",
    homepageAddress: "Address",
    homepagePlaceholder: "example.com",
    homepageHintEmpty: "Leave empty for none; new tabs then open blank.",
    homepageHintOpens: (url: string): string => `Opens ${url}`,
    homepageUseCurrent: "Use current page",
    homepageClear: "Clear",
    homepageFailed: (reason: string): string => `Could not save the homepage: ${reason}`,
    crashedTitle: "This page crashed",
    crashedOutOfMemory: "It ran out of memory. Close tabs you no longer need, then reload it.",
    crashedBody: "Reload it to try again.",
    crashedTab: "The page crashed",
    load: {
      memory: (size: string, tabs: number): string =>
        `The browser is using ${size} across ${tabs} ${tabs === 1 ? "tab" : "tabs"}.`,
      lowSystemMemory: (percent: number): string =>
        `This computer is low on memory (${percent}% free).`,
      manyTabs: (tabs: number): string => `${tabs} tabs are open.`,
      advice: "Close tabs you no longer need.",
      join: (sentences: string[]): string => sentences.join(" "),
      heavyTab: (size: string): string => `Uses ${size} of memory`,
    },
  },

  tracePanel: {
    empty: "No traces yet",
    emptyHint: "This session has not produced a Trace file yet",
    loadFailed: "Failed to load traces",
    /**
     * The Transport view (features/traces/sse-frame-list.tsx): the SSE frames this browser
     * actually received. `transportHint` says what turning it on does; the frame's own names
     * (`open` / `ping` / `server_event` / `silence` …) are the protocol's words and stay as they
     * are.
     */
    transport: "Transport",
    transportOn: "Recording",
    transportOff: "Off",
    transportHint:
      "Off: turning it back on records the live frames this browser receives (this page's memory only, the last 300) — so a stalled stream can be read as data that never arrived rather than a server that never wrote.",
    transportCount: (n: number) => `Last ${n} frames, newest first`,
    transportEmpty: "No frames received yet",
    transportClear: "Clear",
    transportChannel: "user",
    transportSilence: (gap: string) => `silent ${gap}`,
  },

  /** The conversation's "Network" dock panel (features/network/network-panel.tsx). */
  network: {
    panelTitle: "Network",
    statusRecording: "Recording",
    statusPaused: "Paused",
    pause: "Pause",
    resume: "Resume",
    clear: "Clear",
    export: "Export",
    menu: "More",
    menuInlineRow: "Show the request line under assistant replies",
    scopeTurn: "This reply",
    scopeRecent: "Last 5 turns",
    scopeAll: "All",
    filterAll: "All",
    filterHttp: "HTTP",
    filterModel: "Model",
    filterStream: "Stream",
    filterUpload: "Upload",
    searchPlaceholder: "Path, status, model",
    search: "Search",
    summary: (requests: number, models: number, duration: string, failures: number): string =>
      `${requests} requests · ${models} model calls · ${duration}${failures > 0 ? ` · ${failures} failed` : ""}`,
    turnHeading: (turn: number): string => `Turn ${turn}`,
    turnBefore: "Before any turn",
    turnSummary: (requests: number, duration: string, failures: number): string =>
      `${requests} requests · ${duration}${failures > 0 ? ` · ${failures} failed` : ""}`,
    emptyTitle: "No requests yet",
    emptyHint: "Recording starts with your next message",
    emptyPrivacy:
      "The record lives in this page's memory only: it clears on reload and is never uploaded.",
    privacyNote: "Memory only · clears on reload",
    frames: (n: number): string => `${n} frames`,
    slow: "slow",
    retry: (n: number): string => `×${n}`,
    inflight: "receiving",
    modelCall: "Model call",
    back: "Back",
    copyCurl: "Copy cURL",
    copyJson: "Copy JSON",
    tabOverview: "Overview",
    tabRequest: "Request",
    tabResponse: "Response",
    tabEvents: "Event stream",
    tabRelated: "Related",
    waterfall: "Timing",
    waterfallTotal: "Total",
    waterfallHint:
      "Per-phase timings (queued / first byte / streaming) need the server's write capture, which lands in a later version.",
    fieldRequestId: "Request",
    fieldTurn: "Turn",
    fieldMethod: "Method",
    fieldModel: "Model",
    fieldProtocol: "Protocol",
    fieldUrl: "URL",
    fieldStatus: "Status",
    fieldDuration: "Duration",
    fieldSize: "Size",
    fieldFrames: "Frames",
    fieldAttempts: "Retries",
    headers: "Request headers",
    responseHeaders: "Response headers",
    requestBody: "Request body",
    responseBody: "Response body",
    /** Per-body actions: the text is copied / saved exactly as shown (masked until revealed). */
    copyBody: "Copy",
    downloadBody: "Download",
    noBody: "(empty)",
    truncated: "truncated",
    /** A model row's bodies are fetched when the row opens: these are the three answers. */
    modelBodyLoading: "Fetching this call's content from the server…",
    modelBodyMissing: "The server has no record of this call (it keeps the last 100 model calls).",
    modelBodyFailed: (reason: string) => `Could not fetch this call's content: ${reason}`,
    reveal: "Show raw",
    hide: "Hide raw",
    revealConfirmTitle: "Show raw values?",
    revealConfirmBody:
      "Unmasked keys or credentials will be shown. This applies to the current request only and resets when you switch.",
    revealConfirmAction: "Show",
    serverWrote: "Server wrote",
    browserGot: "Browser received",
    notCaptured: "not captured",
    eventsHint:
      "The received side comes from this page's record; the written side comes from the server's own frame record (only for connections the page named — anything else still reads “not captured”).",
    streamWriteLoading: "Reading the server's frame record…",
    streamWriteMissing:
      "The server has no frame record for this connection (it keeps the newest 50, and a restart empties it).",
    streamWriteFailed: (reason: string) => `Could not read the frame record: ${reason}`,
    streamWriteGapServerMore: (written: number, received: number) =>
      `The server wrote ${written} frames; the browser received ${received}.`,
    streamWriteGapPageMore: (written: number, received: number) =>
      `The server's record holds only ${written} frames while the browser received ${received} (earlier frames may be gone from it).`,
    streamWritePartial: (dropped: number) =>
      `The earlier ${dropped} frames are no longer on the server.`,
    streamWriteOpen: "connection still writing",
    streamWriteRows: "Written frames (newest first)",
    relatedEmpty: "No other requests in this turn.",
    exportJson: "Export JSON",
    exported: "Exported",
  },

  settings: {
    language: "Language",
    languageInfo: "Interface language; can follow the browser.",
    /** Sidebar user-menu row opening the Settings dialog, and that dialog's title. */
    title: "Settings",
    /** The account menu's footer line: the credit MiSans's licence requires of software that ships the font. */
    creditsTitle: "Credits",
    creditsThemes: "Used by",
    creditsNoTheme: "Not a theme's default",
    creditsLicense: "License",
    creditsSource: "Source",
    creditsPackaged: "Packaged as",
    creditsLicenseText: "Full license text",
    creditsThemeLibrary: "Themes",
    creditsThemeLibraryInfo:
      "The app ships three themes of its own (Primer, Frost, Console). The four in the theme library on the Appearance page — Cyberpunk, Doodle, Clay Glow and Skeuo — are maintained by lmliheng and fetched on request. All seven are Apache-2.0, the licence Adelie itself carries, and a theme file holds colour and size values only, never code.",
    aboutTitle: "About",
    aboutVersion: "Version",
    aboutBuild: "Build",
    aboutBuildHint:
      "A source build reads v0.9.3-33-g0b601aaab: the 33rd commit after v0.9.3, at 0b601aaab; a release reads just v0.9.3. A beta is numbered on the download page (Beta 3), and this line is what ties the app to that number. When two installs show the same version number and you need to know whether they are the same package, this line answers it.",
    aboutChannel: "Channel",
    aboutChannelRelease: "Release",
    aboutChannelSource: "Source build",
    /** A build between releases, which the download page numbers as 内测版 N. */
    aboutChannelBeta: "Beta build",
    aboutBuiltAt: "Built",
    aboutCommit: "Commit",
    aboutDirty: "uncommitted changes",
    aboutRuntime: "Runtime",
    aboutHarness: "Pushed build",
    aboutHarnessHint:
      "The hot-updated version committed to this data root, which survives a restart. The row is absent when nothing was ever pushed.",
    aboutLoading: "Reading the build's identity…",
    aboutFailed: "Could not read the build's identity: this server did not answer /api/version.",
    agentApiTitle: "Agent API",
    agentApiToggle: "Allow the Agent API",
    agentApiHint:
      "Off refuses every agent's API requests; per-agent switches, approval modes and keys are kept.",
    agentApiOffTitle: "Turn the Agent API off?",
    agentApiOffConfirm:
      "Every agent's API on this server refuses requests at once, and the programs calling them fail until it is on again. Per-agent switches, approval modes and keys are kept.",
    agentApiOff: "Turn off",
    /** Rail headings: the viewer's own preferences, the app's identity, and the server's. */
    groupPersonal: "Personal",
    groupApp: "App",
    groupServer: "Server",
    /** The privacy policy page (App group), open to every session. */
    privacyTitle: "Privacy policy",
    privacyIntro:
      "Adelie is a local-first, self-hosted open-source app: your conversations, files, accounts and settings live on the server you connect to (or in the desktop app's local data directory), and are not collected or uploaded by Adelie itself.",
    privacySections: [
      {
        title: "Data stored on the server",
        body: "Conversations and messages, Workspaces and attachments, Project and Agent configuration, vaults and model keys, accounts and login sessions, plugins and logs are kept in this server's own data root and database. A self-hosted deployment is administered by its deployer (usually the admin), who can access that data; nothing is sent to the Adelie project.",
      },
      {
        title: "Stored locally in your browser",
        body: "Theme, interface language, keyboard shortcuts, sidebar preferences and network-record settings are kept in this browser's localStorage. The conversation Network panel's record lives only in the current page's memory, clears on reload, and is neither written to disk nor uploaded.",
      },
      {
        title: "Outbound requests",
        body: "Only the model providers, proxy, speech recognition and synthesis services, messaging channels and plugins you configured receive requests; what is sent depends on the feature you use and is governed by each service's own privacy policy. The app includes no built-in analytics, telemetry or ads.",
      },
      {
        title: "Keys and sensitive information",
        body: "API keys for models and cloud services are stored in the server's vault or model configuration, and APIs return only a masked value. Clear the network record before sharing your screen or recording, so conversation content and tool arguments do not show to others.",
      },
      {
        title: "Administrator access",
        body: "A server administrator can view the server's data, storage usage and account list, and can send in-app notices to accounts; other users can only reach their own conversations and files. The desktop app is single-user and keeps its data on this machine.",
      },
      {
        title: "Your control",
        body: "You can delete your own conversations and files in the app. Admins can review and clear temporary workspaces, session drafts, traces and shared environments in Settings → Storage; clearing moves entries to the trash first, and the only permanent deletion is the one manually confirmed in the trash. Deleting the data root or uninstalling the app removes all local data.",
      },
      {
        title: "Changes and contact",
        body: "This page is updated with app releases. If you have questions about data handling, reach us through the app's Feedback dialog or the project repository.",
      },
    ],
    /** Personal pages of the settings dialog. */
    profile: "Profile",
    generalTitle: "General",
    appearanceTitle: "Appearance",
    shortcutsTitle: "Keyboard shortcuts",
    /** The Shortcuts page's "?": what follows the platform, where bindings live, and the browser's own claims. */
    shortcutsInfo:
      "Shortcuts follow the platform: ⌘ on macOS, Ctrl elsewhere. A change applies at once in every tab of this browser; the account's other browsers and the desktop app pick it up the next time they load. Bindings are stored per account and per platform, so a Mac and a Windows machine each keep their own. A browser tab cannot receive the chords the browser itself reserves (Ctrl+W / ⌘W, for example), so those work in the desktop app only; a chord the browser also uses (Ctrl+P / ⌘P prints) takes over that browser function in a browser tab. The list marks both.",
    accountTitle: "Account",
    /** Trace import: the two pickers' accessible names, the pick-a-file action, and its outcomes. */
    importTrace: "Import Trace",
    importTraceInfo:
      "Upload a .jsonl Trace exported from another install and it becomes a conversation of the chosen Agent — or the .json bundle from a conversation's \"Export whole session\", which brings every shard of a long Session along. Both halves of the destination are picked here: the endpoint is per-Agent — a Trace file's own session_meta cannot name a local Agent, since its agent_state path belongs to the machine that exported it — and the Project is asked for because this dialog does not show which one is open, which also means a Trace can go to a Project other than the open one. Exporting happens in a conversation's Trace panel.",
    importTraceProject: "Import into project",
    importTraceAgent: "Import into agent",
    importTracePick: "Choose file",
    importTraceRunning: "Importing…",
    importTraceDone: (target: string) => `Trace imported into ${target}`,
    importTraceTooLarge: "The file exceeds the 14MB limit.",
    importTraceBundleTooLarge: "The session bundle exceeds the 48MB limit.",
    /**
     * Settings › Network record (server group): the conversation's "Network" panel's own rules.
     * Recording is always on (there is no debug-mode switch); this page adjusts the ring's size,
     * what is kept, and the inline request row.
     */
    networkTitle: "Network record",
    networkInfo:
      "The conversation's Network tab records the current session's requests. This page adjusts what is kept and how.",
    networkBanner:
      "The record holds conversation content and tool arguments, lives in the current page's memory only, clears on reload, and is never uploaded. Clear it before sharing or recording your screen.",
    networkSectionRecord: "Record",
    networkRecordInfo:
      "Recording is always on — open the Network tab to see it; pausing is only for a one-off investigation.",
    networkCapacity: "Kept entries",
    networkCapacityHint:
      "A ring buffer: the oldest fall out first. A body is kept up to 64 KB and cut beyond that.",
    networkContent: "What is recorded",
    networkContentRequests: "Page requests (fetch / XHR)",
    networkContentModels: "Model calls (stream events)",
    networkContentStreams: "Stream frames (received)",
    networkContentBodies: "Response bodies",
    networkUi: "Interface",
    networkInlineRow: "Show the request line under assistant replies",
    networkSlowHighlight: "Highlight slow requests (> 2 s)",
    networkSectionMask: "Masking",
    networkMaskInfo:
      "All on by default. Showing a raw value takes a per-request confirmation and resets when you switch requests.",
    networkMaskHeaders: "Headers",
    networkMaskParams: "URL parameters",
    networkMaskStyle: "Mask style",
    networkMaskSample: "Authorization: ••••••••••••••••a3f9",
    networkSectionCurrent: "This session's record",
    networkCurrentInfo:
      "Valid for this page only: a reload, a sign-out or an account switch clears it.",
    networkRecorded: "Recorded",
    networkRecordedLine: (requests: number, models: number, size: string): string =>
      `${requests} requests · ${models} model calls · ${size}`,
    networkFailures: (n: number) => `${n} failed`,
    networkExportJson: "Export JSON",
    networkClear: "Clear",
    /** Admin-only sub-page (server-global); its explanation is disclosed at the pane heading. */
    proxyTitle: "Proxy options",
    proxyInfo:
      "Server-global, and in force the moment it is saved — nothing to restart. Loopback " +
      "addresses always go direct. The reachability test sends one credential-free GET to each " +
      "address listed below and measures this server's own outbound hop: any HTTP answer counts " +
      "as reachable, 401 and 403 included — a refused credential still proves DNS, TCP and TLS " +
      "all completed — while unreachable means the transport itself failed. It measures the " +
      "saved settings, since only a save rebuilds the outbound dispatcher; that is why the test " +
      "sits below Save, and why an edited address has to be saved before testing. Results " +
      "appear one by one, each as soon as its own answer arrives.",
    /** The two switches: the server's own outbound traffic / agent command subprocess environments. */
    proxyForApp: "Application uses the proxy",
    proxyForAgent: "Agent environment uses the proxy",
    /** The shared explicit proxy address (empty = follow the proxy environment variables). */
    proxyAddress: "Proxy address",
    proxyAddressPlaceholder: "Empty = follow system proxy",
    /** Reachability test: the block's heading, and its button at rest and while probing. */
    proxyProbe: "Reachability test",
    proxyProbeRun: "Test",
    proxyProbeRunning: "Testing…",
    /** A provider answered: the latency IS the result, so this is the only visible text. */
    proxyProbeLatency: (ms: number): string => `${ms} ms`,
    /** The same verdict in words, read out beside the number — a bare figure does not say "reachable". */
    proxyProbeReachableState: "Reachable",
    /** Listed but not yet measured: an absence, not a verdict. */
    proxyProbeIdle: "Not tested",
    /** A provider did not answer: the transport fault, each naming the state in words. */
    proxyProbeFailure: {
      timeout: "Timed out",
      dns: "DNS lookup failed",
      refused: "Connection refused",
      tls: "TLS handshake failed",
      network: "Unreachable",
    },
    /** Admin-only sub-page (server-global): the options loaded plugins declare. */
    pluginsTitle: "Plugins",
    /** An enum option this machine cannot honour, listed greyed out. */
    pluginOptionUnavailable: (title: string, reason: string) =>
      `${title} (not supported: ${reason})`,
    /** A switch one of whose positions this machine cannot honour, under the switch. */
    pluginPositionUnavailable: (position: string, reason: string) =>
      `${position} is not supported here: ${reason}`,
    pluginPositionOn: "On",
    pluginPositionOff: "Off",
    pluginsInfo:
      "The options each loaded plugin declares in its package, drawn from the plugin's own schema. Server-global, like the plugins themselves; a save reaches the plugin at once, nothing to restart. A plugin that declares no options has no form here.",
    /** A secret field with a stored value: submitting it empty keeps the stored one. */
    pluginSecretKeepHint: "Leave empty to keep the saved value",
    pluginSecretClear: "Clear stored value",
    /** The Plugins settings page's machine picker: each server keeps its own plugin settings. */
    pluginConfigMachine: "Machine",
    /** A plugin group's action: it runs once on the picked machine, and only the plugin knows what it does. */
    pluginActionTitle: "Run plugin action",
    pluginActionRun: "Run",
    /** `machine` is the picked machine's name, null for this server. */
    pluginActionConfirm: (action: string, machine: string | null): string =>
      `Run "${action}" on ${machine ?? "this server"}? It runs on that machine right away; what it does is up to the plugin.`,
    /** Under a number field whose box does not parse; the save is not sent. */
    pluginFieldNotNumber: "Must be a number",
    /**
     * Admin-only sub-page (server-global): the notices the admin sends to the install's users —
     * one compose form and the list already sent.
     */
    noticesTitle: "Notices",
    /** The page's "?" at the pane heading: what a notice is and where a recipient finds it. */
    noticesInfo:
      "Admin notices to this install's users: send one to everyone, or to a single account. Recipients see them in the bottom-left account menu, with an unread count; a notice is stored, so one sent while a user was away is still there.",
    /**
     * Admin-only sub-page (server-global): the data root's storage report, and the human-reviewed
     * cleanup that reads it — a report on one side, a bill and its approval on the other.
     */
    storageTitle: "Storage",
    /**
     * The one line at the top of that page's own body: what the page is, and the promise it keeps
     * now that it can also move something. Deliberately visible rather than folded into the
     * heading's "?" — it is what keeps the figures and the buttons below from reading as an offer
     * to free space automatically.
     */
    storageReportOnly:
      "The default is to keep every byte: with the cleanup mode off, this page only measures and lists what is on disk. " +
      "Once the mode is on, a scan writes a bill and only the entries you tick are moved into the trash — where they can be restored. " +
      'Nothing runs by itself, and the one deletion is "Delete for good" in the trash.',
    /** The page's "?" at the pane heading: what is measured, and what a candidate is (and is not). */
    storageInfo:
      "The subject is this machine's data root, measured in one walk: every byte lands in exactly one class by provenance, and the total is the root's own size. " +
      'A "candidate" is the rule an entry matched — empty, unreferenced, orphaned, idle, over budget — a claim about provenance, not an action, and "still referenced" is recomputed at execution time rather than trusted from a report. ' +
      "Most thresholds are off by default, so few candidates does not mean the disk holds nothing removable; " +
      "the paths that could not be read are listed, so the report never looks more complete than it is.",
    /** The report's own header: the root, when it was measured, the total, and the volume's numbers. */
    storageRoot: "Data root",
    storageMeasuredAt: "Measured at",
    storageTotal: "Total",
    storageDiskFree: "Disk free / total",
    /** `disk` is null when the volume's own numbers could not be read. */
    storageDiskUnknown: "Disk figures unreadable",
    /** The page's only action: measure again (a walk of the whole root, so it is not free). */
    storageRescan: "Measure again",
    storageRescanning: "Measuring…",
    storageLoading: "Measuring…",
    /**
     * A measurement that could not be read: the reason is the server's own words (`refusalText`),
     * drawn where the report would have been — a toast said it for six seconds and left a page that
     * only said "could not read".
     */
    storageFailed: (reason: string): string => `Could not read the storage report: ${reason}`,
    /** The class table and its columns. */
    storageClassesTitle: "By class",
    storageChartTitle: "Usage breakdown",
    storageColClass: "Class",
    storageColBytes: "Size",
    storageColShare: "Share",
    storageColFiles: "Files",
    storageColEntries: "Entries",
    storageColCandidateEntries: "Candidates",
    storageColCandidateBytes: "Candidate size",
    /** Class ids in the reader's words; the ids themselves stay protected / tmp_workspaces / … */
    storageClassNames: {
      protected: "User assets",
      tmp_workspaces: "Temporary workspaces",
      session_drafts: "Session drafts (scratchpad)",
      traces: "Traces (traces)",
      shared_env: "Shared env (shared_env)",
      trash: "Trash",
      database: "Database",
      other: "Other",
    },
    /**
     * What removing one entry of a class would cost, under its name in the class table. `protected`
     * is never reported as a candidate, so its line says that rather than inventing a price.
     */
    storageClassCost: {
      protected:
        "Your own data: Agent State, Project configuration, the Workspaces you chose, vaults, plugins, Benchmark material and snapshots. It never becomes a candidate, and nothing here touches it.",
      tmp_workspaces:
        "A Workspace a tool made in a temporary directory: clearing it takes the files inside with it, and a run still working in it would be cut off.",
      session_drafts:
        "Session drafts: once cleared, images attached to old messages stop previewing, and reopening the message brings nothing back.",
      traces:
        "Traces: once cleared, history replay and the cost page lose their rebuild source — those Sessions' rounds and usage can no longer be computed.",
      shared_env:
        "An environment built for an Agent: once cleared, the next use has to install it again.",
      trash: "What is in the trash: emptying it means it cannot be recovered.",
      database:
        "The server's own database (accounts, Session index, settings). Clearing it means losing that state.",
      other:
        "Files that fitted no other class: clearing one takes its contents with it, and nobody can say what was lost.",
    },
    /** The candidate list: its heading, its empty state, and its columns. */
    storageCandidatesTitle: "Candidates",
    storageCandidatesEmpty: "This measurement found no candidates.",
    storageCandidatesEmptyHint:
      "That does not mean the disk holds nothing removable: most rules are off by default, and only entries that matched one are listed here.",
    storageColPath: "Path",
    storageColLastModified: "Last modified",
    /** A candidate whose newest mtime could not be read. */
    storageNeverModified: "unreadable",
    /** Dated on purpose: the value is what the scan saw, and a cleanup recomputes it before acting. */
    storageColReferenced: "Referenced at scan",
    storageReferencedYes: "yes",
    storageReferencedNo: "no",
    storageColRules: "Matched rules",
    /** A candidate the server recorded no rule for — shown rather than left blank. */
    storageRulesNone: "no rule recorded",
    /** Rule ids in the reader's words; the ids themselves stay empty / orphan / idle / budget / unreferenced. */
    storageRuleNames: {
      empty: "Empty",
      unreferenced: "Unreferenced",
      orphan: "Session deleted",
      idle: "Idle past its threshold",
      budget: "Over budget",
    },
    /** Duplicate-looking tool environments. Report only — merging them is a person's call. */
    storageEnvGroupsTitle: "Possibly duplicated tool environments",
    storageEnvGroupsHint:
      "Report only: the same tool may be installed more than once. Merging is a person's decision — two look-alike environments may be at different versions — and nothing here touches them.",
    storageEnvGroupKindName: "same name",
    storageEnvGroupKindStructure: "similar structure",
    /** How many environments the group holds. */
    storageEnvGroupMembers: (count: number): string => `${count} copies`,
    /** Paths nobody could read: the report says what it does not know. */
    storageUnreadableTitle: "Paths that could not be read",
    storageUnreadableHint:
      "Nothing under these paths entered the figures above, so those figures are a lower bound.",
    /**
     * The cleanup mode: the switch a person turns on, and what each position means. Each sentence
     * names what the OTHER position cannot do, because that difference is the whole page.
     */
    storageModeTitle: "Cleanup mode",
    storageModeLabel: "Allow cleanup after a human review",
    storageModeOn:
      "On: you can scan out a bill, move the entries you tick into the trash, and put what is in the trash back. " +
      'The only deletion is "Delete for good", and it takes your click.',
    storageModeOff:
      "Off: this page only measures and lists what is on disk — no scan, pin, move or purge happens, and nothing is moved. " +
      "This is the default, and nothing changes it on its own.",
    /** The mode's settings could not be read: the page then behaves as if it were off, and says why. */
    storageModeFailed: (reason: string): string =>
      `Could not read the cleanup mode's settings, so this page treats it as off: ${reason}`,
    /** The hint on every write control the mode gates, so a disabled button says why. */
    storageModeRequired: "Turn the cleanup mode on first",
    /**
     * A mode switch the server refused, drawn under the sentence that describes the switch: which
     * way it was asked to move (the switch itself never moved), and the reason as the server gave it.
     */
    storageModeRefused: (enabled: boolean, reason: string): string =>
      `Turning the cleanup mode ${enabled ? "on" : "off"} was refused: ${reason}`,
    /** The bill's own state, one sentence each: the difference decides whether a selection may run. */
    storagePlanStateText: {
      usable: "Not applied yet, and still within its day: the entries you tick can be moved.",
      applied: "Already applied once. A bill is good for one run; scan again to clean more.",
      expired: "Past its day. Scan again so the bill describes the disk as it is now.",
    },
    /** The scan that writes a bill; the ledger's own button beside it only measures again. */
    storageScan: "Scan for a bill",
    storageScanning: "Scanning…",
    storageScanHint:
      "A scan walks the data root and writes out a bill; its entries are what this scan found. " +
      'The bill moves nothing by itself: a move happens only after you tick entries and press "Clean up".',
    storageScanEmpty: "This scan found no candidates, so this bill has nothing that could move.",
    storageScanFailed: (reason: string): string =>
      `The scan failed, so there is no bill to review: ${reason}`,
    /** The bill's own header. */
    storageBillTitle: "Bill",
    storageBillId: "Bill id",
    storageBillCreatedAt: "Written at",
    storageBillExpiresAt: "Good until",
    storageBillTotal: "Bill total",
    storageBillEntries: (count: number): string => `${count} entries`,
    storageBillHint:
      "A bill is a snapshot of the instant it was written. Before anything moves, the server checks every entry against the disk and live state as they are then, and refuses the ones that no longer match rather than moving them anyway.",
    /** Before any scan has produced one: the page says what to press rather than leaving a void. */
    storageBillNone: "There is no bill to review yet.",
    /** The bill's own columns: the box, the rule that put the row there, and what may be done with it. */
    storageColSelect: "Select",
    storageColExecutable: "Movable",
    storageColPin: "Pin",
    /** The review: one group per class, and the boxes that decide what may move. */
    storageBillClassesTitle: "Review by class",
    storageBillGroupTotals: (entries: number, bytes: string): string =>
      `${entries} entries · ${bytes}`,
    storageSelectClass: "Select the class",
    storageUnselectClass: "Clear the class",
    storageSelectClassNothing: "Nothing in this class can be moved",
    /** Whether this version may act on a row at all; the rest are on the bill to be read. */
    storageExecutable: {
      yes: "can be moved",
      no: "report only",
    },
    /** The selection: nothing is ticked until a person ticks it, and the page says so. */
    storageSelectionNone: "Nothing is ticked yet — the default is to keep every byte.",
    storageSelectionSummary: (entries: number, bytes: string): string =>
      `${entries} entries selected, ${bytes}`,
    /** The pins: what a person decided to keep, and what a bill therefore leaves out. */
    storagePinsTitle: (count: number): string => `${count} pinned paths`,
    storagePinsEmpty: "No path is pinned yet.",
    storagePinsHint: "A pinned path never appears on a later bill, until you unpin it.",
    storageExcludedTitle: (count: number): string => `This bill left out ${count} pinned paths`,
    storagePin: "Pin",
    storageUnpin: "Unpin",
    /**
     * A pin the server refused, drawn under that row's own button in its words: pinning and
     * unpinning are two different asks, and the path says which row it is about.
     */
    storagePinRefused: (path: string, reason: string): string =>
      `Pinning "${path}" was refused: ${reason}`,
    storageUnpinRefused: (path: string, reason: string): string =>
      `Unpinning "${path}" was refused: ${reason}`,
    /** The one action that moves something, and what it does when it does it. */
    storageApply: "Clean up",
    storageApplying: "Cleaning up…",
    storageApplyHint:
      "Only the entries you ticked are moved, and they are moved into the trash: they can be restored. This is not a deletion.",
    storageApplyResult: (moved: number, bytes: string): string =>
      `Moved ${moved} entries, ${bytes}`,
    storageApplyNothingMoved: "No entry was moved.",
    storageApplyTrashId: (id: string): string => `Trash entry: ${id}`,
    storageApplyFailedTitle: "Entries that could not be moved",
    storageApplyFailedLine: (path: string, reason: string): string => `${path}: ${reason}`,
    /** The trash: what a move put aside, and the two things a person may do with it. */
    storageTrashTitle: "Trash",
    storageTrashHint: (days: number): string =>
      `What was moved in is kept for at least ${days} days. Nothing is deleted on its own during that time — a deletion always takes your click.`,
    storageTrashEmpty: "The trash is empty.",
    storageColTrashId: "Trash entry",
    storageColTrashCreated: "Moved in",
    storageColTrashItems: "Entries",
    storageColTrashState: "State",
    storageColTrashActions: "Actions",
    storageTrashStateNames: {
      fresh: "within retention",
      expired: "past retention",
    },
    storageTrashRestore: "Restore",
    storageTrashRestoring: "Restoring…",
    storageTrashPurge: "Delete for good",
    storageTrashPurgeExpired: "Delete what is past retention",
    storageTrashPurgeWarning:
      '"Delete for good" is the only deletion on this page: what is in the trash is gone, and cannot be recovered.',
    storageTrashPurgedNothing: "There was nothing to delete.",
    storageTrashPurged: (count: number, bytes: string): string =>
      `Deleted ${count} entries for good, ${bytes} in all`,
    storageTrashRestored: (restored: number, skipped: number): string =>
      `Restored ${restored} entries, skipped ${skipped}`,
    storageTrashRestoreRemaining: {
      yes: "The trash entry still holds something, so this restore did not finish it.",
      no: "The trash entry was empty afterwards and has been removed.",
    },
    storageTrashSkippedLine: (path: string, reason: string): string => `${path}: ${reason}`,
    /**
     * The two product-named reasons a restored item is skipped with; `storageItemReason` also
     * reads `errors.byCode.path_not_allowed` from an apply result, and keeps an OS error verbatim.
     */
    storageSkipReasons: {
      not_in_trash: "Nothing of it is left in the trash, so there is nothing to restore.",
      target_exists: "Something else now sits at the original path; it was not overwritten.",
    },
    /**
     * A trash write the server refused, drawn under the button that asked: which action, the entry
     * it was for where there is one, and the reason as the server gave it.
     */
    storageTrashRefusedRestore: (id: string, reason: string): string =>
      `Restoring "${id}" was refused: ${reason}`,
    storageTrashRefusedPurge: (id: string, reason: string): string =>
      `Deleting "${id}" for good was refused: ${reason}`,
    storageTrashRefusedExpired: (reason: string): string =>
      `Deleting what is past retention was refused: ${reason}`,
    uploadLimitsTitle: "Upload limits",
    /** Its two number fields, both in whole MB. */
    attachmentMaxMb: "Max attachment size (MB)",
    attachmentTotalMb: "Max total per message (MB)",
    /** Accepted range for each field: read while typing, so it stays under the field. */
    attachmentMaxMbHint: (min: number, max: number): string => `${min}–${max} MB`,
    attachmentTotalMbHint: (min: number, max: number): string =>
      `${min}–${max} MB, and not below the per-file limit`,
    /** What these two numbers do NOT govern — disclosed at the pane heading. */
    uploadLimitsInfo: (count: number, imageMb: number): string =>
      `A message may carry at most ${count} attachments. Images placed inline in the ` +
      `conversation keep a separate ${imageMb}MB limit that this setting does not raise — an ` +
      `inline image enters the conversation and the Trace, where its size is paid again on ` +
      `every history page and resume.`,
    speechTranslationTitle: "Speech & translation",
    /** Disclosed at the pane heading: the three service keys this page holds and where they live. */
    speechTranslationInfo:
      "The service addresses, models and API keys for speech recognition, real-time voice and " +
      "plugin documentation translation all live on this page: each service has its own fields, " +
      "and the keys stay on this server rather than being handed to every page.",
    speechBlockTitle: "Speech recognition",
    /** Disclosed at the block heading: where the audio goes, and where the key lives. */
    speechInfo:
      "The browser records; the server transcribes. The recording goes to the provider below, " +
      "and the provider key stays on this server rather than being handed to every page. Once " +
      "it is set, the microphone button in the composer works. Both sites speak the same " +
      "protocol with the same model; only the address differs.",
    speechBaseUrl: "Service address",
    speechBaseUrlHint:
      "The provider's site: https://tokendance.space for the gateway, https://dashscope.aliyuncs.com for Alibaba's own",
    speechModel: "Model",
    speechModelHint: "The provider's model id, e.g. qwen-audio-3.1-asr-flash-streaming",
    speechApiKey: "API key",
    speechApiKeyHint: "Leave empty to keep the stored key",
    /** The two states of the stored key, shown beside the key field. */
    speechKeyStored: "A key is stored",
    speechKeyMissing: "No key yet — speech input is unavailable",
    /**
     * The connectivity check: one whole task against the site, so an operator learns before
     * recording that the key, the site or the model is wrong. It checks what is on screen rather
     * than what is stored — saving a key just to find out whether it works is the wrong order —
     * and both sentences name the endpoint, because the one thing invisible in the fields is
     * which of the two paths a site address resolves to.
     */
    speechTest: "Test connection",
    speechTestRunning: "Testing…",
    speechTestOk: (endpoint: string): string => `Reachable, at ${endpoint}`,
    /** Followed by the localized reason, or the provider's own sentence when it refused. */
    speechTestFailed: (endpoint: string): string => `Not reachable, at ${endpoint}: `,
    realtimeBlockTitle: "Real-time voice",
    /** Disclosed at the block heading: what a call is, and where the key lives. */
    realtimeInfo:
      "The speech-to-speech model behind the pet's call button: the microphone goes to the " +
      "provider below, the answer is synthesized there, and the whole call is relayed by this " +
      "server, so the provider key stays here rather than being handed to the page. It is not " +
      "speech recognition above — that one transcribes, this one talks.",
    realtimeBaseUrl: "Service address",
    realtimeBaseUrlHint: "The provider's site, e.g. https://dashscope.aliyuncs.com",
    realtimeModel: "Realtime model",
    realtimeModelHint: "The provider's model id, e.g. qwen3.8-omni-flash-realtime",
    realtimeVoice: "Voice",
    realtimeVoiceHint: "The voice the model answers in, e.g. Tina",
    realtimeApiKey: "API key",
    realtimeApiKeyHint: "Leave empty to keep the stored key",
    /** The two states of the stored key, shown beside the key field. */
    realtimeKeyStored: "A key is stored",
    realtimeKeyMissing: "No key yet — the pet cannot take calls",
    /**
     * The connectivity check: one session opened and closed against the site, so an operator learns
     * before a call that the key, the site or the model is wrong.
     */
    realtimeTest: "Test connection",
    realtimeTestRunning: "Testing…",
    realtimeTestOk: (endpoint: string): string => `Reachable, at ${endpoint}`,
    /** Followed by the localized reason, or the provider's own sentence when it refused. */
    realtimeTestFailed: (endpoint: string): string => `Not reachable, at ${endpoint}: `,
    translationBlockTitle: "Translation",
    /** Disclosed at the block heading: what the translation model is for, and the default fallback. */
    translationInfo:
      "The model behind “Translate to Chinese” in a plugin's detail view: enter an " +
      "OpenAI-compatible endpoint, then the model and API key. With no key stored here, " +
      "translation falls back to the current project's default model.",
    translationBaseUrl: "Service address",
    translationBaseUrlHint:
      "OpenAI-compatible endpoint: https://tokendance.space/gateway/v1 for the gateway, https://dashscope.aliyuncs.com/compatible-mode/v1 for Alibaba Bailian",
    translationModel: "Translation model",
    translationModelHint: "The provider's model id, e.g. deepseek-v4.1-flash",
    translationApiKey: "API key",
    translationApiKeyHint: "Leave empty to keep the stored key",
    /** The two states of the stored key, shown beside the key field. */
    translationKeyStored: "A key is stored",
    translationKeyMissing: "No key yet — translation uses the current project's default model",
    /**
     * The connectivity check: one minimal chat completion against the site, so an operator learns
     * before the first translation that the key, the site or the model is wrong.
     */
    translationTest: "Test connection",
    translationTestRunning: "Testing…",
    translationTestOk: (endpoint: string): string => `Reachable, at ${endpoint}`,
    /** Followed by the localized reason, or the provider's own sentence when it refused. */
    translationTestFailed: (endpoint: string): string => `Not reachable, at ${endpoint}: `,
    /** The fold holding the fields a settings group marks advanced. */
    pluginAdvanced: "Advanced",
    /** A table cell its row does not let change, beside the lock mark. */
    pluginCellLocked: "Locked: this row keeps this value",
    pluginCellOn: "On",
    pluginCellOff: "Off",
    /** A table row's drag handle: what it moves, and how. */
    pluginTableMove: (row: string) => `Move ${row}`,
    pluginTableMoveHint: "Drag, or press the up and down arrow keys",
    /** The add button under an extensible table that names none of its own. */
    pluginTableAdd: "Add a row",
    /** After the chosen row's name (the sandbox's default preset): the row choice's title. */
    pluginTableChosenMarker: (title: string) => `(${title})`,
    /** A table row's "…" button: its accessible name and tooltip. */
    pluginTableRowMenu: (row: string) => `More actions: ${row}`,
    pluginTableRowMenuHint: "More actions",
    /** The row menu's items: make the row the chosen one, and delete a row an administrator added. */
    pluginTableChoose: "Set as default",
    pluginTableChosen: "Already the default",
    pluginTableDelete: "Delete",
    pluginTableDeleteChosen: "Set another row as default first",
    /** One line of a row's "?" that lists its values: a choice column's value, and what it does. */
    pluginTableRowValue: (column: string, value: string, does: string | undefined) =>
      does === undefined ? `${column}: ${value}` : `${column}: ${value}. ${does}`,
    /** Asked when the Sandbox switch is turned on and the machine has no sandbox backend. */
    sandboxBackendPrompt: {
      title: "Install a sandbox backend",
      body: (machine: string, pkgs: readonly string[]) =>
        `${machine} has no sandbox backend for its operating system, so new sessions cannot be confined yet. Install ${pkgs.join(" and ")}?` +
        (pkgs.length > 1 ? " Where both work, the one that confines more is used." : ""),
      cost: "Installing reloads the server's plugins, which stops agent runs in progress in every Project. The switch stays on either way.",
      install: "Install",
      installing: "Installing…",
      later: "Not now",
      dontAsk: "Don't ask again for this machine",
      noProject: "Open a Project first: the backend is installed into the current Project.",
      /** The run stopped on a request that never answered — the reason, not a package's own. */
      installStopped: (reason: string) => `The install request failed: ${reason}`,
      /**
       * What the prompt keeps after a run that left packages behind: the reasons it has (a package
       * that would not load, a request that failed), then the ones still missing — they are what
       * the Install button behind this sentence retries.
       */
      installRefused: (reasons: readonly string[], missing: readonly string[]) =>
        `${reasons.length > 0 ? `${reasons.join("; ")}. ` : ""}` +
        `Not installed yet: ${missing.join(", ")}. Install again to retry.`,
    },
    theme: "Theme",
    themeInfo:
      "The app's overall style: layout, lines, type and motion change with it; content and every other setting stay as they are.",
    themeNames: { github: "Primer", modern: "Frost", geek: "Console" },
    /**
     * The row under the theme picker: the folder the server reads, with the "?" beside it saying
     * which path and what a file looks like.
     */
    importedThemesHelp: "Themes folder",
    importedThemesHint:
      "Drop a theme's .json file in this folder and choose Read again: it appears in the theme list above. The format is in the repository's examples/themes/warm-paper.json. An admin can import one here as well, without walking to the folder.",
    importedThemesReadAgain: "Read again",
    importedThemeUnknownShort: (count: number) =>
      `${count} token ${count === 1 ? "name" : "names"} not recognised`,
    importedThemeMissingShort: (count: number) =>
      `${count} token${count === 1 ? "" : "s"} keep the default`,
    importedThemeDetails: "which ones",
    themeBuiltin: "Built in",
    themeImportedGroup: "Imported",
    /** The admin's entry beside "read again": the same install, without walking to the folder. */
    themeImport: "Import a theme…",
    themeImportTitle: "Import a theme",
    /** The dialog's source switch: the two ways a theme file reaches the server. */
    themeImportSourceFile: "A local file",
    themeImportSourceUrl: "An address",
    themeImportFileDesc:
      "Pick a theme's .json file (the format is in examples/themes/warm-paper.json). The theme name inside the file is its identity: importing the same one again asks before it replaces anything.",
    themeImportPickFile: "Choose a .json file",
    themeImportPicked: (file: string) => `${file} chosen`,
    themeImportUrlDesc:
      "Paste the address of a theme .json file and the server fetches it — a local or private address is refused, and what comes back is read the same way a picked file is.",
    themeImportUrlLabel: "Address of the theme file",
    themeImportUrlPlaceholder: "https://example.com/theme.json",
    themeImportUploadAction: "Upload and import",
    themeImportDownloadAction: "Download and import",
    themeImportBusy: "Importing…",
    themeImportDone: (name: string) => `Imported theme ${name}`,
    /** The 409 both imports answer with, when a file already provides this theme's id. */
    themeImportOverwriteTitle: "Replace an imported theme",
    themeImportOverwriteBody:
      "A theme with the name this file carries is already imported. Replacing it writes this file over the one that provides it, and there is no undo. Continue?",
    themeImportOverwriteAction: "Replace it",
    themeImportTooLarge: "This file is past the 256KB limit.",
    themeImportInvalid: (reason: string) => `This file holds no theme: ${reason}`,
    themeImportBlockedUrl:
      "That address points at this machine or a private network; the server will not fetch it.",
    themeImportDownloadFailed:
      "Could not fetch it: the address, the network or the answer's status.",
    themeImportBadUrl: "The address has to be a URL starting with http:// or https://.",
    /** The theme library: a remote catalogue this installation can import from. */
    themeRegistry: "Theme library",
    themeRegistryInfo:
      "A theme catalogue served somewhere remote and read by the server; a theme you like installs with one click. By default it is the @lmliheng/adelie-themes package on npm — set ADELIE_THEME_REGISTRY to point at your own mirror.",
    themeRegistryReadAgain: "Refresh",
    themeRegistryLoading: "Reading the theme library…",
    themeRegistryEmpty: "The theme library has no themes right now.",
    themeRegistryFailed: "Could not read the theme library this time. Try again later.",
    themeRegistryInvalid: (reason: string) => `The theme library's index does not read: ${reason}`,
    themeRegistryUnusable: "The theme library address is not http(s); check ADELIE_THEME_REGISTRY.",
    themeRegistryImport: "Import",
    themeRegistryReimport: "Re-import",
    themeRegistryInstalled: "Installed",
    themeRegistryImported: (name: string) => `Imported ${name} from the theme library`,
    themeRegistryGone: "The theme library no longer lists this theme; refresh and look again.",
    themeRegistryMismatch:
      "The theme library points this entry at the wrong file: what it served is not the name it listed.",
    themeRegistryBy: (author: string) => `by ${author}`,
    importedThemesFailed: "Could not read the imported themes list this time. Try again later.",
    importedThemesNoFile: (id: string) =>
      `No theme file provides the chosen "${id}"; the default theme paints for now.`,
    importedThemesMore: (count: number) => `and ${count} more`,
    importedThemeUnknown: (count: number, names: string) =>
      `${count} name${count === 1 ? "" : "s"} this build does not know (${names}): those settings do nothing.`,
    importedThemeMissing: (count: number, names: string) =>
      `${count} token${count === 1 ? "" : "s"} this theme leaves out (${names}): they keep the default theme's values.`,
    importedThemeRejected: (file: string, reason: string) => `${file}: ${reason}`,
    colorMode: "Mode",
    colorModeInfo: "Light or dark look of the app.",
    themeLight: "Light",
    themeDark: "Dark",
    followSystem: "System",
    terminalTheme: "Terminal theme",
    terminalThemeInfo: "Colors of the terminal panel; follows the app theme by default.",
    followAppTheme: "App",
    langZh: "中文",
    langEn: "English",
    fontSize: "Font size",
    fontSizeInfo: "Overall interface font size.",
    textSizeNames: { xs: "XS", s: "S", m: "M", l: "L", xl: "XL" },
    fonts: "Fonts",
    fontsInfo:
      "The face for Latin text and the face for CJK text, each following the theme by default. Code and other monospaced text always keep the theme's monospaced face.",
    fontLatin: "Latin",
    fontCjk: "CJK",
    fontFollowTheme: "Theme's own",
    fontSystem: "System font",
    accent: "Accent",
    accentInfo:
      "Interface accent color. Each theme offers its own set; after a theme change, a color the new theme does not offer shows as the theme's own until you return.",
    launcher: "Shortcuts launcher",
    launcherInfo:
      "The round button floating on the conversation's right edge that fans out shortcuts to the workbench's panels and the terminal. Turning it off here removes it; the fan's \"Hide launcher\" entry does the same.",
    toolAliases: "Tool short names",
    toolAliasesInfo:
      'Tool cards in a conversation name the built-in tools by a short alias: read_file reads as "read". Every other tool (MCP tools included) and the Trace viewer keep the tool\'s own name, and hovering a short name shows it.',
    notifications: "Task completion notifications",
    notificationsInfo:
      "Shows a system notification when a Task finishes while the window is hidden or unfocused, or when a remote machine finishes installing and connects; clicking it opens that page. Turning this on asks the system for permission on the spot — the system asks once, never again after a refusal, and the only way back is its own notification settings.",
    todoNotifications: "To-do completion notifications",
    todoNotificationsInfo:
      "Shows a notice whenever an entry of the to-do list on the right of a conversation is completed (ticked here or marked done by the Agent in TODO.json); a system notification takes over while the window is in the background. Separate from task completion notifications — each switch governs its own kind. Turning it on also asks the system for notification permission.",
    notificationsDenied:
      "The system has denied notifications for this app. Allow them in your system notification settings, then turn this on again.",
    notificationsDismissed:
      "The permission prompt was closed without an answer, so notifications stay off. Turn this on again to ask once more.",
    notificationsUnsupported: "This browser does not support system notifications.",
    trayIcon: "Tray icon",
    trayIconInfo:
      "The desktop app keeps an icon in the system tray — the Windows notification area, the macOS menu bar, the Linux tray — for as long as it runs: click it to come back to the window, right-click it to start a session or quit. On by default; turning it off removes the icon at once, no restart, and closing the window then no longer hides it, so the app stays in the Dock on macOS and quits on Windows and Linux.",
    /** Desktop shell only (Windows): the sign-in entry; drawn only where the shell answers `supported`. */
    startAtLogin: "Start when you sign in",
    startAtLoginInfo:
      "Starts Adelie when you sign in to Windows, waiting in the tray without opening a window — click the tray icon to open it. Off by default. The entry is registered for the current user (the Run key under HKCU), so it needs no administrator rights and installs no service. Disable it in Task Manager › Startup apps and this switch shows off to match; uninstalling removes it.",
    /** Desktop shell only: the companion window at /pet. */
    showPet: "Desktop pet",
    showPetInfo:
      "A pet sits in the bottom-right corner of the desktop: it speaks up when a schedule fires, when tool calls are waiting for your approval, or when a company budget is nearly spent, and clicking it shows the model balance and the client-update state — and hides it again from there. Off by default; either way it takes effect at once and never touches the window you are working in.",
    /** Desktop shell only: how big the companion window draws the pet. */
    petSize: "Pet size",
    petSizeInfo:
      "How big the pet is drawn: small, medium or large. The change lands at once — the pet's window grows or shrinks with it, no restart and no need to reopen it.",
    currencyInfo: "Display currency for prices; storage is always USD.",
    changePasswordInfo: "Change this account's sign-in password.",
    /** Personal company-mode switch (general page) and the admin master switch (its own server page). */
    companyModeTitle: "Company mode",
    companyModePersonal: "Company mode",
    companyModePersonalInfo:
      "Off only hides your own mode switch; organizations keep running. The admin master switch sits under Server.",
    companyModeServer: "Enable company mode",
    companyModeServerInfo:
      "The server-wide master switch, off until an admin turns it on here. Off stops the organization scheduler and every organization route and hides the mode switch for everyone. Organizations on disk are untouched, and turning it back on backfills no missed trigger. Beta: it may be unstable; please report what you hit.",
    accentNames: {
      neutral: "Theme's own",
      blue: "Blue",
      green: "Green",
      violet: "Violet",
      rose: "Rose",
      amber: "Amber",
      ocean: "Ocean",
      clay: "Clay",
      plum: "Plum",
      honey: "Honey",
      slate: "Slate",
      phosphor: "Phosphor",
      cyan: "Cyan",
      magenta: "Magenta",
      gold: "Gold",
      cobalt: "Cobalt",
      orange: "Orange",
    } as Record<string, string>,
  },

  commandPalette: {
    title: "Command Palette",
    placeholder: "Type to filter commands…",
    noResults: "No matching commands",
    /** Footer of the palette; `toggle` is the formatted palette.toggle chord, null while unbound. */
    hint: (toggle: string | null): string =>
      toggle === null
        ? "↑↓ to select · Enter to run"
        : `${toggle} to toggle · ↑↓ to select · Enter to run`,
    harnessHistory: "Harness history",
  },
  modelPicker: {
    groups: "Model groups",
    hideModelsWithoutKey: "Hide models without a key",
    hint: (mod: string): string => `←→ groups / models · ${mod}1–9 jump to a group`,
  },
  workflows: {
    tabsLabel: "Chat and workflows",
    chatTab: "Chat",
    brokenMark: "The current files failed to load",
    reload: "Reload",
    reloading: "Reloading…",
    history: "Version history",
    /** One line over the version list: what these versions and their rollback buttons are. */
    historyHint:
      "Every successful workflow load saves a version; rolling back puts the workflow's files back to that version, and the current one stays in the history.",
    loadError: "Load error",
    loadingHistory: "Loading history…",
    /** The full-page route while it is still finding out which page it should show. */
    loadingPage: "Opening the page…",
    noHistory: "No versions recorded yet.",
    current: "current",
    restore: "Roll back to this version",
    rollingBack: "Rolling back…",
    restored: (revision: string): string => `Rolled back to version ${revision}.`,
    remove: "Remove",
    fillApp: "Fill the app",
    /** `palette` is the formatted palette.toggle chord, null while unbound. */
    fillAppHint: (palette: string | null): string =>
      palette === null
        ? "Show this page as the whole app; the command palette is the way to leave"
        : `Show this page as the whole app; ${palette} opens the command palette to leave`,
    exitFullPage: "Exit full page (back to chat)",
    exitHint: (palette: string | null): string =>
      palette === null
        ? "Open the command palette to get back to the chat."
        : `Press ${palette} for the command palette to get back to the chat.`,
    noSuchPage: "This workflow does not exist or has no page.",
    removeConfirm: "Delete this workflow and all its recorded versions?",
    removeYes: "Remove",
    removing: "Removing…",
    removeNo: "Keep",
    fileCount: (n: number) => `${n} files`,
    /** How many workflows (apps) a plugin ships, on its card's tag line. */
    count: (n: number): string => (n === 1 ? "1 workflow" : `${n} workflows`),
  },
  apps: {
    title: "Apps",
    pageDesc:
      "Each Agent's workflows in this Project, read from their own manifests: open one in a window, fill the app, or hide it from the App Center here.",
    loading: "Loading…",
    empty: "No apps yet. Workflows an Agent writes that have a page show up here.",
    loadFailed: "Could not read the app list: ",
    unavailable: (agents: string) => `Could not read these Agents' folders: ${agents}`,
    /** How many tiles this viewer sees. */
    count: (n: number) => (n === 1 ? "1 app" : `${n} apps`),
    search: "Search apps",
    searchPlaceholder: "Search by name, agent or plugin",
    searchClear: "Clear search",
    searchEmpty: (query: string) => `No app matches “${query}”.`,
    recent: "Recently used",
    open: "Open",
    fullPage: "Fill the app",
    hide: "Hide from the App Center",
    close: "Close",
    build: { building: "Building", failed: "Failed to load" },
    hiddenTitle: "Hidden apps",
    hiddenEmpty: "Nothing is hidden.",
    restore: "Show again",
    arrangeRefused: (reason: string) =>
      `The arrangement was not saved; the previous order is still shown: ${reason}`,
    hideRefused: (title: string, reason: string) =>
      `Could not hide “${title}” from the App Center; it is still listed: ${reason}`,
    restoreRefused: (title: string, reason: string) =>
      `Could not show “${title}” again; it is still in Hidden apps: ${reason}`,
    fromPlugin: (name: string) => `From the plugin ${name}`,
    /** A tile without a declared icon: the first letter of the title. */
    letterTile: (title: string) => [...title][0] ?? "?",
  },
  harnessHistory: {
    title: "Harness history",
    pageDesc:
      "Every harness version this server committed through a hot update, newest first, and what each push changed in the module tree and its interfaces.",
    loading: "Loading…",
    empty: "No harness has been pushed to this server yet.",
    current: "current",
    noProvenance: "(no provenance recorded)",
    pushedAt: "Committed",
    bundles: "Bundles",
    table: "Interface table",
    tableCounts: (nodes: number, interfaces: number, types: number) =>
      `${nodes} nodes · ${interfaces} interfaces · ${types} types`,
    noTable: "This push carried no interface table.",
    noTableShort: "no table",
    changesSince: (previous: string) => `Changes since ${previous}`,
    changesFirst: "Changes (first recorded table)",
    noChanges: "No interface or tree changes.",
    nodes: (n: number) => `Nodes (${n})`,
    interfaces: (n: number) => `Interfaces (${n})`,
    typesSummary: (added: number, removed: number, changed: number) =>
      `Data types: ${added} added, ${removed} removed, ${changed} changed`,
    change: { added: "added", removed: "removed", changed: "changed" },
    rollback: "Roll back to this version",
    rollbackConfirm: "Push this version back and swap now?",
    rollbackYes: "Roll back",
    rollbackPushing: "Pushing… the server swaps when it lands.",
    rollbackTimeout: "The server did not report the swap in time; check the history.",
    notKept: "Artifacts of this version were not kept; it cannot be pushed back.",
    viewChanges: "Changes",
    viewTree: "Module tree",
    kind: { group: "group", module: "module", component: "component" },
    expand: "Expand",
    collapse: "Collapse",
    extensionSlot: "+ extension modules",
    ownProvision: "own",
    pickNode: "Pick a node to see what it requires and provides.",
    requires: "requires",
    provides: "provides",
    contributes: "contributes",
    children: "children",
    exports: "exports",
    methods: "methods",
    fields: "fields",
    slots: "slots",
  },
  /**
   * The software-update flow (lib/update-flow.ts): the one modal for both the server release
   * and the desktop client, the account-menu row, the version-line badge, and the toasts for
   * outcomes that land while the modal is closed. Null version = the backend named none.
   */
  update: {
    /** Version-line date label; `date` is formatMonthDay output, e.g. "Last updated Jul 26". */
    lastUpdated: (date: string) => `Last updated ${date}`,
    /**
     * The version line's trailing half when the check knows a newer release: its number, so the
     * line itself says how far behind this build is. The superscript badge beside it only
     * carries the version in its tooltip.
     */
    latestRelease: (v: string) => `Latest v${v}`,
    /** The version line's superscript, a button into the modal; the other two follow the flow. */
    newVersionBadge: "New version available",
    badgeDownloading: "Downloading update",
    badgeReady: "Restart to update",
    /** A release offered: the row's label and the avatar badges' sentence. */
    newVersion: (v: string) => `New version v${v} available`,
    /** A release downloaded / installed and waiting for the restart: the row's label and the badges' sentence. */
    restartToUpdate: (v: string | null) =>
      v !== null ? `Restart to update to v${v}` : "Restart to finish updating",
    /** The combined wording for an anchor covering several update trails at once. */
    updatesAvailable: "Updates available",
    // —— the account-menu row ——
    checkNow: "Check for updates",
    checking: "Checking…",
    rowDownloading: (v: string | null, percent: number | null) =>
      `Downloading${v !== null ? ` v${v}` : " update"}${percent !== null ? ` ${percent}%` : "…"}`,
    rowRestarting: "Restarting…",
    rowUnsupported: "Cannot update from here",
    // —— the modal ——
    title: "Software Update",
    currentVersion: (v: string) => `Current version v${v}`,
    checkingBody: "Checking for updates…",
    upToDate: "You're on the latest version",
    checkFailed: "Update check failed — try again later",
    checkDisabled: "Update checks are disabled (ADELIE_UPDATE_CHECK=off)",
    releaseNotes: "Release notes",
    openReleases: "Open the Releases page",
    /** What "download and update" does, per backend. */
    availableBodyRelease:
      "Downloads the latest release and installs it into the install directory on the server (the data directory is not touched). You can close this window while it downloads; restart the service afterwards to run it.",
    availableBodyClient:
      "Downloads the new version. You can close this window and keep working while it downloads; restart the app once it is ready to finish updating.",
    /** Shown to non-admins in place of the body above (they can read the notes but cannot run the update). */
    adminOnly: "Only an administrator can run the update from here.",
    downloadAndInstall: "Download and update",
    later: "Later",
    background: "Continue in background",
    downloading: (v: string | null) =>
      v !== null ? `Downloading v${v}…` : "Downloading the update…",
    /** The progress bar's accessible name. */
    downloadProgress: "Download progress",
    /** The server job's stages, shown under the bar while it carries no percentage. */
    phaseResolving: "Resolving the release…",
    phaseDownloading: "Downloading the package…",
    phaseInstalling: "Verifying and installing…",
    ready: (v: string | null) => (v !== null ? `v${v} is ready` : "The update is ready"),
    readyBodyRelease:
      "Restart the service to run the new version. Running tasks will be interrupted; this page reloads once the service is back.",
    /** Mirrors the shell's native restart prompt: the interruption warning must not disappear on the web path. */
    readyBodyClient: "Adelie will restart to finish updating. Running tasks will be interrupted.",
    /** Nothing supervises the server process (not started through penguin web / penguin server), so the restart is the user's. */
    readyBodyManual:
      "The new version is installed. This service is not supervised by penguin web or penguin server, so it cannot be restarted from here: re-run penguin web (or penguin server) in a terminal.",
    restartNow: "Restart and update",
    restarting: "Restarting…",
    restartingBodyRelease: "This page reloads once the service is back.",
    restartingBodyClient: "The app is about to restart.",
    failed: "Update failed",
    retry: "Retry",
    /**
     * The escape hatch on a download that could not reach GitHub (lib/update-troubleshoot.ts):
     * some hosts cannot get to GitHub at all, and no retry from that host changes it. The button
     * opens a new chat with the prompt below; the hint says what it costs before it is pressed,
     * because the model call is the user's own.
     */
    troubleshootAction: "Have Adelie diagnose and download",
    troubleshootHint:
      "This needs a model configured on the Models page: the Agent does the diagnosing with it, and those calls are billed like any other. Opening it starts a new conversation with the steps written out — sending it is your call.",
    /** The prompt's first line; `version` is the release the run was fetching (null when the backend named none). */
    troubleshootPromptLead: (version: string | null) =>
      "The automatic Adelie update failed: it could not reach GitHub to download the installer. Please diagnose this host's network and get the new version installed if you can.\n" +
      `Target release: ${
        version !== null
          ? `v${version}`
          : "unknown — check https://github.com/lmliheng/Adelie/releases/latest first"
      }`,
    /** The failed run's own text, quoted into the prompt under this label. */
    troubleshootPromptClip: (output: string) => `The failed run's output:\n${output}`,
    /** The fixed instruction tail: what to diagnose, where the assets live, and what not to touch. */
    troubleshootPromptTail: (version: string | null) =>
      [
        "Work through this in order and report honestly what each step did:",
        "1. Find where the connection dies: use curl to probe this host's reach to GitHub (https://api.github.com/repos/lmliheng/Adelie/releases/latest and https://github.com), and say whether DNS, a proxy or TLS is what fails — with the commands and their raw output.",
        "2. Fetch the assets over a route that works:",
        `   https://github.com/lmliheng/Adelie/releases/download/${
          version !== null ? `v${version}` : "<tag>"
        }/`,
        "   holds install.sh, the per-platform bundles (penguin-linux-x64.tar.gz and friends) and a .sha256 for each. If the direct route is blocked, go through a mirror you can reach (a prefix in front of github.com) and download into a temporary directory.",
        "3. Verify the bundle's sha256 against its .sha256 file, then install with the downloaded install.sh into the existing install directory (~/.adelie by default, or whatever PENGUIN_INSTALL_DIR names) and confirm with penguin --version.",
        "4. Do not touch the data directory ~/.adelie/data: the installer replaces only bin/lib/web/node.",
        "5. Write the conclusion: what was unreachable, which route worked, which version got installed — and if it did not work, exactly where it stopped and what is missing.",
      ].join("\n"),
    /** Why this install cannot update itself. */
    unsupportedDev: "A dev run does not update itself",
    unsupportedNonAppImage:
      "Only the AppImage build updates itself on Linux — update a package install through your package manager",
    unsupportedNotViaCli:
      "This service was not started through penguin web or penguin server, so it cannot be updated from here",
    unsupportedCli: "This install cannot be updated from the web UI",
    // —— toasts: outcomes that land while the modal is closed ——
    foundNew: (v: string) => `New version v${v} found — open the update entry to download it`,
    foundNewUnnamed: "New version found — open the update entry to download it",
    readyToast: (v: string | null) =>
      v !== null ? `v${v} is ready — restart to update` : "The update is ready — restart to update",
    failedToast: "Update failed — open the update entry for details",
    unsupportedToast: "This install cannot be updated from the web UI",
    /** The shell's own updater failure text — a failed download or signature check, not only a failed lookup. */
    clientUpdateFailed: (detail: string) => `Client update failed: ${detail}`,
    /**
     * A request the modal itself made — the check, starting the download, or restarting into the
     * release — was refused before the backend could act; `reason` is apiErrorText output. Drawn
     * inside the modal, above the button that retries it, and each names its own step: the check
     * one means this attempt got no answer at all (the server said nothing about the lookup), the
     * download one means nothing was fetched, the restart one means the new version is installed
     * but not running yet.
     */
    checkRefused: (reason: string) =>
      `Could not check for updates — no answer this time: ${reason}`,
    downloadRefused: (reason: string) => `Could not start downloading this update: ${reason}`,
    restartRefused: (reason: string) =>
      `Could not restart, so the new version is installed but not running yet: ${reason}`,
    restartTimedOut:
      "The service has not come back — check penguin web's output in the terminal, then reload this page",
  },

  /**
   * The four DISMISSIBLE badge trails (Agents / Skill library / model library / cost center),
   * the controls that clear them and the control that acts on all of one at once. The tooltip
   * sentences below are what each dot says; the page notice restates the same count in its own
   * `changes*` wording, since a block that can act needs to say what it would act on.
   */
  todo: {
    pluginUpdates: (n: number) => (n === 1 ? "1 plugin update" : `${n} plugin updates`),
    presetUpdates: (n: number) =>
      n === 1 ? "1 preset model to sync" : `${n} preset models to sync`,
    unexpectedErrors: (n: number) => (n === 1 ? "1 unexpected error" : `${n} unexpected errors`),
    /** Combined anchor whose trails are not all updates — an unexpected error is not one. */
    pending: "Something needs attention",
    /** Clears an update the user has decided not to take now (a later one raises the badge again). */
    dismiss: "Dismiss",
    /** The cost center's wording: nothing is being updated there, the errors are simply read. */
    markRead: "Mark as read",

    // —— The page notice's own line and its bulk action (the UI package's TodoNotice) ——

    /** The notice line where the trail can separate genuinely new things from upgradable ones (Models only). */
    changesWithAdded: (added: number, updated: number): string =>
      `Changes detected: ${added} new, ${updated} to upgrade`,
    /** The same line where the trail has only one honest count — no padded zero (Agents, Plugins). */
    changesUpgradable: (updated: number): string => `Changes detected: ${updated} to upgrade`,
    /** Updates every object the notice counts, behind the page's own confirmation. */
    updateNow: "Update now",
    /** Heading of the confirmation's list of exactly what the batch would write to. */
    willTouch: "This will touch:",
    /** Bulk kernel update confirmation; the body reuses agent.kernelUpdateConfirmBody verbatim. */
    agentsConfirmTitle: (n: number): string => `Update the kernel of ${n} agent(s)`,
    /** Bulk plugin update confirmation. Same warning as the per-plugin confirm, with no single subject. */
    pluginsConfirmTitle: (n: number): string => `Update ${n} plugin(s)`,
    pluginsConfirmBody:
      "Updating reinstalls the library copy over each agent's installed skill and hook files — any local edits are lost. Export a backup first if you need them.",
    /** Bulk preset sync confirmation; the body reuses models.syncCatalogHint verbatim. */
    modelsConfirmTitle: (n: number): string => `Sync ${n} preset model(s)`,
    /** Every target of the batch was written. Counted in agents: both pages that use this
     * send one request per agent, and the partial-failure line below names agents too. */
    bulkDone: (ok: number): string => `${ok} agent${ok === 1 ? "" : "s"} updated`,
    /** Some targets were written and some were not — the failed ones are named, never just counted. */
    bulkPartial: (ok: number, failed: string): string =>
      `${ok} agent${ok === 1 ? "" : "s"} updated; these did not: ${failed}`,
    /** Above the list when the Agent list could not be re-read after a batch update (bulk-reload-refusal.ts). */
    listRefreshFailed: (reason: string): string =>
      `After the batch update, the Agent list could not be refreshed; the page still shows the list from before: ${reason}`,
    /** Separator between named targets in the two strings above. */
    listSeparator: ", ",
  },

  /** Task-completion notifications (window unfocused; opt-in, see lib/notification-pref). */
  notify: {
    taskCompleteTitle: "Task completed",
    /** `session` is the Session title (defaultSessionTitle when unnamed). */
    taskCompleteBody: (session: string): string => `"${session}" has finished — click to view`,
    /** A machine's install/connect job finished: the machine can take a conversation now. */
    machineConnectedTitle: "Remote machine connected",
    machineConnectedBody: (alias: string): string =>
      `"${alias}" is installed and connected — you can start a conversation`,
    /** To-do completion (its own switch; see lib/notification-pref `TODO_NOTIFICATIONS_KEY`). */
    todoDoneTitle: "To-do completed",
    todoDoneBody: (text: string): string => `"${text}" is done`,
    todoDoneToast: (text: string): string => `To-do completed: ${text}`,
  },

  /**
   * The desktop pet (its own window at /pet; the desktop app only). Its bubble and the panel
   * behind it are the whole surface, and they answer the three questions a person asks while
   * they are looking at the desktop rather than at the app: did anything need me, how much
   * model credit is left, and is there a new build.
   */
  pet: {
    /** The pet's tooltip and accessible name: it reacts to a click and answers a right-click. */
    open: "Click to say hello; right-click for the menu",
    /** The panel's footer action, which writes the same preference the Appearance switch does. */
    hide: "Hide the pet",
    /** The sizes the Appearance row offers, by name (features/pet/pet-size.ts). */
    sizeNames: { small: "Small", medium: "Medium", large: "Large" },
    refresh: "Refresh",
    balance: "Model balance",
    /** No balance is pinned to the account (see features/models/balance.ts). */
    balanceMissing: "Nothing pinned yet: pin a group's balance from the Models page.",
    /** The balance route is the shell's server's; a plain browser tab cannot read it. */
    balanceUnavailable: "The balance is available in the desktop app only.",
    update: "Client update",
    updateChecking: "Checking for a new version…",
    updateIdle: "No check has run yet.",
    /** `version` is the installed shell version. */
    updateUpToDate: (version: string): string => `Up to date (${version})`,
    /** `version` is the newer release. */
    updateAvailable: (version: string): string => `Version ${version} is available`,
    updateDownloading: (percent: number): string => `Downloading the new version — ${percent}%`,
    updateDownloaded: (version: string): string =>
      `Version ${version} is ready — restart to install it`,
    updateUnsupported: "This installation is updated by the system or by the dev workflow.",
    updateError: (message: string): string => `The update check failed: ${message}`,
    updateUnavailable: "Client updates are visible in the desktop app only.",
    download: "Download",
    install: "Restart and install",
    check: "Check for updates",
    notices: "Notices",
    noNotices: "Nothing new right now.",
    /** `name` is the schedule's name. */
    scheduleFired: (name: string): string => `Schedule "${name}" fired`,
    /** `count` is how many tool calls are waiting for a person (see session_approvals). */
    approvalsWaiting: (count: number): string =>
      count === 1
        ? "A tool call is waiting for your approval"
        : `${count} tool calls are waiting for your approval`,
    budgetWarned: "An employee is close to their budget",
    budgetPaused: "An employee was paused on budget",
    /**
     * The call (real-time voice). The panel row starts one; the stage replaces the whole window
     * while one is open, which is also when the shell grows that window.
     */
    callRow: "Voice call",
    /** The panel row's action, and the stage's heading. */
    callOpen: "Call",
    /** The panel row's own line when a call is possible. */
    callReady: "Press Call and talk into the microphone.",
    /** The stage's one word about the call, per state. */
    callIdle: "Not started",
    callConnecting: "Connecting…",
    callListening: "Listening",
    callThinking: "Thinking…",
    callSpeaking: "Speaking…",
    callEnded: "Call ended",
    callEmpty: "Say something into the microphone.",
    /** The two speakers, as each bubble names its own for a screen reader. */
    callYou: "You",
    callPet: "Adelie",
    /** Appended to a reply that was talked over, so the turn reads as half a sentence. */
    callInterrupted: "(interrupted)",
    callHangUp: "Hang up",
    /** The stage's exit once the call is over — the same button slot, a different act. */
    callClose: "Close",
    callMute: "Mute",
    callUnmute: "Unmute",
    /** Fold the stage to a bar (and back) without ending the call. */
    callCollapse: "Collapse the call",
    callExpand: "Expand the call",
    /** The tool the pet is running on this machine, by its own name. */
    callToolRunning: (name: string): string => `Running ${name}…`,
    /** The call button where no key is stored — the admin has one place to fix it, and it is named. */
    callNotConfigured:
      "Real-time voice is not configured yet: ask an admin to fill in the key under Settings › Speech & translation.",
    /**
     * The ways a call fails, in this dictionary rather than in the transport or the relay: those
     * deal in codes, and a sentence belongs to the reader's language.
     */
    callConnectFailed: "Could not reach the speech service. Check the network.",
    callClosed: "The server closed the connection.",
    callServiceError: "The speech service reported an error.",
    callServiceFailed: "The speech service connection failed.",
    /** The provider hangs up on its own after a long silent spell; that is not a fault to report. */
    callIdleClosed: "The call ended on its own after a long quiet spell.",
    callUnreachable: "Could not reach the speech service.",
    /** `detail` is what the provider answered — an HTTP status, or its own words for the refusal. */
    callRejected: (detail: string): string =>
      detail === ""
        ? "The speech service refused the connection."
        : `The speech service refused the connection (${detail}).`,
    callNoMic: "No microphone access — you can listen but not speak.",
    /**
     * The pet's right-click menu (features/pet/anim/menu.tsx). The groups — the action list and
     * the four corners — are the manifest's clip names and these four names.
     */
    menuOpen: "Open Adelie",
    menuCall: "Start a call",
    menuPanel: "Show status",
    menuChatter: "Say something",
    menuSleep: "Take a nap",
    menuWake: "Wake it up",
    menuActions: "Do a trick",
    menuCorner: "Move to",
    menuHome: "Back to its corner",
    menuReload: "Reload",
    menuHide: "Hide the pet",
    /** The hint on a menu row that exists but cannot be chosen right now. */
    menuDisabled: "—",
    cornerTopLeft: "Top left",
    cornerTopRight: "Top right",
    cornerBottomLeft: "Bottom left",
    cornerBottomRight: "Bottom right",
    /** What the pet says when clicked. Short, because it is a speech bubble. */
    chatterLines: [
      "Let's get some work done today.",
      "I took a nap just now. Don't tell anyone.",
      "Want me to check your balance?",
      "Just call my name if you need me.",
      "The desktop is a mess. I'm not tidying it.",
      "I learned a new trick.",
      "Take a break if you're tired.",
    ],
  },

  common: {
    save: "Save",
    cancel: "Cancel",
    close: "Close",
    create: "Create",
    delete: "Delete",
    edit: "Edit",
    settings: "Settings",
    confirm: "Confirm",
    /** Sole button of a dialog that only informs: it has nothing to confirm or cancel, so the label acknowledges rather than agrees (and does not repeat the header X's "close"). */
    gotIt: "Got it",
    loading: "Loading…",
    saved: "Saved",
    saving: "Saving…",
    /** Clicking save with nothing changed: an info toast instead of a silent no-op. */
    noChangesToSave: "No changes to save",
    /** Confirm-before-save dialog shared by the settings forms (writes go to server-side config files). */
    confirmSaveTitle: "Save changes",
    confirmSaveBody:
      "Save these changes? They will be written to the configuration files on the server.",
    none: "(none)",
    retry: "Retry",
    unknownError: "Request failed, please try again later",
    /**
     * Lead-in for a write the server refused, in the card that asked for it: the reason is the
     * server's own sentence, so the card has to say what that sentence is about.
     */
    refused: (reason: string) => `Refused: ${reason}`,
    requiredField: "This field is required",
    /** A menu row that copies what it acts on (the conversation's selection menu); the confirmation is `copied`. */
    copy: "Copy",
    copied: "Copied",
    /** Accessible name of the circled "?" that discloses a section or field explanation. */
    moreInfo: "More info",
    /** The same, named for what it explains — so the trigger never repeats the heading it sits in. */
    moreInfoAbout: (subject: string) => `More info: ${subject}`,
    /** The toast stack's name as a live region (the shared UI package's `Toaster`). */
    notifications: "Notifications",
    /** Read after a toast's text: pressing the toast dismisses it. */
    dismiss: "Dismiss",
    /** A pager's two steps, as their names and tooltips (the shared UI package's `Pager`). */
    previousPage: "Previous page",
    nextPage: "Next page",
    /** The shared UI package's `Lightbox`: stepping through one batch of pictures. */
    previousImage: "Previous image",
    nextImage: "Next image",
    name: "Name",
    username: "Username",
    role: "Role",
    actions: "Actions",
    created: "Created",
    cost: "Cost",
    time: "Time",
  },

  /**
   * The id field every create dialog with a semantic id wears (features/semantic-id): a Project's,
   * an Agent's, a Benchmark's, an organization's and a channel's.
   */
  semanticId: {
    /**
     * The id field's generate button — its label says who proposes the id, its tooltip says
     * what the proposal is derived from — and the clause the hint appends for it. The clause
     * carries its own leading separator: what joins two clauses is punctuation, and
     * punctuation belongs to the language.
     */
    generateIdLabel: "Generate with AI",
    generateId: "Generate an id from the name",
    idGenerateHint: "; you can also generate one from the display name",
    /** What the field says about the id a proposal just filled in (see id-suggest-notice.ts). */
    idSuggest: {
      /** Under an id transliterated from the name: quiet, because nothing went wrong. */
      fromName: "Transliterated from the name",
      /** Under a placeholder id: it names nothing, so it says why and asks for a real name. */
      placeholder: (reason: string): string =>
        `The model gave no usable id (${reason}); a placeholder was filled in — please change it to something meaningful`,
      /** Why the proposal fell through, keyed by the server's reason code. */
      reasons: {
        no_free_model: "this Project has no free ($0-priced) model to ask",
        model_failed: "every free model request failed",
        unusable_answer: "the model's answer was unusable",
        no_ascii: "the name carries no ASCII to transliterate",
      },
      /** A reason a newer server named and this build does not know. */
      reasonUnknown: "reason unknown",
    },
  },

  auth: {
    usernameHint:
      "2–32 chars: starts with a lowercase letter; lowercase letters, digits and underscores only",
    password: "Password",
    passwordHint: "At least 8 characters",
    showPassword: "Show password",
    hidePassword: "Hide password",
    login: "Sign in",
    logout: "Sign out",
    /** The sign-out confirmation: dialog name and body. */
    logoutConfirmTitle: "Sign out?",
    logoutConfirmBody:
      "This ends your session here and returns to the login page. Running conversations keep going on the server.",
    admin: "Admin",
    defaultAdminNote:
      "First run: the server prints a first-login link in its startup output — open it to claim the built-in admin “admin” and set a password. No initial password exists to type here",
    /** Login footer line 2: the offline rescue for a forgotten admin password (other users ask the admin instead). */
    forgotAdminNote:
      "Forgot the admin password? Stop the server and run penguin server reset-admin-password; its next start prints a new first-login link — open it to set a new password",
    /** Dialog raised over the login form when the server refused a sign-in link (spent, expired, or never valid). */
    claimFailedTitle: "Sign-in link no longer works",
    /** Desktop deployment: the shell mints a fresh link every time it starts, so restarting it is the way back in. */
    claimFailedDesktop:
      "This one-time sign-in link has already been used or has expired. Restart the Adelie desktop app to get a fresh link and be signed in automatically, or sign in with your username and password below.",
    /** Everywhere else: nobody at this browser can mint a link, so the way in is the form below or whoever runs the server. */
    claimFailedServer:
      "The first-login link stops working once the server has a password, and a restart replaces it with a new one. Sign in with your username and password below, or ask your administrator for a new sign-in link.",
  },

  /**
   * The Profile page of Settings, and the avatar/nickname it writes. Visible in every
   * session, the desktop shell's own window included: a profile needs no password to change.
   */
  profile: {
    /** Avatar row: its label, and the two actions beside the preview. */
    avatar: "Avatar",
    /** Disclosed by the "?" beside that label: when a picked image takes effect. */
    avatarInfo:
      "A picture takes effect as soon as you choose it — there is no separate Save for it. The nickname beside it is typed text, so it keeps a Save of its own.",
    changeAvatar: "Change avatar",
    /**
     * Shared label of the two buttons that put a field back to what an account with nothing set
     * shows: the letter tile for the avatar, the username for the nickname. Neither deletes
     * anything the app cannot draw again, which is why it does not say "remove".
     */
    restoreDefault: "Restore default",
    /** The same, named for what it restores: two of these sit on one page. */
    restoreDefaultOf: (subject: string) => `Restore default: ${subject}`,
    /** The picked image could not be brought under the size limit even as JPEG. */
    avatarTooLarge: "That image is too large. Please pick a smaller one.",
    /** The picked file could not be decoded as an image at all. */
    avatarUnreadable: "That image could not be read. Please pick another file.",
    /** Nickname row: the field, and the shape rule that stays on screen while typing. */
    displayName: "Nickname",
    displayNameHint: "1–32 characters; leave blank to clear",
    displayNamePlaceholder: "Blank shows the username",
  },

  account: {
    changePassword: "Change password",
    oldPassword: "Current password",
    oldPasswordHint:
      "The password this account currently signs in with — checked before the new one takes effect",
    newPassword: "New password",
    confirmPassword: "Confirm new password",
    passwordMismatch: "New passwords do not match",
    initialPasswordBanner: "This account is using its initial password. Please change it soon.",
    changeNow: "Change now",
    /** The chat page's 待做 card: this Session's own to-do list (TODO.json in its scratchpad). */
    todos: {
      title: "To do",
      empty: "Nothing on this conversation's list yet",
      count: (left: number, total: number): string => `${left}/${total}`,
      addPlaceholder: "Add a to-do…",
      markDone: "Mark as done",
      markUndone: "Mark as not done",
      remove: "Remove this entry",
      expand: "Show the to-do list",
      collapse: "Hide the to-do list",
      failed: "That change was not saved and has been put back",
      readFailed: "This conversation's to-do list could not be read",
      retry: "Try again",
      priorityHigh: "High",
      priorityNormal: "Normal",
      priorityLow: "Low",
      priorityCycle: "Change priority",
      priorityLabel: (label: string): string => `Priority: ${label}`,
      addedAt: (time: string): string => `Added ${time}`,
      doneAt: (time: string): string => `Done ${time}`,
    },
    /**
     * The user-level vault dialog (the account menu's "User secrets" row): this account's own
     * key-value table, stored outside every Project. The copy explains what the table is and,
     * just as important, that it reaches no agent on its own — assigning to an agent is a
     * separate step taken from the dialog itself.
     */
    userVault: {
      title: "User secrets",
      desc: 'Your own global secrets (stored in the users directory of the data root). They belong to no Project, and they can be added one at a time, pasted in as one JSON object, and each can carry a note. Nothing here reaches an agent by itself — tick the ones you want and click "Assign to agent" to copy their values to the chosen agent (a same-named key is overwritten; a later change here needs another assign).',
      add: "Add",
      addTitle: "Add global secret",
      import: "Import JSON",
      importTitle: "Import JSON",
      importHint:
        'Paste a whole JSON object, e.g. {"OPENAI_API_KEY": "sk-…"}. The import merges into the stored secrets: a same-named key is overwritten, the rest stay; one invalid entry fails the whole import and is named.',
      importPlaceholder: '{\n  "OPENAI_API_KEY": "sk-…",\n  "GITHUB_TOKEN": "ghp_…"\n}',
      importSubmit: "Import",
      jsonLabel: "JSON object",
      empty: "No global secrets yet",
      remove: "Remove",
      deleteTitle: "Delete global secret",
      deleteConfirm: (key: string): string =>
        `Delete the global secret "${key}"? Its value cannot be recovered.`,
      overwriteTitle: "Overwrite existing global secret",
      overwriteConfirm: (key: string): string =>
        `"${key}" already exists — saving will overwrite its value, which cannot be recovered.`,
      noteColumn: "Note",
      noteEdit: "Note",
      noteTitle: (key: string): string => `Edit note · ${key}`,
      noteLabel: "Note",
      notePlaceholder: "e.g. translation service, expires end of year",
      noteHint:
        "Only you can see this note; it never enters any agent or model context. Save it empty to clear it.",
      addNoteHint: "Left empty, a new key gets no note and an overwritten key keeps its old note.",
      selectAll: "Select all",
      selected: (n: number): string => `${n} selected`,
      assign: {
        open: "Assign to agent",
        title: "Assign user secrets",
        hint: "Copies the values of the ticked secrets into the target agent once: a same-named key overwrites the agent's own value and the other entries stay; a later change here needs another assign to reach it.",
        confirm: "Assign",
        done: (n: number): string => `Assigned ${n} to the agent`,
        projectLabel: "Target project",
        agentLabel: "Target agent",
        pickProject: "Choose a project",
        pickAgent: "Choose an agent",
        noProject: "No project you can manage — only a project owner can write an agent's secrets.",
        noAgent: "This project has no agents yet.",
        selectedKeys: (n: number): string => `Assigning these ${n}:`,
      },
    },
    /**
     * The account menu's live block: which conversations are running at this very moment. The
     * rows sit above the account's own rows (they change without anyone pressing anything), and
     * the empty line matters — "nothing is running" is an answer, not a gap.
     */
    running: {
      title: "Running now",
      empty: "No conversation is running",
      untitled: "Untitled conversation",
    },
    /**
     * The account menu's run record: usage by day, each day split by Session.
     */
    sessionLog: {
      row: "Session run log",
      title: "Session run log",
      desc: "Usage for the last few days — one row per day, and expanding it shows the Tokens, cost and Requests of each conversation.",
      today: "Today",
      yesterday: "Yesterday",
      range: (days: number): string => `Last ${days} days`,
      tokens: "Tokens",
      cost: "Cost",
      requests: "Requests",
      sessions: (n: number): string => (n === 1 ? "1 conversation" : `${n} conversations`),
      emptyDay: "No usage recorded on this day",
      empty: "No usage recorded recently",
      loadFailed: (reason: string): string => `Could not load: ${reason}`,
      unknownSession: "Deleted conversation",
      unpriced: "unpriced",
    },
    /**
     * The admin notices (the account menu's Notices row and the inbox behind it). A notice is
     * stored, so the copy says what a reader gets: the admin's words, sent to everyone or to this
     * account alone, marked unread until read.
     */
    notifications: {
      row: "Notices",
      title: "Notices",
      desc: "Notices from the admin — those sent to everyone and those sent to you alone. Unread ones are marked; read them one by one or all at once.",
      empty: "No notices yet",
      global: "Everyone",
      direct: "Just you",
      from: (user: string): string => `From ${user}`,
      markRead: "Mark read",
      markAllRead: "Mark all read",
      loadFailed: (reason: string): string => `Could not load: ${reason}`,
      /** The admin's way into composing notices, inside this same dialog. */
      manage: "Manage notices",
      manageTitle: "Notice management",
      backToInbox: "Back to inbox",
    },
  },

  /**
   * The sidebar's feedback entry and the dialog behind it. The words are the user's own — the
   * dialog promises only where they go, which is the operator's queue, so a note left here is
   * read and acted on rather than merely archived.
   */
  feedback: {
    title: "Feedback",
    intro:
      "Say what you want changed, what went wrong, or anything else. It lands straight in this machine's feedback queue.",
    titleLabel: "One-line title",
    titlePlaceholder: "e.g. the sidebar text is too small",
    detailLabel: "Details",
    detailPlaceholder: "Where you were and what you expected helps — a paragraph is plenty.",
    submit: "Send",
    submitted: "Sent — thank you",
    submittedWithId: (id: string): string => `Sent (${id}) — thank you`,
    titleRequired: "A title is required",
    sendFailed: "Sending failed — try again in a moment",
    /** Shown when the server has nowhere to send to — names the switch, so the operator can act on it. */
    notConfigured:
      "This machine has no feedback endpoint configured (ADELIE_FEEDBACK_URL), so nothing can be sent from here yet.",
  },

  admin: {
    users: "Users",
    roleAdmin: "Admin",
    roleUser: "User",
    createUser: "Add user",
    /** The three read-only columns the user table gained: when the account last signed in, which conversation it touched last, and what its Projects have cost. */
    lastLogin: "Last sign-in",
    /** Never signed in: the account exists (an admin created it) but has not been used. */
    lastLoginNever: "Never",
    lastSession: "Last session",
    /** The session column's tooltip: whose Sessions are counted and which one wins. */
    lastSessionHint:
      "The most recently active Session across every Project this account owns (subagent and archived Sessions included); only the time shows until the Session has a title.",
    totalCost: "Total cost",
    /** The cost column's tooltip: what the figure counts, and what an "≥" in front of it means. */
    costHint:
      "Every Project this account owns, all of its usage priced at today's rates. A leading ≥ means some of that usage ran on a model with no price, so the figure is a lower bound.",
    initialPassword: "Initial password",
    initialPasswordFlag: "initial password",
    defaultProjectNote: (id: string): string => `A default Project will be created: ${id}`,
    resetPassword: "Reset password",
    resetPasswordTitle: (u: string): string => `Reset password for ${u}`,
    resetPasswordNote:
      "All sign-in sessions of this user will be revoked; they must sign in with the new password",
    deleteUserTitle: (u: string): string => `Delete user ${u}`,
    deleteUserConfirm: (u: string): string =>
      `This deletes user ${u} and every Project they own (including data directories). This cannot be undone.`,
    /**
     * The notices the admin sends (the Settings dialog's Notices page). One compose form on top
     * and the list already sent under it; the length limits come from the server, so the page
     * states the real bounds rather than its own.
     */
    notices: {
      composeTitle: "Send a notice",
      scopeLabel: "Send to",
      scopeGlobal: "Everyone",
      scopeUser: "One account",
      targetUser: "Account",
      targetPlaceholder: "Pick an account",
      titleLabel: "Title",
      bodyLabel: "Body",
      limits: (title: number, body: number): string =>
        `Title up to ${title} characters, body up to ${body}`,
      send: "Send",
      sending: "Sending…",
      titleRequired: "A title is required",
      bodyRequired: "A body is required",
      /** The refusal stays where the send was asked for; the list below is unchanged. */
      sendFailed: (reason: string): string => `Could not send: ${reason}`,
      historyTitle: "Sent",
      empty: "No notices sent yet",
      colTitle: "Title",
      colAudience: "Audience",
      colSentAt: "Sent at",
      colRead: "Read",
      readCount: (read: number, total: number): string => `${read}/${total}`,
      delete: "Withdraw",
      deleteTitle: (title: string): string => `Withdraw "${title}"`,
      deleteConfirm:
        "Withdrawing removes this notice from every recipient's inbox. This cannot be undone.",
      loadFailed: (reason: string): string => `Could not load: ${reason}`,
    },
  },

  project: {
    switcher: "Project",
    create: "New Project",
    createTitle: "New Project",
    id: "Project id",
    idHint:
      "2–64 chars: starts with a lowercase letter; lowercase letters, digits and underscores only; cannot be changed later",
    idPrefixHint:
      "The id is prefixed with your username and a hyphen; append lowercase letters, digits or underscores; cannot be changed later",
    displayName: "Display name",
    /** Create dialog only: leaving the name empty falls back to the id. In Project settings the saved name cannot be blanked. */
    displayNameHint: "Leave empty to use the Project id as the name",
    settings: "Project settings",
    settingsTitle: "Project settings",
    members: "Members",
    addMember: "Add member",
    removeMember: "Remove",
    /**
     * A member write this page was refused (member-write-refusal.ts), drawn above the table that
     * asked: the account it was about, and the fact that the list below is still the old one.
     */
    memberAddRefused: (userId: string, reason: string): string =>
      `Could not add "${userId}" as a member; the list below is unchanged: ${reason}`,
    memberRemoveRefused: (userId: string, reason: string): string =>
      `Could not remove "${userId}" from the members; the list below is unchanged: ${reason}`,
    /** New-chat defaults section (Project settings): prefill for every new chat. */
    chatDefaultsTitle: "New chat defaults",
    chatDefaultsHint:
      "Prefilled defaults for every new chat: agent, working directory, approval mode, thinking level and default model.",
    chatDefaultsAgent: "Agent",
    chatDefaultsNotSet: "Not set",
    chatDefaultsApprovalNotSet: "Not set (defaults to allow all)",
    chatDefaultsThinkingNotSet: "Not set (follow the agent's config)",
    /** The model default is single-sourced with the Models page (the same default_model); this is just another entry point. */
    chatDefaultsModelHint: "Same default model as the Models page",
    /**
     * A Save this section was refused (chat-defaults-save-refusal.ts), drawn under the controls
     * that asked: one Save writes the block AND the default model, so the sentence has to say
     * which half the Project now holds.
     */
    chatDefaultsRefused: (reason: string): string =>
      `Could not save the new-chat defaults; the Project still holds the old ones: ${reason}`,
    chatDefaultsModelRefused: (reason: string): string =>
      `Could not change the default model; the Project still holds the old one: ${reason}`,
    chatDefaultsModelRefusedAfterSave: (reason: string): string =>
      `The new-chat defaults were saved, but the default model could not be changed (the Project still holds the old one): ${reason}`,
    /** Settings dialog tab rail. */
    settingsTabGeneral: "General",
    settingsTabMembers: "Members",
    settingsTabDefaults: "Defaults",
    settingsTabSecurity: "Security policy",
    projectIdLabel: "Project ID",
    deleteProjectDesc: "The project directory is removed recursively and cannot be recovered.",
    /** Security-policy page (Project settings): disclosed by the "?" beside the tab heading. */
    commandPolicyInfo:
      "The command text is normalized for whitespace and quoting, then matched against each enabled rule's regular expression; a hit is refused outright whatever the approval mode allows. It is an accident guardrail: a command assembled at run time is not covered.",
    commandPolicyEnable: "Enable policy",
    commandPolicyEnableDesc: "When off, no rule blocks anything.",
    commandPolicyRules: "Rules",
    commandPolicyRestore: "Restore defaults",
    commandPolicyAddRule: "Add rule",
    commandPolicyEditRule: "Edit",
    commandPolicyApplyRule: "Apply",
    commandPolicyEmpty: "No rules.",
    commandPolicyOn: "Enabled",
    commandPolicyOff: "Disabled",
    commandPolicyRuleName: "Name",
    commandPolicyRulePattern: "Regular expression",
    commandPolicyRuleDesc: "Description",
    commandPolicyInvalidPattern: "Invalid regular expression",
    /**
     * The route's ceiling on the rule list (command-policy-rule-limit.ts), shown on the count row
     * once the buffered list reaches it: the Add button next to it goes inert at the same moment.
     */
    commandPolicyRuleLimit: (limit: number): string =>
      `This list is at its ${limit}-rule limit — delete one to add another.`,
    /**
     * One rule field's own ceiling (command-policy-rule-limit.ts), shown under the field once its
     * value reaches it: the input stops taking text there, so a longer paste was cut silently —
     * what the field holds is what gets saved.
     */
    commandPolicyFieldLimit: (limit: number): string =>
      `This field stops at ${limit} characters — anything past that was not written in, so check it is still complete.`,
    /**
     * A Save this page was refused (command-policy-save-refusal.ts), drawn above the Save button
     * that asked: one Save writes the switch and the whole rule list, so the sentence says which
     * policy the engine is still running — the controls above show the buffered draft.
     */
    commandPolicyRefused: (reason: string): string =>
      `Could not save the command policy — the Project still holds the last one it saved: ${reason}`,
    commandPolicyRefusedStillOn: (reason: string): string =>
      `Could not save the command policy — command blocking is still ON, with the rules from the last save: ${reason}`,
    commandPolicyRefusedStillOff: (reason: string): string =>
      `Could not save the command policy — command blocking is still OFF, with the rules from the last save: ${reason}`,
    deleteProject: "Delete Project",
    deleteConfirm:
      "Delete this Project? Its directory will be removed recursively and cannot be recovered.",
    deleteLastForbidden:
      "This is the last Project on this account; create another Project before deleting it",
    deleteDefaultForbidden:
      "default_project is shared with the CLI and cannot be deleted from the web",
    noCredentialTitle: "No model credential configured",
    noCredentialBody:
      "The default model of this Project has no API key yet. Configure it on the Models page before chatting.",
    goToModels: "Go to Models",
    later: "Later",
  },

  /** The "Create with AI" kit (features/ai-create): the pair of create buttons, the prompt panel and the bridge into a new conversation with the Project's default agent. */
  aiCreate: {
    withAi: "Create with AI",
    manual: "Create manually",
    editInChat: "Edit in a new conversation",
    copyPrompt: "Copy prompt",
    examplesTitle: "Try an example",
    fullPrompt: "Full prompt",
    /** Who does the work, and where: the panel's lead line. */
    byAgent: (name: string): string => `Done by ${name} in a new conversation`,
    chooseAgent: "Agent that does the work",
    placeholder: "Describe what you want — the more specific, the better",
    /** Accessible name of the prompt box (it has no visible label). */
    promptLabel: "Prompt",
    noAgent: "This Project has no agent yet",
  },

  agent: {
    savedTakesEffect:
      "Saved. New conversations pick it up right away; running ones after their next compaction.",
    savedTakesEffectNow: "Saved. It takes effect immediately, including running conversations.",
    /**
     * A feature's enable switch that the server refused (feature-switch-refusal.ts), drawn under
     * the card that holds it: which way the switch was asked to move — it never moved, the
     * position on screen is the server's — and the reason, as the server gave it.
     */
    switchOnRefused: (noun: string, reason: string): string =>
      `Turning the ${noun} switch on was refused: ${reason}`,
    switchOffRefused: (noun: string, reason: string): string =>
      `Turning the ${noun} switch off was refused: ${reason}`,
    /**
     * A placeholder the server refused to write into the prompt template
     * (placeholder-insert-refusal.ts), drawn under the strip that asked: which placeholder and the
     * reason, as the server gave it. The second verb is for a legacy template, whose button
     * migrates the old hardcoded section instead of inserting.
     */
    placeholderInsertRefused: (token: string, reason: string): string =>
      `Inserting the ${token} placeholder was refused: ${reason}`,
    placeholderMigrateRefused: (token: string, reason: string): string =>
      `Migrating to the ${token} placeholder was refused: ${reason}`,
    takesEffectSuffix:
      " — new conversations pick it up right away, running ones after their next compaction",
    listTitle: "Agents",
    searchPlaceholder: "Search agents: id / name / description",
    searchEmpty: "No agent matches that.",
    create: "Create agent",
    createTitle: "Create agent",
    id: "Agent id",
    idHint:
      "2–64 chars: starts with a lowercase letter; lowercase letters, digits and underscores only; cannot be changed later",
    /** The id field's generation clause: the create dialog's name field is labelled Name, not display name. */
    idGenerateHint: "; you can also generate one from the name",
    nameHint: "Leave empty to use the agent id as the name",
    description: "Description",
    createPlugins: "Plugins",
    createPluginsPlaceholder: "No plugins selected",
    createPluginsPicked: (n: number): string => `${n} plugin${n === 1 ? "" : "s"} selected`,
    createPluginsHint:
      "Installed into the agent at creation (skills and hook packages); add or remove them later in its Skills and Hooks tabs.",
    createPluginsEmpty: "The plugin library has nothing to install.",
    /** The directory-skills picker's trigger (the field's own label is createDirSkills). */
    createSkillsPlaceholder: "No skills selected",
    createSkillsPicked: (n: number): string => `${n} skill${n === 1 ? "" : "s"} selected`,
    createDirSkills: "Import Skills from a project directory",
    createDirSkillsPick: "No directory selected",
    createDirSkillsHint:
      "Pick a project directory to read the Skills under its .agents/skills and .claude/skills",
    createDirSkillsEmpty: "This directory carries no installable Skills",
    createDirSkillsFound: (n: number): string =>
      `${n} skill${n === 1 ? "" : "s"} found in this directory`,
    createDirSkillsClear: "Don't import from a directory",
    createSnapshot: "Initialize from a snapshot",
    createSnapshotPick: "Choose a snapshot package",
    createSnapshotHint:
      "Pick an exported Agent State snapshot package (.tar.gz) to start the new agent from its state; name and description left empty keep the package's values.",
    createSnapshotSkillsOff:
      "The snapshot package carries its own skills and hooks, so plugin seeding is unavailable.",
    createSnapshotClear: "Remove the selected package",
    aiCreateTitle: "Create an agent with AI",
    aiCreateIntro:
      "Describe what the agent does, for whom, and what it produces; the agent doing the work uses the agent-initialization skill to create it in the current Project.",
    aiCreatePlaceholder: "e.g. Create an agent that turns my meeting recordings into to-do lists…",
    aiExamples: [
      {
        key: "jotting",
        label: "Jotting agent",
        description: "Fragments of thought filed into a Markdown file system",
        prompt:
          "Create a jotting agent: I will keep sending it fragments of thoughts and half-sentences, and it organizes them into a Markdown file system in the Workspace (one file per topic, an index file it maintains, duplicates merged, a timeline kept), replying after each message with where it filed the content.",
      },
      {
        key: "finance",
        label: "Financial Copilot",
        description: "Fundamentals and valuation from filings, quotes and news",
        prompt:
          "Create a financial Copilot agent: it reads the filings, market data and news links I give it, does fundamental and valuation analysis, presents conclusions as tables and bullet points, flags uncertainty and cites data sources, and never gives direct buy or sell advice.",
      },
      {
        key: "rag",
        label: "Document RAG agent",
        description: "Indexes docs/ first, then answers with citations",
        prompt:
          "Create a document Q&A agent: I will put material into the Workspace's docs/ directory; it first builds an index (a summary per file and section), cites the specific file and passage in every answer, and says plainly that it does not know when the material gives no basis for an answer.",
      },
      {
        key: "research",
        label: "Deep research report agent",
        description: "Outline, multi-round search, cross-checked, a cited report",
        prompt:
          "Create a deep research report agent: given a topic, it first drafts a research outline, then searches and reads sources over several rounds and cross-checks the facts, and finally writes a Markdown report in the Workspace with a table of contents, citations and appendices.",
      },
      {
        key: "report-writer",
        label: "Report-writing agent",
        description: "Structured reports from loose material; id report-writer",
        prompt:
          "Create a report-writing agent with the agent id report-writer: it turns loose material into structured business or technical reports (summary, background, analysis, conclusions and recommendations), produces Markdown files, and attaches a writing checklist.",
      },
    ],
    aiCreateTail: [
      "Use the agent-initialization skill to create a new agent in the current Project from the description above:",
      "- Use the agent id given above if there is one; otherwise pick a short semantic id (starting with a lowercase letter; letters, digits, underscores or hyphens). If the target directory already exists, stop and tell me instead of overwriting it.",
      "- Start from default_agent's system_config.yaml, set its name, description and version, and write the role and rules into its agent_state/AGENTS.md.",
      "- Copy only the skills it really needs from the plugin library (the skill directories default_agent carries); do not over-equip it.",
      "- Do not touch any other agent; run the skill's validation when done.",
      "Finish by telling me the new agent's id, the skills you installed, and how to start a conversation with it (the New chat button on its card on the Agents page).",
    ].join("\n"),
    firstAgentTitle: "No agent of your own yet",
    firstAgentDesc: "Describe the agent you want and let AI create it — or set one up manually.",
    sessionCount: (n: number): string => `${n} session${n === 1 ? "" : "s"}`,
    toolCount: (n: number): string => `${n} tool${n === 1 ? "" : "s"}`,
    vaultKeyCount: (n: number): string => `${n} vault key${n === 1 ? "" : "s"}`,
    scheduleCount: (n: number): string => `${n} scheduled task${n === 1 ? "" : "s"}`,
    memoryCount: (n: number): string => (n === 1 ? "1 memory" : `${n} memories`),
    updatedAt: "Last modified",
    activity: (days: number): string => `${days}-day session activity`,
    settings: "Agent settings",
    backToList: "Back to Agents",
    tabOverview: "Overview",
    tabPrompt: "System Prompt",
    tabMemory: "Memory",
    tabRuntime: "Runtime",
    tabTools: "Tools",
    tabSkills: "Skills",
    tabHooks: "Hooks",
    tabVault: "Vault",
    tabSchedules: "Schedules",
    tabApi: "API",
    stateDir: "State path",
    copyStateDir: "Copy State path",
    agentsMd: "AGENTS.md",
    systemPrompt: "system_prompt template",
    placeholdersTitle: "Available placeholders (click to insert)",
    insertPlaceholder: "Insert at the system_prompt cursor",
    /** Order must match the default system prompt (core default-config.ts DEFAULT_SYSTEM_PROMPT). Inner tokens ({{VAULT_KEYS}} etc.) live in each feature tab's promptPlaceholders instead. */
    placeholders: [
      ["{{AGENTS_MD}}", "Injects the AGENTS.md content"],
      [
        "{{VAULT}}",
        "Injects the vault block (vault.prompt with the key-name list); empty when its toggle is off",
      ],
      [
        "{{SKILLS}}",
        "Injects the skills block (skills.prompt with installed-skill metadata); empty when its toggle is off",
      ],
      [
        "{{MEMORY}}",
        "Injects the memory block: memory.prompt plus memory.workspace_prompt (persistent workspaces only); empty when memory is off",
      ],
      [
        "{{SCHEDULES}}",
        "Injects the scheduled-tasks block (schedules.prompt with the task-name roster); empty when its toggle is off",
      ],
      ["{{PLATFORM}}", "Runtime platform"],
      ["{{OS_VERSION}}", "Operating system version"],
      ["{{SHELL}}", "Shell used to run commands"],
      ["{{DATE}}", "Current date"],
      [
        "{{PROJECT_DIR}}",
        "Adelie app data root — all agents' data and project-level data; not the task working directory",
      ],
      ["{{AGENT_ID}}", "Current agent id"],
      ["{{CWD}}", "Absolute Workspace path"],
      ["{{PROVIDER}}", "Model provider group"],
      ["{{MODEL_ID}}", "Upstream model id"],
      ["{{SESSION_ID}}", "Current Session id"],
    ] as ReadonlyArray<readonly [string, string]>,
    maxTurns: "max_turns (max turns per Task, -1 = unlimited)",
    maxTokens: "model.max_tokens",
    thinkingLevel: "model.thinking_level",
    thinkingLevelOptions: [
      ["", "Send no override — keep whatever is currently configured."],
      ["low", "Enables a lower tier of extended reasoning."],
      [
        "medium",
        "Enables a medium tier of extended reasoning (the default tier for a newly created agent).",
      ],
      ["high", "Enables a higher tier of extended reasoning; slower responses."],
      [
        "xhigh",
        "Enables an extended tier of reasoning beyond high; identical to high on some models.",
      ],
      [
        "max",
        "Enables the deepest tier of extended reasoning; slowest and identical to xhigh on some models.",
      ],
    ] as ReadonlyArray<readonly [string, string]>,
    thinkingLevelNoneKept:
      "Stored legacy tier: new selections no longer offer the off tier (many models cannot disable thinking).",
    timeoutMs: "model.timeoutMs",
    timeoutMsHint: "Idle budget between upstream events, ms — not a cap on the whole request",
    compaction: "Context compaction",
    maxContextLength: "max_context_length",
    maxContextLengthHint: "Context threshold that triggers compaction",
    maxSessionTurns: "max_session_turns",
    maxSessionTurnsHint: "Turn threshold that triggers compaction",
    compactionMode: "mode (compaction strategy)",
    compactionModeOptions: [
      ["", "Send no override — keep whatever is currently configured."],
      [
        "summarize",
        "Summarizes the old context with the model, then continues from that summary in a fresh window (default).",
      ],
      [
        "discard",
        "Drops the old context without summarizing; the next turn starts fresh in a new window.",
      ],
    ] as ReadonlyArray<readonly [string, string]>,
    compactionPrompt: "prompt (summarization prompt)",
    maxTurnsInvalid: "max_turns must be > 0 or -1",
    timeoutInvalid: "timeoutMs must be > 0 or -1",
    toolFieldInvalid: (name: string, field: string) =>
      `${name}: ${field} must be a positive integer or -1`,
    toolPermission: "permission",
    permissionReadLabel: "Read-only",
    permissionReadDescription: "Only reads. Auto-approved when the approval mode is read-only.",
    permissionReadWriteLabel: "Read & write",
    permissionReadWriteDescription:
      "Can modify things. Needs manual confirmation when the approval mode is read-only.",
    toolTimeout: "timeoutMs",
    toolMaxOutput: "maxOutputLength",
    toolCallDescription: "call_description",
    callDescriptionHint:
      "call_description: when on (the default), the tool's schema keeps the optional description argument — a model-written sentence about each call, shown to the user while it runs; when off, the argument is filtered out of the schema at assembly. Only tools whose parameters declare a description property can be toggled.",
    mcpServers: "MCP Servers",
    mcpDesc:
      "Connect external MCP Servers: their tools join this agent's toolset as mcp__<name>__<tool>. Changes in this block save immediately.",
    mcpEmpty: "No MCP Servers configured yet",
    mcpEnabled: "enabled",
    mcpEnableHint: "Turn on: this Server connects again from the next turn on",
    mcpDisableHint:
      "Turn off: the configuration stays, but the Server is no longer connected and its tools leave the tool list",
    mcpAdd: "Add MCP Server",
    mcpEditTitle: "Edit MCP Server",
    mcpRemove: "Remove",
    mcpName: "name",
    mcpNameHint: "Tool-name prefix: mcp__<name>__<tool>; letters, digits, _ and - only",
    mcpTransport: "transport",
    mcpTransportStdio: "Local process: spawns command and talks over stdin/stdout",
    mcpTransportHttp: "Streamable HTTP: the current spec's remote transport",
    mcpTransportSse: "Legacy HTTP+SSE: kept for servers that have not migrated",
    mcpTarget: "command / url",
    mcpCommand: "command",
    mcpArgs: "args",
    mcpArgsHint: "One argument per line",
    mcpEnv: "env",
    mcpEnvHint: "One KEY=value per line; the Agent vault is not injected into MCP Server processes",
    mcpCwd: "cwd",
    mcpCwdHint: "Leave empty to use the Session's Workspace",
    mcpUrl: "url",
    mcpHeaders: "headers",
    mcpHeadersHint: "One Header-Name: value per line (auth headers such as Authorization)",
    mcpPermission: "permission",
    mcpPermissionAuto: "auto",
    mcpPermissionAutoLabel: "Auto (readOnlyHint)",
    mcpPermissionAutoDescription:
      "Each tool gets the level its own readOnlyHint annotation implies: read-only when it declares one, read & write otherwise.",
    mcpPermissionReadDescription:
      "Treat every tool of this server as read-only, whatever it declares. Auto-approved when the approval mode is read-only.",
    mcpPermissionReadWriteDescription:
      "Treat every tool of this server as read & write, whatever it declares. Needs manual confirmation when the approval mode is read-only.",
    mcpPermissionHint:
      "Only the read-only approval mode reads this level; allow-all, deny-all and always-ask ignore it. It never restricts what the server itself can do — marking a server read-only that is not one only drops the confirmation read-only mode would have asked for.",
    mcpConnectTimeout: "connectTimeoutMs",
    mcpBudgetsHint:
      "Leave empty for defaults: connectTimeoutMs is the connect + tool-discovery budget (default 10000); timeoutMs / maxOutputLength bound every tool of this Server.",
    mcpNameInvalid: "Letters, digits, _ and - only, starting with a letter or digit",
    mcpUrlInvalid: "Must be a valid http(s) URL",
    mcpLineInvalid: (line: number): string => `Line ${line} is not valid`,
    mcpNumberInvalid: "Must be an integer > 0",
    mcpDuplicateName: "A server with this name already exists",
    mcpTest: "Test connection",
    mcpTesting: "Testing…",
    mcpTestOk: (toolCount: number, latencyMs?: number): string => {
      const timing = latencyMs !== undefined ? ` (${(latencyMs / 1000).toFixed(1)}s)` : "";
      return toolCount === 0
        ? `Connected, but the server exposes no tools${timing}`
        : `Connected — ${toolCount} tool${toolCount === 1 ? "" : "s"}${timing}`;
    },
    mcpTestFail: (detail: string): string => `Connection failed: ${detail}`,
    mcpTestAllConfirm: (n: number): string =>
      `Connects to ${n === 1 ? "the configured MCP server" : `each of the ${n} configured MCP servers`} in turn and runs tool discovery (real connections, nothing is saved); results land on each row.`,
    mcpTestAllStart: "Start test",
    mcpTestPending: "Testing…",
    mcpTestBadge: (toolCount: number, latencyMs?: number): string =>
      `${toolCount} tool${toolCount === 1 ? "" : "s"}${latencyMs !== undefined ? ` · ${(latencyMs / 1000).toFixed(1)}s` : ""}`,
    mcpTestBadgeFail: "Connection failed",
    mcpDeleteTitle: "Delete MCP Server",
    mcpDeleteConfirm: (name: string): string =>
      `Delete MCP Server "${name}"? Its tools stop being available from the next Session on.`,
    defaultValue: "(default)",
    livesOnMachine: (machine: string) => `This Agent lives on ${machine}; manage it there`,
    deleteAgent: "Delete agent",
    builtinUndeletable: "Built-in agents cannot be deleted",
    deleteConfirm: (name: string): string =>
      `Delete agent "${name}"? Its directory (including all Traces) will be removed recursively and cannot be recovered.`,
    deletingAgent: (name: string): string => `Deleting agent "${name}"`,
    deletedAgent: (name: string): string => `Deleted agent "${name}"`,
    deleteIncomplete: (name: string): string =>
      `Some files of agent "${name}" could not be removed`,
    deleteCounting: (found: number): string =>
      `Counting: ${found.toLocaleString("en-US")} ${found === 1 ? "item" : "items"} found`,
    deleteRemoving: (removed: number, total: number): string =>
      `${removed.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} ${total === 1 ? "item" : "items"} removed`,
    deleteRemoved: (total: number): string =>
      `${total.toLocaleString("en-US")} ${total === 1 ? "item" : "items"} removed`,
    deleteRetryOnRestart: (error: string): string =>
      `${error}. The rest is removed when the server next starts.`,
    stateTitle: "Agent State",
    stateVersion: "Agent State version",
    transferDesc:
      "Export the current Agent State snapshot (tar.gz); importing overwrites the whole directory and adopts the version inside the package.",
    exportSnapshot: "Export snapshot",
    importSnapshot: "Import snapshot",
    importing: "Importing…",
    importDone: (v: number): string => `Import finished, Agent State version v${v}`,
    importConflictTitle: "Version conflict",
    importConflictBody:
      "The snapshot's version is not newer than the current one; importing will overwrite the existing Agent State. Continue?",
    resetConfigTitle: "Restore default configuration",
    resetConfigAction: "Restore default configuration",
    resetConfigConfirmBody:
      "This overwrites the agent's existing configuration with the current defaults: the custom system prompt, tool list, model/compaction settings and MCP servers are all replaced, keeping only name and description. Like a skill update this cannot be undone. Continue?",
    resetConfigDone: "Configuration restored to the current defaults",
    kernelTitle: "Kernel",
    kernelLegacy: "predates kernel versioning",
    kernelOutdatedHint: "Kernel update available",
    kernelUpdateNeeded: "Kernel update needed",
    kernelUpToDate: "Up to date",
    kernelUpdateTitle: "Update kernel",
    kernelCurrent: "current",
    kernelLatest: "latest",
    kernelUpdateAction: "Update kernel",
    kernelUpdateConfirmBody:
      "Settings tabs you have not customized will be updated to the current built-in defaults; a tab you have edited stays unchanged in full and is listed in the result. Name, description, the State version and MCP servers are unaffected. Continue?",
    kernelUpdateDone: (version: string, advanced: number): string =>
      advanced > 0
        ? `Kernel updated to ${version}; ${advanced} tab(s) now follow the new defaults`
        : `Kernel updated to ${version}; every tab was already current or kept as customized`,
    kernelUpdateKeptIntro: "Kept whole because customized:",
    kernelListSeparator: ", ",
    apiEnable: "Enable API access",
    apiEnableHint:
      "External programs can talk to this agent with the URL, a key and the Agent ID; the conversations appear in the sidebar's Background folder.",
    apiOwnerOnly: "Only the Project owner can change these settings.",
    apiAdminOff:
      "An admin has turned the Agent API off for this server: every API request is refused, and the settings and keys here are kept.",
    /**
     * A refused flip of the switch above: it never moved, so external programs are still refused —
     * and the switch itself is the retry.
     */
    apiEnableRefused: (reason: string): string =>
      `API access was not turned on; external programs still cannot call it: ${reason}`,
    apiApprovalMode: "Approval mode for API conversations",
    apiApprovalModeHint:
      "Applies to API conversations created from now on; when a mode asks, the request goes to the caller and can also be answered here.",
    /** A refused change: the select fell back to the stored mode, so the sentence names the one asked for. */
    apiApprovalModeRefused: (mode: string, reason: string): string =>
      `The approval mode was not changed to "${mode}": ${reason}`,
    apiConnection: "Connection",
    apiBaseUrl: "Base URL",
    apiAgentId: "Agent ID",
    apiCopy: (what: string): string => `Copy ${what}`,
    apiKeys: "Keys",
    apiKeysEmpty: "No keys yet.",
    apiNewKey: "New key",
    apiKeyName: "Key name",
    apiKeyCreated: "Created",
    apiKeyLastUsed: "Last used",
    apiKeyNever: "never",
    apiKeyShownOnce: "This key is shown once; copy it now.",
    apiCopySecret: "Copy key",
    apiKeyDone: "Done",
    apiDeleteKey: "Delete key",
    apiDeleteKeyBody: (name: string): string =>
      `Delete the key "${name}"? Programs using it are refused at once; this cannot be undone.`,
    apiOpen: "Allow keyless access",
    apiOpenHint:
      "Anything that can reach this address can talk to the agent; recommended for loopback use only.",
    /**
     * A refused keyless-off: the switch never moved, so the exposure the reader just tried to close
     * is still open — and that half is what they have to act on.
     */
    apiKeylessOffRefused: (reason: string): string =>
      `Keyless access was not turned off; anything that can reach this address can still call it without a key: ${reason}`,
    apiExamples: "Examples",
    apiOpenTitle: "Allow keyless access?",
    apiOpenBody:
      "Once on, anything that can reach this server's address can talk to this agent without a key, on the Project's models and credentials, with tools run under the API conversations' approval mode. Turn it on only for a server that listens on loopback.",
    apiOpenConfirm: "Allow anyway",
    apiOffTitle: "Turn API access off?",
    apiOffBody:
      "External programs can no longer talk to this agent. The approval mode and the keys are kept and work again once it is back on.",
    apiOff: "Turn off",
    apiOn: "API access on",
    apiTry: "Try it",
    apiTryHint:
      "Runs the route a program calls, your sign-in in place of a key, and shows what it receives; filed under Background.",
    apiTryExample: "What time is it now?",
    apiTryRun: "Run",
    apiTryStop: "Stop",
    apiTryFollowUp: "Continue this conversation…",
    apiTryNewSession: "New conversation",
    apiTryRendered: "Rendered",
    apiTryRaw: "Raw",
    apiTryCopyRaw: "Copy the raw lines",
    apiTryEmpty: "The stream shows here once you run.",
    apiTryStatus: "Status",
    apiTryRequests: "Requests",
    apiTryTokens: "Tokens (output / total)",
    apiTryCacheRead: "Cache read",
    apiTryCacheWrite: "Cache write",
    apiTryElapsed: "Elapsed",
    apiTryStreamBroken: "The stream ended before run.done.",
    /** A Stop the server did not take (api-try-log.ts's stopFailed), drawn under the Stop button that asked. */
    apiTryStopRefused: (reason: string) => `Stop did not land; the run is still going: ${reason}`,
  },

  models: {
    title: "Models",
    addCustom: "Add custom model",
    addToGroup: "Add model",
    editTitle: "Model settings",
    addTitle: "Add model (OpenAI protocol)",
    addProtocolHint:
      "New models use the OpenAI Chat Completions protocol; set the base URL to a compatible endpoint",
    addProtocolHintPinned: (protocol: string): string =>
      `Models in this group always use the ${protocol} protocol; set the base URL to your own server`,
    addProtocolHintPinnedGateway: (protocol: string): string =>
      `Models in this group always use the ${protocol} protocol; the base URL is preset to the gateway's endpoint`,
    autoRouteNone:
      "This model ID cannot be routed with the current provider protocol. If it uses an OpenAI-compatible endpoint, move it to Custom.",
    useCustomGroup: "Move to Custom",
    /** Warning on a hand-added vendor-group row whose model id AgentHub cannot route (such a row can no longer be created, only inherited). */
    vendorRowUnroutable:
      "This model ID cannot be routed and will fail at request time: a vendor group carries built-in models only.",
    /** The way out offered beside that warning: opens the config dialog with the row already in the custom group. */
    moveToCustomGroup: "Move to a custom group",
    /**
     * Warning on a built-in row saved before the catalog pinned the protocol its id needs:
     * re-merging the catalog repairs it, and a move would be the wrong advice. It never
     * quotes the sync button's own label — a member sees this sentence with no button beside
     * it, and the owner who does have one reads the label right there.
     */
    vendorRowStalePin:
      "This built-in model's entry predates the protocol the catalog now pins for it, so it cannot be routed; re-syncing the built-in catalog restores that pin.",
    /** Connectivity test on a hand-added row: replaces the upstream "is not supported" sentence, which names client types the user has no way to act on. */
    testNotRoutable:
      "Failed: this model ID cannot be routed. A vendor group carries built-in models only — move it to a custom group and pick or detect its protocol.",
    /** Connectivity test on a built-in row missing its pin: the same split the card makes, so the two never give opposite advice. */
    testStalePin:
      "Failed: this built-in model's entry predates the protocol the catalog now pins for it, so it cannot be routed. Re-syncing the built-in catalog restores that pin; it does not belong in a custom group.",
    /**
     * Connectivity test on a self-hosted group (vLLM, Custom): the server refuses before dialing,
     * because a group that presets no address of its own and an entry that carries none leave
     * nowhere to send the probe. The line names the one empty field instead of relaying the raw
     * network error the SDK would come back with after the full 20-second timeout.
     */
    testNoEndpoint:
      "Failed: this group is self-hosted and has no address of its own — fill in the base URL of your own service, then test again.",
    /**
     * Connectivity test whose credential carries a character no request header can take: the
     * transport refuses the header before anything is dialed, and the SDK reports that refusal as
     * a network error naming a position inside the header value — a string the reader never sees.
     * The line names the field to re-paste instead, and covers both places the key can come from:
     * this entry, and the User-keys record it may have been assigned from.
     */
    testKeyNotLatin1:
      "Failed: this API key carries a character no request header can send — headers are ASCII only, so the key picked up a CJK or full-width character, or an invisible one, while being pasted. Paste the key again; if it comes from User keys, check that record too.",
    addGroup: "Add group",
    addGroupTitle: "Add group",
    addGroupDesc:
      'User-defined groups share Custom semantics. "Import models" detects (or lets you pick) the endpoint\'s protocol, then imports every model it serves in one go; "Create only" adds models one by one after the group. Groups live on model entries — the group appears once its first model is saved.',
    groupModeCreate: "Create only",
    groupModeImport: "Import models",
    groupImportAll: "Import all models",
    groupImportNeedUrl: "Fill in a valid base URL first (http/https)",
    groupImportKeyHint: "The endpoint's API key (required unless the URL is the vendor's own)",
    groupImportListing: "Fetching model list…",
    groupImportSaving: (n: number): string => `Importing ${n} models…`,
    groupImportUnsupported: "This protocol cannot list models — add them manually",
    groupImportFailed: "Fetching the model list failed",
    groupImportEmpty: "No models to import from this endpoint",
    groupImported: (added: number, skipped: number): string =>
      skipped > 0
        ? `Imported ${added} models, skipped ${skipped} entries`
        : `Imported ${added} models`,
    /**
     * A refused import save, drawn in the dialog that asked (group-import-refusal.ts): the group is
     * not there and neither is anything from the listing — the table is one write, so it is all or
     * nothing, and the reader has to know which of the two they are looking at before retrying.
     */
    groupImportRefused: (name: string, reason: string): string =>
      `The group “${name}” was not created — none of the imported models were written: ${reason}`,
    groupNameLabel: "Group name",
    groupNameHint: "Starts with a lowercase letter / digit; may contain - and _",
    groupNameInvalid:
      "Group names may only use lowercase letters, digits, - and _ (starting with a letter or digit), up to 32 characters",
    groupNameExists: "This name is taken by a built-in group or an existing entry",
    groupEmptyHint: "No models in this group yet; use “Add model” to create one",
    deleteGroup: "Delete group",
    deleteGroupTitle: "Delete group",
    deleteGroupConfirm: (label: string, n: number): string =>
      `Delete the group “${label}”? Its ${n} models and their API key configuration will be removed.`,
    groupDeleted: (n: number): string => `Group deleted (${n} models)`,
    searchPlaceholder: "Search models: id / name / provider",
    noSearchResults: "No matching models",
    syncCatalog: "Sync presets",
    syncCatalogHint:
      "Update preset models from the built-in catalog: add missing entries, and refresh context window, pricing, protocol and vision on the ones already here. Your base URL, API key and output cap are never overwritten, and locally added models are left untouched",
    syncDone: (added: number, updated: number) =>
      `Presets synced: ${added} added, ${updated} updated`,
    syncUpToDate: "Presets are already up to date",
    aiAddTitle: "Add a model group with AI",
    aiAddIntro:
      "Hand the agent a model listing page or a description of the service, and it adds the models as one group with penguin config commands. For an OpenAI-compatible endpoint that lists its own models, Add group → Import models is faster.",
    aiAddPlaceholder:
      "Paste the URL of a model listing page, or describe the service to connect (gateway URL, authentication, model ids)…",
    aiAddExamples: [
      {
        key: "openrouter",
        label: "OpenRouter's popular models",
        description: "Reads the listing page, adds a group of your own",
        prompt:
          "Add the popular models on https://openrouter.ai/models as a group of my own (ask me for the API key first).",
      },
      {
        key: "vllm",
        label: "A self-hosted vLLM server",
        description: "OpenAI-compatible endpoint plus a model id",
        prompt:
          "Connect my self-hosted vLLM server at http://10.0.0.5:8000/v1, model id qwen3-32b, as a vllm group.",
      },
      {
        key: "ollama",
        label: "Local Ollama",
        description: "Adds the models already pulled locally",
        prompt:
          "Add the models already available on my local Ollama (http://localhost:11434) as an ollama group.",
      },
      {
        key: "deepseek",
        label: "DeepSeek's official model",
        description: "Into the deepseek group, set as the default",
        prompt:
          "Add DeepSeek's official deepseek-v4-pro to the deepseek group and make it the default model.",
      },
    ],
    aiAddTail: (projectId: string): string =>
      [
        "Use the penguin-config skill for the configuration above:",
        "- Every command below carries `--root <data root>`, the parent directory of the App Data Dir in your Environment section. Your command environment does not name that root, so a command without `--root` configures a different one and nothing reaches this Project.",
        `- Run \`penguin config model add --provider <group> --model-id <upstream id> --project-id ${projectId} --root <data root> [--base-url <endpoint>] [--client-type openai] [--api-key <key>] [--context-window <n>] [--price-cache-read <n> --price-cache-write <n> --price-output <n>]\` once per model: \`--provider\` is mandatory, \`--model-id\` takes the gateway's own model id, and an OpenAI-compatible endpoint gets \`--client-type openai --base-url <endpoint>\`.`,
        "- When the source is a web page, fetch it first: add the models I named, or the most popular ones when I named none, about 10 at most.",
        "- When an API key is needed and I did not give one, ask me once; if I do not provide it, leave the key empty and tell me to fill it in on the Models page.",
        "- Never read or edit .project_config.toml; configuration goes through penguin commands only.",
        `- Finish with \`penguin config model list --project-id ${projectId} --root <data root>\` and show me the result.`,
      ].join("\n"),
    platformSync: "Sync",
    homepage: "Model page",
    speedTest: "Speed test",
    /** The same icon button while its group's run is going: stops after the probe in flight. */
    speedTestStop: "Stop speed test",
    speedTestTitle: "Speed test",
    speedTestConfirm: (n: number): string =>
      `This sends one real request to each of the ${n} models in this group, one at a time, to measure time-to-first-token (TTFT) and output rate (TPS). It consumes a small amount of API quota. Continue?`,
    speedTestStart: "Start",
    speedPending: "Testing…",
    speedFailed: "Test failed",
    ttftTitle: "Time to first token (TTFT)",
    tpsTitle: "Output rate (TPS)",
    modelCount: (n: number): string => `${n} model${n === 1 ? "" : "s"}`,
    modelId: "Model ID",
    modelIdHint: "The upstream API model id, e.g. gpt-5.5",
    displayName: "Display name",
    displayNameHint: "Defaults to the model ID",
    providerGroup: "Group",
    contextWindow: "Context window",
    tokenUnit: "Token",
    contextWindowHint: "Leave empty if unknown",
    maxTokens: "Max output tokens",
    maxTokensHint: "Empty = inherit agent setting",
    maxTokensTitle:
      "Caps output tokens per request; leave empty to inherit the agent setting — lower it for small-context models",
    maxTokensInvalid: "Must be a positive integer",
    clientTypeLocked: (t: string): string => `Protocol: ${t} (kept as configured; not editable)`,
    protocol: "Protocol",
    protocolNames: {
      "openai-responses": "OpenAI Responses",
      "ant-messages": "Anthropic Messages",
      "openai-chat": "OpenAI Chat Completions",
    } as Record<string, string | undefined>,
    protocolTriggerTitle: (name: string): string => `Protocol: ${name}. Click to change it.`,
    /** Suffix placeholder while no protocol is selected — never a protocol name, so nothing looks pre-chosen. */
    protocolUnset: "Select protocol",
    detectProtocol: "Detect",
    detectProtocolHint: "Probe the base URL and apply the protocol it serves",
    detecting: "Detecting…",
    /** Success toast; the protocol itself then shows in the base URL field's suffix. */
    detectedProtocol: (name: string): string => `Detected ${name}; applied`,
    /** Success toast when the probe answered on a tidied-up base URL, which the field now holds. */
    detectedProtocolAndUrl: (protocol: string, url: string): string =>
      `Detected ${protocol}; base URL normalized to ${url}`,
    /** The ONE failure toast: every mode collapses to it, naming only what the user can act on. */
    detectFailedBody: "Could not detect the protocol. Please check the API key and the base URL.",
    /** Save-time detection came back empty: the save proceeds on the compatible client. */
    detectFellBack: "Protocol not detected; saved as OpenAI Chat Completions",
    addProtocolHintDetect:
      "Pick the protocol from the base URL field's suffix (OpenAI Responses / Anthropic Messages / OpenAI Chat Completions), or press Detect to probe the endpoint — saving without one detects it first",
    addTitleCustom: "Add model",
    vision: "Vision support",
    /** Detect action beside the vision switch. */
    detectVision: "Detect",
    detectingVision: "Testing…",
    detectVisionHint:
      "Send one tiny test image to see whether this model accepts images (uses your API key)",
    detectVisionNeedsId: "Fill in the model id first, then detect.",
    detectVisionOk: "This model accepts images; vision turned on",
    detectVisionNo: "This model does not accept images; vision left off",
    /** The vision probe learned nothing: name what was probed, then relay the route's own sentence. */
    detectVisionFailed: (detail: string): string => `Vision probe failed: ${detail}`,
    visionOffProxyHint: "Images are read via the vision proxy model",
    fastMode: "Fast mode",
    fastModeHint:
      "Faster output, billed at the provider's premium tier; the Cost center still counts it at the entry's standard prices",
    fastModeUnsupported:
      "This model does not support fast mode — turn it off, or its requests will fail",
    fastModeConfirmTitle: "Enable fast mode",
    fastModeConfirmBody:
      "Fast mode is billed at the provider's premium price list (MiniMax charges 1.5x standard; OpenAI and Anthropic publish separate premium rates). The entry's recorded per-token prices are not adjusted, so the Cost center will under-report this usage.",
    fastModeConfirmPreview:
      "Anthropic's fast mode is a limited research preview: until your organization is granted access, requests return a 429 rate-limit error.",
    fastModeBadge: "Fast",
    visionBadge: "Vision",
    freeBadge: "Free",
    discountBadge: (pct: number): string => `${pct}% off`,
    discountTitle: (pct: number): string => `Promotion: ${pct}% off the list price`,
    offPeakTitle: (pct: number, peak: PeakWindows): string => {
      const day = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
      const days = peak.everyDay
        ? "every day"
        : peak.days
            .map(([from, to]) =>
              from === to ? day[from - 1] : `${day[from - 1]} to ${day[to - 1]}`,
            )
            .join(", ");
      const clock = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;
      const hours = peak.hours.map(([from, to]) => `${clock(from)}–${clock(to)}`).join(" and ");
      return `Off-peak rate: ${pct}% off list. Peak hours bill at list price — ${hours} Beijing time, ${days}`;
    },
    visionModelBadge: "Proxy vision",
    usedTokens: (v: string) => `${v} toks`,
    usedTokensTitle: "Tokens this model has used, all time",
    setVisionModel: "Set as proxy vision model",
    visionModelHint: "Describes images for models without vision when they read one with read_file",
    priceUnitShort: "/M tok",
    testConnection: "Test connection",
    testing: "Testing…",
    testOk: (ms: number): string => `Connected (${ms} ms)`,
    testFailed: (msg: string): string => `Failed: ${msg}`,
    priceCacheRead: "Cache read price",
    priceCacheWrite: "Cache write price",
    priceOutput: "Output price",
    promotionPriceHint: (pct: number): string =>
      `These are list prices. A running promotion takes ${pct}% off them; changing a price cancels it`,
    currency: "Currency",
    currencyUsd: "USD $",
    currencyCny: "CNY ¥",
    apiKey: "API key",
    apiKeyKeepHint: "Leave empty to keep the current key",
    apiKeyEnvHint: (envKey: string): string => `Leave empty to use the ${envKey} env var`,
    keyConfigured: "Key configured",
    clearApiKey: "Clear stored API key",
    baseUrl: "Custom base URL",
    baseUrlHint: "Leave empty to use the provider default",
    baseUrlSuffixTitle:
      "The client appends the protocol path shown at the field's right edge to the base URL",
    /**
     * Note under a built-in model's read-only base URL / price fields (and their hover title):
     * both belong to the built-in catalog, which ships and maintains them, so this dialog does
     * not let the user rewrite them — with the way out named, since the wish behind such an
     * edit (my own endpoint) is legitimate and has a supported route.
     */
    officialLockedHint:
      "Built-in model: the catalog fixes the endpoint and the three prices, so they cannot be changed here. To point it at your own endpoint, move the row to a custom group first",
    baseUrlRequired: "A base URL is required",
    contextWindowDefaultHint: (n: number): string => `Defaults to ${n} if empty`,
    confirmDeleteTitle: "Delete model",
    confirmDelete: (name: string): string =>
      `Delete "${name}"? Its configuration and API key will be removed.`,
    groupApiKey: "Enter key",
    groupApiKeyTitle: (label: string): string => `Set the API key for ${label}`,
    groupApiKeyHint: (n: number): string =>
      `Applies to all ${n} models in this group; leave empty to keep them unchanged.`,
    getApiKey: "Manage keys",
    /**
     * Copying one of the account's own global secrets onto a group as its API key (the group
     * header's action beside Enter key). The value never comes back from the server, so the person
     * picks an ENTRY and the server performs the copy — the copy wording matches the Agent vault's
     * own assign dialog, because it is the same kind of operation.
     */
    assignUserKey: "Assign a user key",
    assignUserKeyTitle: (label: string): string => `Assign one of your user keys to ${label}`,
    assignUserKeyHint: (n: number): string =>
      `Pick one of your global secrets; it is copied onto all ${n} models in this group as their API key. A later edit of the global entry has to be assigned again.`,
    assignUserKeyEmpty:
      "Your user keys table is empty — add one from the account menu's User keys row first, then come back here.",
    assignUserKeyMissing: "This group has no models to write the key to",
    getModelIds: "Get model IDs",
    groupKeyApplied: (n: number): string => `API key set for ${n} models`,
    oauthKey: "Connect",
    /** The same button once the group holds a key: the flow again, for a fresh key or another account. */
    reconnect: "Reconnect",
    /** The small status beside it: whether the group holds a stored key, however that key got there. */
    connectedStatus: "Connected",
    notConnectedStatus: "Not connected",
    /**
     * The key status beside "Enter key" — the groups whose key is written by hand rather than
     * fetched by a flow. It reads the same stored key the connect status does; the difference is
     * that here nothing else on the header would change when the key lands. The words give way on a
     * narrow header, so the dot and its tooltip are what carry it there.
     */
    keyStored: "Key configured",
    keyMissing: "No key",
    /**
     * A group's account balance in its header (and pinned beside the user name): the tooltip
     * names the group, the vendor's own figures and the time of the reading. `amounts` and
     * `time` are already formatted.
     */
    balanceTitle: (label: string, amounts: string, time: string): string =>
      `${label} balance ${amounts}, read at ${time}`,
    balanceRefreshHint: "Click to refresh",
    /** Added to the tooltip when the vendor says the account cannot make requests (DeepSeek's is_available). */
    balanceUnavailable: "The account cannot make requests right now; its balance may be too low",
    /** The tooltip of the muted dash shown when no balance could be read, by the server's code. */
    balanceErrors: {
      no_key: "This group has no API key to read its balance with",
      upstream_failed: "The provider returned no balance; click to try again",
      unsupported: "This group has no balance to read",
    } as Record<string, string | undefined>,
    /** Appended when the vendor answered with an HTTP error. */
    balanceStatus: (status: number): string => ` (the provider answered HTTP ${status})`,
    /** Pin toggle before a balance: keeps it beside the user name in the sidebar, one at a time. */
    pinBalance: "Pin beside your name",
    unpinBalance: "Unpin",
    oauthTitle: (label: string): string => `Authorize a new ${label} API key`,
    oauthIntro: (label: string, n: number): string =>
      `A new API key will be created on your ${label} account and written to all ${n} models in this group, replacing the key they use now.`,
    oauthAuthorize: "Open authorization page",
    oauthWaiting: "Waiting for the authorization to finish in the other tab…",
    /**
     * The dialog's own report once the key has landed. It names the provider as well as the
     * count, because the user is reading it after a trip to another tab and may not remember
     * which authorization they just finished.
     */
    oauthAppliedBody: (provider: string, n: number): string =>
      `Authorized. ${provider}'s API key is set on ${n} model${n === 1 ? "" : "s"} and ready to use.`,
    oauthManualSwitch: "Page can't redirect back? Enter the code by hand",
    oauthCallbackSwitch: "Go back to the automatic redirect",
    oauthManualHint: "Open the authorization page, then paste the one-time code it shows you here.",
    oauthCodeLabel: "Authorization code",
    oauthSubmitCode: "Submit code",
    oauthTimedOut: "The authorization never came back. Enter the code by hand, or start again.",
    oauthRetry: "Start again",
    oauthErrors: {
      invalid_request: "The authorization request was rejected. Start again.",
      code_rejected:
        "That authorization is no longer valid: it expired or was already used. Start again.",
      upstream_failed: "The provider returned no usable key. Start again.",
      unreachable: "The provider could not be reached. Check the network and start again.",
      apply_failed:
        "A key was created but could not be saved. Authorize again, then delete the unused key in the provider's console.",
    },
    platformKeyIntro: (n: number): string =>
      `Authorization automatically obtains a Penguin Go API key and writes it to all ${n} preset models in this group, replacing their current key.`,
    platformKeyAppliedBody: (n: number): string =>
      `Authorized. The Penguin Go API key is set on ${n} model${n === 1 ? "" : "s"} and ready to use.`,
    platformKeyStarting: "Starting authorization…",
    platformKeyApplying: "Authorization completed. Writing the key to the model group…",
    platformKeyErrors: {
      unreachable: "Penguin Go could not be reached. Check the network and start again.",
      upstream_failed: "Penguin Go could not complete authorization. Start again.",
      invalid_key: "Penguin Go returned no usable API key. Start again.",
      expired: "The authorization expired. Start again.",
      locked: "The authorization was locked. Start again.",
      already_delivered: "That authorization was already delivered. Start again.",
      apply_failed:
        "The API key was received but could not be written to the model group. Retry without authorizing again.",
    },
    // ModelScope goes through the authorization bridge: the harness never talks to ModelScope
    // itself, and the bridge holds the client secret that buys an api-inference token. The
    // access token is written to the model table; the refresh token stays in the server DB.
    modelScopeKeyIntro: (n: number): string =>
      `Authorization automatically obtains a ModelScope API token and writes it to all ${n} preset models in this group, replacing their current key; later requests renew it silently on the server, and repeated renewal failures prompt you to authorize again.`,
    modelScopeKeyAppliedBody: (n: number): string =>
      `Authorized. The ModelScope API token is set on ${n} model${n === 1 ? "" : "s"} and ready to use.`,
    modelScopeKeyErrors: {
      unreachable:
        "The authorization bridge could not be reached. Check the network and start again.",
      upstream_failed: "The bridge could not complete authorization. Start again.",
      invalid_key: "The bridge returned no usable API token. Start again.",
      expired: "The authorization expired. Start again.",
      locked: "The authorization was locked. Start again.",
      already_delivered: "That authorization was already delivered. Start again.",
      apply_failed:
        "The API token was received but could not be written to the model group. Retry without authorizing again.",
    },
    providerEnvNotes: {
      zhipu:
        "Defaults to the Z.AI global endpoint (api.z.ai); keys from bigmodel.cn need base URL https://open.bigmodel.cn/api/paas/v4",
      moonshot:
        "Defaults to the China endpoint (api.moonshot.cn); keys from platform.kimi.com need base URL https://api.moonshot.ai/v1",
    },
    confirmVisionModelTitle: "Set as proxy vision model",
    confirmVisionModel: (name: string): string =>
      `Make "${name}" the proxy vision model? Models without vision will read images through it when they call read_file.`,
    confirmSaveTitle: "Save model settings",
    confirmSave: (name: string): string => `Save the changes to "${name}"?`,
    confirmDefaultTitle: "Set as default model",
    confirmDefault: (name: string): string =>
      `Make "${name}" the default model? New sessions will use it by default.`,
    default: "Default",
    setDefault: "Set as default model",
    remove: "Delete model",
    readOnlyHint: "Members have read-only access; only owners can change models and credentials",
    empty: "No models configured yet",
    noKey: "No key",
    readFromEnv: "Read from environment variable",
    showModelsWithoutKey: (n: number): string =>
      `Show model${n === 1 ? "" : "s"} without a key (${n})`,
    modelIdExists: "This model id already exists",
    pricingAllOrNone: "Fill all three prices",
    pricingInvalid: "Must be a number",
    contextWindowInvalid: "Must be a number",
  },

  memory: {
    desc: "Long-term memory across Sessions (stored in agent_state/memory/): the agent saves what is worth keeping as it works, and you can also just ask it to remember something. User memory applies to all of this agent's sessions; workspace memory is kept per workspace. Memory edits are made by the agent in chat. Turning the switch off only stops memory from being used and deletes nothing.",
    enable: "Enable memory",
    switchNoun: "memory",
    userScope: "User memory",
    templateMissing:
      "The prompt template has no {{MEMORY}} placeholder, so memory never enters the context.",
    insertPlaceholder: "Insert the {{MEMORY}} placeholder",
    /** What a refused insert names (placeholder-insert-refusal.ts): the token its button also carries. */
    placeholderToken: "{{MEMORY}}",
    insertPlaceholderDone: "Inserted",
    promptSection: "Memory prompt",
    promptSectionHint:
      "What the template's {{MEMORY}} placeholder expands to. The main prompt is injected into every session; the workspace addendum only in sessions with a persistent workspace.",
    promptLabel: "Main prompt",
    workspacePromptLabel: "Workspace addendum",
    /**
     * Memory-prompt placeholder reference; a chip inserts into whichever field was focused
     * last. The two indexes plus the workspace directory — the user directory stays a literal
     * pattern in the prompt, resolvable from the Environment section.
     */
    promptPlaceholders: [
      [
        "{{USER_MEMORY_INDEX}}",
        "Content of the user MEMORY.md index (at most 200 lines and 25,000 characters total)",
      ],
      [
        "{{WORKSPACE_MEMORY_INDEX}}",
        "Content of the workspace MEMORY.md index (at most 200 lines and 25,000 characters total); effective only in the workspace addendum",
      ],
      [
        "{{WORKSPACE_MEMORY_DIR}}",
        "Absolute path of the current workspace's memory directory; effective only in the workspace addendum",
      ],
    ],
    insertToken: "Insert at the cursor",
    itemCount: (n: number): string => (n === 1 ? "1 item" : `${n} items`),
    emptyScope:
      "No memories for this Workspace yet — the agent saves what is worth keeping as it works",
    emptyUserScope: 'No user memories yet — say "remember …" in a chat and the agent will save it',
    add: "Add",
    addScopeLabel: (scope: string): string => `Add to ${scope}`,
    addTitle: "Add memory",
    addWhy:
      "The agent organizes and saves memories in a chat: fill in the content, open a new conversation, and the agent does the rest.",
    addContentLabel: "Content or source to remember",
    addContentPlaceholder: "Paste the content to remember, or a file path / URL",
    /** Prefilled draft for the add-via-chat flow, per scope kind; the required content follows on the next line. */
    addPromptLead: {
      user: "Please turn the following into memories in user memory:",
      workspace: "Please turn the following into memories in this workspace's memory:",
    },
    view: "View",
    edit: "Edit",
    editTitle: "Edit memory",
    editWhy:
      "Content edits are made by the agent in a chat: confirm the prompt to open a new conversation, and the agent updates the memory file and its MEMORY.md index together.",
    editRequirementLabel: "What to change",
    editRequirementPlaceholder: "Describe the change — you can finish it in the chat",
    editPromptLabel: "Prompt preview",
    editCopyPrompt: "Copy prompt",
    editOpenChat: "Open a new chat",
    delete: "Delete",
    deleteTitle: "Delete this memory?",
    deleteConfirm: (name: string): string =>
      `This deletes "${name}" and removes its index line from MEMORY.md. This cannot be undone.`,
    deleteDone: "Deleted",
    /** Prefilled draft for the edit-via-chat flow; the user completes the trailing requirement line before sending. */
    editPromptLead: (title: string): string => `Please update a memory: ${title}`,
    editPromptTail: "What to change: ",
    exportScope: "Export",
    exportScopeHint: "Download every memory in this group as one JSON document",
    exportScopeLabel: (scope: string): string => `Export ${scope}`,
    /** An export the download refused (memory-group-refusal.ts), drawn in the group that asked. */
    exportRefused: (scope: string, reason: string): string =>
      `The memory group "${scope}" was not exported as a document — an export only reads, so no memory was changed: ${reason}`,
    /**
     * A picked file the import never got to read (memory-group-refusal.ts), drawn in the group
     * whose import control picked it.
     */
    importRefused: (scope: string, reason: string): string =>
      `The memory group "${scope}" was not imported — this file could not be read, so no memory was changed: ${reason}`,
    /** A memory that did not open (memory-file-refusal.ts), drawn in the row whose eye asked. */
    viewRefused: (title: string, reason: string): string =>
      `The memory "${title}" did not open — opening only reads, so no memory was changed: ${reason}`,
    importScope: "Import",
    importScopeHint: "Restore memories into this group from an exported JSON document",
    importScopeLabel: (scope: string): string => `Import into ${scope}`,
    importTitle: "Import memories",
    importWhy:
      "Reads a memory group exported from this or another agent: a JSON file holding the memories and the group's MEMORY.md index.",
    importFile: (name: string, count: number): string => `${name} — ${count} memories`,
    importModeLabel: "When this group already has a memory of the same name",
    importModeSkip: "Keep the one that is here",
    importModeSkipHint: "Adds only what this group does not have. Nothing here is lost.",
    importModeOverwrite: "Take the file's version",
    importModeOverwriteHint: "Memories the file does not carry are left alone.",
    importModeReplace: "Replace the whole group",
    importModeReplaceHint: "Every memory the file does not carry is deleted.",
    importAction: "Import",
    importInvalidFile: "This file is not a memory export.",
    importEmptyFile: "This file carries no memories.",
    importConfirmTitle: "Confirm the import",
    importWillOverwrite: (names: string[]): string =>
      `${names.length} memories will be overwritten: ${names.join(", ")}`,
    importWillRemove: (names: string[]): string =>
      `${names.length} memories will be deleted: ${names.join(", ")}`,
    importWillReplaceIndex: "The group's MEMORY.md index will be replaced.",
    importIrreversible: "This cannot be undone.",
    importDone: (added: number, overwritten: number, removed: number): string =>
      `Imported: ${added} added, ${overwritten} replaced, ${removed} deleted`,
    importNothingNew: "Nothing to import — this group already has every memory in the file",
  },

  vault: {
    desc: "Environment variables owned by this agent (stored in agent_state/.vault.toml), injected into the environment of its shell commands (exec_command); key names are shared with the model, values never enter the model context. Subagents use their own vaults and do not inherit this one. Saved changes take effect from the next task (a task already running is unaffected).",
    key: "Name",
    value: "Value",
    valueMasked: "Value (masked)",
    add: "Add",
    addTitle: "Add variable",
    remove: "Remove",
    deleteTitle: "Delete variable",
    deleteConfirm: (key: string): string =>
      `Delete variable "${key}"? Its value cannot be recovered.`,
    overwriteTitle: "Overwrite existing variable",
    overwriteConfirm: (key: string): string =>
      `"${key}" already exists — saving will overwrite its value, which cannot be recovered.`,
    empty: "No variables configured yet",
    readOnlyHint: "Members are read-only; only the owner can edit the vault",
    keyHint: "Letters, digits and underscores; must not start with a digit",
    keyInvalid: "Invalid name: only letters, digits and underscores, not starting with a digit",
    valueRequired: "Value must not be empty",
    aiAddTitle: "Add secrets with AI",
    aiAddIntro:
      "A secret value typed here is sent to the model provider, recorded in the conversation's Trace, and shown again in the command the agent runs. The safer way is to let AI create only the key names and tell you what each is for, then fill in the values in the vault by hand.",
    aiAddPlaceholder: "Ask which API keys this agent needs, or name the keys to create…",
    aiAddExamples: [
      {
        key: "audit",
        label: "Find the keys this agent needs",
        description: "Key names now, values filled in by hand",
        prompt:
          "Check which API keys this agent's installed skills need, create the key names now, and tell me what each one is for and where to apply for it — I will fill in the values in the vault myself.",
      },
      {
        key: "rotate",
        label: "Reset an expired token",
        description: "Clears the value; you paste the new one",
        prompt:
          "GH_TOKEN has expired. Reset it to a placeholder value and tell me where to issue a new one — I will paste the new token in the vault myself.",
      },
      {
        key: "endpoint",
        label: "Connect an internal service",
        description: "Address set now, token left for you",
        prompt:
          "This agent will call our internal Gitea at https://git.example.com. Set GITEA_BASE_URL to that address, create GITEA_TOKEN with a placeholder value, and tell me where to issue the token.",
      },
    ],
    aiAddTail: (agentId: string, projectId: string): string =>
      [
        `Use the penguin-config skill to write the secrets above into the vault of agent ${agentId} (Project ${projectId}):`,
        "- Every command below carries `--root <data root>`, the parent directory of the App Data Dir in your Environment section. Your command environment does not name that root, so a command without `--root` writes into a different one and this agent's vault stays empty.",
        `- Run \`penguin config vault set --key <NAME> --value <value> --agent-id ${agentId} --project-id ${projectId} --root <data root>\` once per secret; when only the key name is wanted, store the placeholder value TODO and tell me what the key is for and where to apply for it.`,
        "- Never repeat a value back in your reply, and never read .vault.toml.",
        `- Finish with \`penguin config vault list --agent-id ${agentId} --project-id ${projectId} --root <data root>\` to list the key names.`,
      ].join("\n"),
    /** Prompt-injection controls (toggle card / template alert / prompt editor), mirroring the memory tab's set. */
    injection: {
      enable: "Enable vault",
      switchNoun: "vault",
      templateMissing:
        "The prompt template has no {{VAULT}} placeholder, so the vault section never enters the context.",
      legacyTemplate:
        "The template still carries the legacy hardcoded # Vault section: one-click migration replaces it in place with the {{VAULT}} placeholder, wording unchanged, after which it is editable below.",
      insertPlaceholder: "Insert the {{VAULT}} placeholder",
      /** What a refused insert names (placeholder-insert-refusal.ts): the token its button also carries. */
      placeholderToken: "{{VAULT}}",
      migrate: "Migrate to the {{VAULT}} placeholder",
      promptSection: "Vault prompt",
      promptSectionHint:
        "What the template's {{VAULT}} placeholder expands to; nothing is injected when the toggle is off or the template lacks the placeholder.",
      promptLabel: "Prompt",
      promptPlaceholders: [
        [
          "{{VAULT_KEYS}}",
          'Vault key-name list (one "- KEY" line per key, names only — values are never injected; empty when no keys)',
        ],
      ] as ReadonlyArray<readonly [string, string]>,
    },
  },

  schedule: {
    desc: "Scheduled tasks (agent_state/schedule/*.toml): the prompt is sent to the target Session on schedule; files can also be edited by hand, and changes made here take effect immediately.",
    readOnlyHint: "Members are read-only; only the owner can modify schedules",
    colStatus: "Status",
    colPeriod: "Period",
    colTarget: "Target",
    colFireTimes: "Next / last fired",
    colQueued: "Queue",
    statusNames: {
      active: "Active",
      disabled: "Disabled",
      expired: "Expired",
      done: "Done",
      missed: "Missed",
      invalid: "Invalid",
    } as Record<string, string>,
    queued: "Queued",
    once: "One-off",
    newSession: "New session",
    invalidFiles: "Files that failed to parse (skipped by the scheduler)",
    empty: "No scheduled tasks yet",
    enable: "Enable",
    disable: "Disable",
    addTitle: "New scheduled task",
    editTitle: (name: string): string => `Edit scheduled task "${name}"`,
    nameHint: "The file name (without .toml); cannot be changed later",
    prompt: "Prompt",
    enabled: "Enabled",
    startAt: "Start at",
    endAt: "End at",
    period: "Period",
    periodPlaceholder: "30m / 12h / 7d; leave empty for a one-off task",
    target: "Target",
    targetNew: "New session each time",
    targetSession: "Bound Session",
    sessionId: "Session",
    /** Bind-Session picker (searchable dropdown): trigger placeholder, search box, and empty states. */
    chooseSession: "Choose a Session to bind",
    sessionSearch: "Search title or Session id…",
    sessionNoMatch: "No matching Session",
    sessionEmpty: "This agent has no Sessions yet",
    workspace: "Workspace",
    model: "Model",
    modelDefault: "Project default",
    deleteTitle: "Delete scheduled task",
    deleteConfirm: (name: string): string => `Delete scheduled task "${name}"?`,
    /** Toasts after a write. A schedule fires on its own clock, so none of them mentions when a conversation picks the change up: there is nothing to pick up. */
    toastSaved: "Scheduled task saved",
    toastEnabled: "Scheduled task enabled",
    toastDisabled: "Scheduled task disabled",
    /** The form's target line when it is pinned to one Session (the chat dock panel). */
    targetThisSession: "This conversation",
    /** The chat dock's scheduled-tasks panel (features/schedules/schedule-panel.tsx): the current Session's tasks. */
    panelTitle: "Scheduled tasks",
    panelSubtitle:
      "Ask the agent to run tasks, send reminders or monitor for updates on a schedule",
    panelSearchPlaceholder: "Search scheduled tasks",
    filterAll: "All",
    filterActive: "Active",
    filterPaused: "Paused",
    panelEmpty: "No scheduled tasks in this conversation yet",
    panelNoMatch: "No matching scheduled tasks",
    /** The panel's body on the draft page, where no Session exists yet. */
    panelDraftEmpty: "Send the first message, then schedule tasks for this conversation",
    /**
     * The scheduled-tasks page (features/schedules/schedules-page.tsx): every Agent's tasks in
     * the Project, grouped by the Agent that owns each file. Reached from the account menu, so
     * `pageTitle` is also the row's wording there.
     */
    pageTitle: "Scheduled tasks",
    pageDesc:
      "Every Agent's scheduled tasks in this Project; enable, edit and delete them all here.",
    pageEmpty: "No scheduled tasks in this Project yet",
    /** The page's scope switch: this Project's editable list, or the read-only overview over every Project. */
    scopeProject: "This Project",
    scopeAll: "All Projects",
    /** The header description while the overview is on screen (it is read-only, and says so). */
    allScopeDesc:
      "A read-only overview across Projects: one section per Project, with Open to switch to it; create and edit on the This Project scope.",
    allScopeEmpty: "No Project has a scheduled task yet",
    /** The jump on a Project's heading in the overview. */
    openProject: "Open",
    openProjectHint: "Switch to that Project and create or edit its scheduled tasks there",
    openProjectHere: "This is the current Project; go back to the This Project scope",
    pageGroupCount: (n: number): string => (n === 1 ? "1 task" : `${n} tasks`),
    /** Accessible name of a row's overflow menu (edit / delete). */
    rowActions: "More actions",
    /** The human schedule line under a task's name (schedule-describe.ts). */
    human: {
      everyDay: (time: string): string => `Every day at ${time}`,
      /** `weekday` is the locale's short weekday name (周一 / Monday). */
      everyWeek: (weekday: string, time: string): string => `Every ${weekday} at ${time}`,
      everyDays: (n: number, time: string): string => `Every ${n} days at ${time}`,
      everyHours: (n: number): string => (n === 1 ? "Every hour" : `Every ${n} hours`),
      everyMinutes: (n: number): string => `Every ${n} minutes`,
      /** A one-off task and when it fires. */
      once: (when: string): string => `One-off · ${when}`,
      next: (when: string): string => `Next: ${when}`,
      today: (time: string): string => `today ${time}`,
      tomorrow: (time: string): string => `tomorrow ${time}`,
      /** `monthDay` is formatMonthDay's output (9月3日 / Sep 3). */
      onDate: (monthDay: string, time: string): string => `${monthDay}, ${time}`,
      onDateWithYear: (year: number, monthDay: string, time: string): string =>
        `${monthDay}, ${year}, ${time}`,
    },
    /** The "Create with AI" surfaces: the dock panel prefills this conversation's composer, the settings tab a new conversation's. */
    aiCreateTitle: "Create a scheduled task with AI",
    aiCreateInSessionDesc:
      "Describe what to schedule; the agent creates it in this conversation and confirms the time it set.",
    aiCreateDesc:
      "Describe what to schedule; the agent creates it for this agent in a new conversation and confirms the time it set.",
    /** The in-Session dialog's lead line (replaces the kit's "in a new conversation" wording). */
    byAgentInSession: (name: string): string => `Done by "${name}" in this conversation`,
    /** The in-Session dialog's one exit (the kit's aiCreate.editInChat opens a NEW conversation; this one fills the composer already on screen). */
    editInSession: "Edit in this conversation",
    /** Instruction tail appended to the in-Session dialog's draft (composeAiPrompt); the model binds the task to this Session. */
    aiCreateInSessionTail:
      "Create the request above as a scheduled task bound to this Session: write a TOML file under agent_state/schedule/ with `session_id` set to this Session's id (see the Environment section), a semantic file name and `start_at`; add `period` when it repeats and `end_at` when the request has a natural end. Then confirm the schedule you set in one line.",
    /**
     * Instruction tail of the settings tab's dialog: the task is created for one agent, in a
     * new Session unless the user names one. The CLI form spells every flag, `--agent-id`
     * above all: the prompt runs in a conversation with the Project's default agent, so the
     * server injects THAT agent into ADELIE_AGENT_ID, and an `add` without the flag writes
     * the task into the wrong agent's schedule directory. The TOML keys are named only in
     * the file branch, so they are never read as flags of the command beside them.
     */
    aiCreateTail: (agentId: string): string =>
      `Create this scheduled task for agent \`${agentId}\`. Either run \`penguin schedule add <name> --agent-id ${agentId} --prompt "<the request>" --start-at <future ISO 8601, or now with --period>\`, adding \`--period <30m | 12h | 7d>\` when it repeats and \`--end-at <ISO 8601>\` when the request has a natural end — without \`--agent-id\` the task lands on whichever agent is running this conversation rather than on that one; or write the TOML file under that agent's agent_state/schedule/ yourself, with a semantic file name and the \`start_at\`, \`period\` and \`end_at\` keys. Use the new-Session mode unless the user names a Session. Then confirm the schedule you set in one line.`,
    /** The suggestion rows (name / schedule hint / one-line description) and the prompt each prefills — one phrased for this conversation, one for an agent as a whole. */
    suggestionsTitle: "Suggestions",
    suggestions: {
      dailyBrief: {
        name: "Daily brief",
        hint: "Weekdays at 08:00",
        description: "Yesterday's progress and today's to-dos, summarized",
        prompt:
          "Every weekday at 8:00 AM, give me a brief: yesterday's progress in this conversation and today's to-dos",
        agentPrompt:
          "Every weekday at 8:00 AM, produce a brief: yesterday's progress and today's to-dos",
      },
      weeklyReview: {
        name: "Weekly review",
        hint: "Fridays at 16:00",
        description: "Turn the week's work into a status update",
        prompt: "Every Friday at 16:00, turn this week's work into a status update",
        agentPrompt: "Every Friday at 16:00, turn this week's work into a status update",
      },
      followUp: {
        name: "Follow-up reminder",
        hint: "One-off",
        description: "A reminder to follow up on something, at the time you name",
        prompt: "Tomorrow at 10:00, remind me to follow up on X",
        agentPrompt: "Tomorrow at 10:00, remind me to follow up on X",
      },
      monitor: {
        name: "Monitor for updates",
        hint: "Every 6 hours",
        description: "Check a page or data source for changes on a schedule",
        prompt: "Every 6 hours, check <url> for updates and tell me what changed",
        agentPrompt: "Every 6 hours, check <url> for updates and report what changed",
      },
    },
    /** Prompt-injection controls (toggle card / template alert / prompt editor), mirroring the memory tab's set. */
    injection: {
      enable: "Enable schedules",
      switchNoun: "schedules",
      templateMissing:
        "The prompt template has no {{SCHEDULES}} placeholder, so the scheduled-tasks section never enters the context.",
      insertPlaceholder: "Insert the {{SCHEDULES}} placeholder",
      /** What a refused insert names (placeholder-insert-refusal.ts): the token its button also carries. */
      placeholderToken: "{{SCHEDULES}}",
      promptSection: "Schedules prompt",
      promptSectionHint:
        "What the template's {{SCHEDULES}} placeholder expands to — teaches the model to manage scheduled tasks with its file tools; nothing is injected when the toggle is off or the template lacks the placeholder.",
      promptLabel: "Prompt",
      promptPlaceholders: [
        [
          "{{SCHEDULE_LIST}}",
          'Current task-name list (one "- name" line per task; an empty-roster note when none exist)',
        ],
      ] as ReadonlyArray<readonly [string, string]>,
    },
  },

  /** Plugin library page (features/plugins/plugins-page.tsx): one card per library plugin, installed on agents as a whole. */
  plugins: {
    installedTitle: "Installed plugins",
    installedDesc:
      "What this Project asks for, and which of those this process is running. A change applies without a restart where the server can re-assemble itself; re-assembling stops the agent runs in progress in every Project.",
    installedEmpty: "No plugins installed yet.",
    stateActive: "running",
    builtin: "built in",
    builtinHint:
      "Ships with this build: installing it downloads nothing, and it loads only once you install it.",
    installedRestart: "restart to load",
    stateFailed: "failed to load",
    replacesLabel: "replaces",
    restartPending:
      "A listed plugin is not running and this server could not apply it without a restart: restart the server to load it.",
    uninstall: "Remove",
    install: "Install",
    installing: "Installing…",
    /** The Project-level install: the plugin is listed, and running unless the row says otherwise. */
    deploymentInstalledToast: (name: string) => `Installed ${name}`,
    /** Listed, but the process could not load it: the reason, not a success. */
    deploymentFailedToast: (name: string, reason: string) => `${name} failed to load: ${reason}`,
    applyConfirmInstall: (name: string) => `Install ${name}?`,
    applyConfirmRemove: (name: string) => `Remove ${name}?`,
    applyConfirmBody: "Agent runs in progress in every Project will be stopped.",
    pageTitle: "Plugins",
    /** The header's machine picker: which machine's plugins the page shows and edits. */
    viewMachine: "Machine",
    allMachines: "All machines",
    thisServer: "This server",
    /** A row listed for some machines only, by alias. */
    onlyOn: (names: string) => `only on ${names}`,
    /** An all-machines row listed only for other machines. */
    notHere: "not on this server",
    /** A row the Project lists for a machine that has not reported it running yet. */
    notSynced: "not on that machine yet",
    /** Remove is unavailable in a machine's view for a plugin the shared table lists. */
    sharedCannotRemove: "Enabled on all machines: remove it in the All machines view.",
    machineUnreadable: (name: string, reason: string) =>
      `Could not read what ${name} runs: ${reason}`,
    /** The same line about this server: the picker's bare label does not fit the machine phrasing. */
    thisServerUnreadable: (reason: string) => `Could not read this server's plugins: ${reason}`,
    /**
     * The read again after an install (pluginConfigStale): the cards stay on screen with what the
     * machine answered before it, so the line says what is being shown rather than that nothing
     * could be read — "may still be" because a later read of the notices can land on its own.
     */
    machineStale: (name: string, reason: string) =>
      `Could not read what ${name} runs again after the install (the state on the cards may still be from before it): ${reason}`,
    /** The same line about this server: the picker's bare label does not fit the machine phrasing. */
    thisServerStale: (reason: string) =>
      `Could not read this server's plugin state again after the install (the state on the cards may still be from before it): ${reason}`,
    /** Header icon button opening the Settings dialog on its Plugins page (admin only). */
    openSettings: "Plugin settings",
    pageDesc:
      "Every plugin in one list. The library's plugins ship with this build (skills and/or a hook package — quick-start a chat, or install to agents); the module plugins this Project asks for run in the server, and the rest of the registry can be installed for it.",
    /** The list's header: how many plugins are installed — the library's (shipped, every Agent may use them) plus the module plugins this Project lists. */
    installedSection: (n: number): string => `Installed plugins (${n})`,
    /** The second list: registry entries this Project does not ask for yet. */
    availableSection: (n: number): string => `Available (${n})`,
    notInstalled: "not installed",
    /** The market shelf's per-Agent state tag on a library plugin's card (marketState): about the Agent the page is working with, not the deployment. */
    marketState: { installed: "Installed", updatable: "Update", available: "Not installed" },
    /** Tooltip of that tag, naming the Agent it is about (the page always has one selected when the tag is drawn). */
    marketStateHint: (agent: string) =>
      `About the selected agent, ${agent}: not installed means one click installs it there, and Update means its copy is behind this build's version.`,
    /** The shelf's one-click install button, naming the Agent it installs to. */
    marketInstall: (agent: string) => `Install to ${agent}`,
    /** The shelf's one-click update button, on a copy the server lists as behind the library. */
    marketUpdate: (agent: string) => `Update the copy on ${agent}`,
    /** The filter column beside the lists, and the empty result. */
    filterCategories: "Categories",
    filterKind: "Contains",
    filterState: "Status",
    filterClear: "Clear filters",
    /** The phone-width control that opens the filter panel; the count is how many facets are picked. */
    filterToggle: "Filters",
    filterToggleCount: (n: number): string => `Filters (${n})`,
    kindLabel: { skills: "Skills", workflows: "Workflows", hooks: "Hooks", modules: "Modules" },
    stateLabel: {
      installed: "Installed",
      available: "Available",
      running: "Running",
      restart: "Restart to load",
      failed: "Failed to load",
    },
    noMatch: "No plugin matches that.",
    /** The description of a shipped package the registry has no entry for. */
    shippedNoEntry: "Ships with this build; the registry has no entry for it yet.",
    /** The plugin detail Modal's link to the plugin package's own market page (its registry entry). */
    detailMarketLink: "View market entry",
    /** The "built in" tag on a library plugin: it ships with the build and needs no download. */
    libraryBuiltinHint: "Ships with this build; install it to an agent to use it there.",
    /**
     * The verb on a PUBLISHED plugin's row: the entry is on the shelf because its package was
     * published to npm, not because this build carries it, so the row's one step is to fetch it
     * into the plugin library \u2014 the npm import an operator would otherwise type into the
     * download dialog themselves. Reuses the dialog's copy for everything after that (the
     * success toast, the overwrite question).
     */
    addToLibrary: "Add to the library",
    /**
     * Why that verb did not land, drawn in the row itself (library-add-refusal.ts): the write
     * changes nothing on a refusal, so the row and its button are the retry.
     */
    libraryAddRefused: (reason: string): string => `Could not add it to the library: ${reason}`,
    pluginCount: (n: number): string => (n === 1 ? "1 plugin" : `${n} plugins`),
    searchPlaceholder: "Search plugins",
    /** Section labels of the plugin detail Modal. */
    detailSkills: "Skills",
    detailHooks: "Hooks",
    /** The detail reader's on-demand translation control for an open Markdown file. */
    translateAction: "Translate to Chinese",
    translateRetry: "Retry translation",
    translating: (done: number, total: number): string =>
      total === 0 ? "Translating…" : `Translating… ${done}/${total}`,
    showOriginal: "View original",
    showTranslation: "View translation",
    translateFailed: (reason: string): string => `Translation failed: ${reason}`,
    translateHint:
      "Translates this document online: the translation model set under Settings › Speech & translation is used when configured, otherwise the current project's default model; the result is cached and the plugin files are untouched.",
    translateNoModel:
      "No translation model is configured yet: set an API key under Settings › Speech & translation, or set a default model for this project.",
    /**
     * The translation stream's `no_model` error event (ProjectConfigService.completeText): the
     * Project's default model points at an entry its model list no longer has. The server's
     * English sentence names the model id, but the pane shows the app's own instruction instead.
     */
    translateDefaultMissing:
      "The project's default model is not in its model list: add it back under Settings › Models, or pick another default model.",
    usedByAgents: (n: number): string =>
      n === 0 ? "not used yet" : n === 1 ? "used by 1 agent" : `used by ${n} agents`,
    /** Title on a disabled quick-start button: it pre-selects one of the plugin's skills on the currently selected agent, so the plugin has to be installed there first. */
    quickInvokeNeedsInstall: "Install this plugin on the current agent first to quick-start",
    /**
     * Why an install onto one Agent did not land, drawn under the button or the row that sent it
     * (install-refusal.ts): a refusal leaves the plugin where it was, so that control and its
     * button are the retry — and the Agent is named because the manage-installs Modal has one row
     * per Agent while the card follows the page's selection.
     */
    installRefused: (plugin: string, agent: string, reason: string) =>
      `Could not install ${plugin} to ${agent}: ${reason}`,
    installedToast: (plugin: string, agent: string): string => `Installed ${plugin} to ${agent}`,
    uninstalledToast: (plugin: string, agent: string): string =>
      `Uninstalled ${plugin} from ${agent}`,
    updateOutdated: (n: number): string => `Update available: update ${n} agent install(s)`,
    updateConfirmTitle: (name: string): string => `Update ${name}`,
    updateConfirmWarning: (name: string): string =>
      `Updating ${name} reinstalls the library copy over each agent's installed skill and hook files — any local edits are lost. Export a backup first if you need them.`,
    updatedToast: (plugin: string, n: number): string =>
      `Updated ${plugin} to the latest version (${n} agent(s))`,
    /** Uninstall confirmation: removing the installed copy deletes its files (local edits included). */
    uninstallConfirmTitle: (name: string): string => `Uninstall ${name}`,
    uninstallConfirmBody: (plugin: string, agent: string): string =>
      `Uninstall ${plugin} from ${agent}? Its installed skill and hook files (local edits included) will be deleted.`,
    /** Import actions in the page header (admin only — the plugin directory belongs to the server, not to a Project). */
    importUpload: "Upload plugin",
    importDownload: "Download from URL",
    /** Busy states: the upload one replaces the file-picker label, the download one its dialog's confirm button. */
    importUploading: "Uploading\u2026",
    importDownloading: "Downloading\u2026",
    /** Client-side refusal of a picked zip over the decoded-archive cap; the file is dropped unread, so the server's own 413 never has to be earned. */
    importTooLarge: (mb: number): string =>
      `A plugin archive cannot exceed ${mb} MB \u2014 compress it and try again`,
    /** The other way a pick never becomes an import request: the browser could not read the file at all. Same slot as importTooLarge. */
    importUnreadable: "That zip could not be read \u2014 please pick another file",
    /** The link at the foot of both import dialogs that opens the rules; see rulesTitle. */
    rulesLink: "Import and authoring rules",
    /** The dialog those rules now live in, where they used to be printed under the dialogs. */
    rulesTitle: "Plugin import and authoring rules",
    /**
     * The import rules, shown as one numbered block at the foot of BOTH dialogs: they are the
     * shape a plugin has to arrive in, not the property of one source, and a reader who opened
     * the wrong dialog should still learn them. Ordered, because the name is decided by a
     * precedence the reader has to walk (typed \u2192 URL \u2192 the archive's own layout), and that order
     * is the trap a repository URL sets: it carries the repository's name.
     */
    importRulesTitle: "Plugin import rules",
    importRules: [
      "The source is a local zip, or an address or npm package: a direct zip link, a GitHub repository (its default branch), a directory inside one (\u2026/tree/<ref>/<subdir>), or an npm package (@scope/name, @scope/name@1.2.3, npm:@scope/name \u2014 no version means `latest`).",
      "The archive must be a zip carrying plugin.json, or an npm tgz (the tarball the registry serves for that version, checked against the checksum it published); the plugin root is the shallowest directory holding plugin.json, and two of them at the same depth are refused.",
      "The name is taken in this order: what you type here \u2192 the name the source carries (a directory URL's last segment, a repository URL's repository name, an archive link's file name, an npm package's name without its scope) \u2192 the plugin root's directory name; letters, digits, underscores and hyphens only. Importing from a repository URL therefore installs it under the repository's name.",
      "Caps: an uploaded zip is at most 14 MB, a downloaded archive 32 MB and an npm tarball 64 MB once unpacked; after unpacking, only the plugin root counts \u2014 200 files, 5 MB each, 20 MB in total.",
      "A name a built-in plugin already holds cannot be imported (pick another); a user plugin of the same name is confirmed first, and overwriting replaces every one of its files.",
    ],
    /**
     * The other half, under it: what a plugin has to BE, rather than what the import does with
     * it. Written here rather than in any one plugin repository for the reason the rules exist
     * at all \u2014 a plugin outlives the repository it was published in, and the two rules that keep
     * being broken (account details and credentials inside the plugin) are broken by whoever is
     * writing one, who is looking at this surface and not at that repository's README.
     */
    authoringRulesTitle: "Plugin authoring rules",
    authoringRules: [
      "One directory per plugin, named after it; plugins share no files \u2014 copy what you need rather than reaching across.",
      "The directory carries plugin.json (description, version) and skills/<skill>/SKILL.md; to hand it to someone, zip it with the plugin name as the top-level directory.",
      "No account details inside a plugin: the AppID, keys, mail addresses and phone numbers belong to whoever installs it \u2014 read them from their memory or the environment, and make every script take them as an argument instead of defaulting to yours.",
      "No credentials in the plugin directory: private keys, tokens and cookies stay out.",
    ],
    /**
     * Local upload dialog: what the archive has to be, the picker that is its source field, the
     * file it will send, and the confirm. The dialog's title reuses importUpload.
     */
    uploadDesc:
      "A zip archive carrying plugin.json: at its root, or inside any one of its directories (the shallowest directory holding plugin.json becomes the plugin root).",
    uploadPickFile: "Choose a zip file",
    uploadPicked: (file: string): string => `Selected ${file}`,
    uploadAction: "Upload and import",
    /** Success toast of both imports; the library list and the directory line are re-read with it, which is how the new plugin appears. */
    importDoneToast: (name: string): string => `Imported the plugin ${name}`,
    /** Overwrite confirmation both imports raise on the 409 plugin_exists they answer with (the confirm resends the same request with overwrite: true). */
    importOverwriteTitle: "Overwrite the user plugin of that name",
    importOverwriteBody: (name: string): string =>
      `The user plugin \u201c${name}\u201d already exists. Overwriting replaces every one of its files (local edits included) and cannot be undone. Continue?`,
    importOverwriteAction: "Overwrite",
    /**
     * The name field both import dialogs carry. The label stays bare on purpose \u2014 the app's
     * marker rule is that a field with no red "*" is the optional one, and never that a label
     * says so (test/required-mark.test.ts) \u2014 while the hint says what leaving it empty does
     * and names the ONE case that needs a value: plugin.json at the very root of the zip, where
     * there is no directory to take a name from and the server refuses the request rather than
     * guessing one.
     */
    pluginNameLabel: "Plugin name",
    pluginNameHint:
      "When left empty, the plugin is named after the directory inside the archive that holds plugin.json; it is needed only when plugin.json sits at the very root of the zip, where there is no directory to name it after (the server refuses that request instead of inventing a name).",
    pluginNamePlaceholder: "my-plugin",
    /** Sits under the field, and holds the submit back, while the typed name breaks the rule the server applies to the directory a plugin is installed into. */
    pluginNameInvalid: "Letters, digits, underscores and hyphens only (^[A-Za-z0-9_-]+$).",
    /** Remote download dialog. */
    downloadTitle: "Download a plugin from a URL or npm",
    downloadUrlLabel: "Plugin URL or npm package name",
    downloadUrlHint:
      "A direct zip/tgz link, a GitHub repository URL (https://github.com/<owner>/<repo>, default branch) or a directory inside one (\u2026/tree/<ref>/<subdir>), or an npm package (@scope/name, @scope/name@1.2.3, npm:@scope/name \u2014 no version means `latest`)",
    downloadUrlPlaceholder:
      "@scope/name, https://github.com/<owner>/<repo> or https://\u2026/plugin.zip",
    downloadDesc:
      "The archive must carry plugin.json; for a GitHub repository or directory URL the shallowest directory containing plugin.json becomes the plugin root; for an npm package the server fetches the tarball of that version from the registry and checks the checksum it published.",
    downloadAction: "Download and import",
    /** "User" badge on a card whose plugin comes from the user plugin directory rather than the build. */
    userBadge: "User",
    userBadgeHint:
      "From the user plugin directory: exportable as a backup, imported and deleted by an admin",
    /** Card actions of a user plugin (a built-in plugin keeps today's actions only). */
    exportPlugin: "Export plugin",
    /** An export the download refused (plugin-export-refusal.ts), drawn under the row that asked. */
    exportRefused: (plugin: string, reason: string): string =>
      `The plugin ${plugin} was not exported as a zip — an export only reads, so nothing in it was changed: ${reason}`,
    deletePluginAction: "Delete plugin",
    deleteConfirmTitle: (name: string): string => `Delete ${name}`,
    deleteConfirmBody: (name: string): string =>
      `Delete the user plugin ${name}? Its directory is removed from disk and cannot be recovered.`,
    deletedToast: (name: string): string => `Deleted the plugin ${name}`,
    /** User plugin directory line under the title (path + copy button + count). */
    dirLabel: "User plugin directory",
    dirPathCopy: "Copy the directory path",
    dirCount: (n: number): string => (n === 1 ? "1 user plugin" : `${n} user plugins`),
    /** Count line at zero: worded rather than "0 user plugins", which reads like a fault. */
    dirEmpty: "No user plugins in it yet",
    /** The directory read failed: the line says so in words, since there is no path to show. */
    dirUnavailable: "Could not read the user plugin directory",
    /** Appended to the page's "?" for a non-admin, who sees no import or delete action. */
    adminOnly: "Only an admin can import or delete plugins.",
    /** Import and delete failures, keyed by the code the route answers with (pluginImportErrorText falls back to the server's own message for anything not named here). */
    importErrors: {
      plugin_exists: "A user plugin of that name already exists.",
      plugin_builtin:
        "A built-in plugin cannot be overwritten or deleted (import it under another name).",
      unsupported_url:
        "That address is not supported: use a direct zip/tgz link, a GitHub repository or directory URL, or an npm package name.",
      blocked_url: "That URL was refused (an internal address, or one that is not allowed).",
      download_failed: "The download failed \u2014 check that the URL is reachable.",
      npm_package_not_found: "npm has no such package.",
      npm_version_not_found:
        "npm has no such version; use an exact version or a dist-tag (such as latest).",
      npm_registry_failed: "Could not read npm \u2014 try again in a moment.",
      integrity_failed:
        "The archive that came back does not match the checksum the registry published; the import was refused.",
      invalid_plugin: "The archive carries no valid plugin.json.",
      plugin_too_large: "The plugin archive exceeds the server's size limit.",
    },
  },

  /** Agent settings "Hooks" tab (features/agents/hooks-tab.tsx): the hook packages installed on one agent — the list with its enable switch, the import modal (chat import / zip upload) and the export. The hook-point chips carry the bare point name (`stop`, `user_prompt`) and need no string. */
  hooks: {
    agentTabDesc:
      "Hook packages installed on this agent (agent_state/hooks/) — scripts the harness runs at the loop's hook points, e.g. after every Task. Uninstalling deletes the whole package directory.",
    agentTabEmpty: "No hook packages installed yet",
    /** Members see the switch state but cannot flip it (appended to the tab description). */
    readOnlyHint: "Only the Project owner can switch hooks on or off.",
    /** The agents page's hook-count stat (hover title / accessible name). */
    hookCount: (n: number): string => (n === 1 ? "1 hook package" : `${n} hook packages`),
    exportHook: "Export",
    /** An export the download refused (hook-export-refusal.ts), drawn under the row that asked. */
    exportRefused: (hook: string, reason: string): string =>
      `The hook package ${hook} was not exported as a zip — it is still installed on this Agent: ${reason}`,
    importHook: "Import hook",
    importChatTitle: "Recommended: import it by chatting with the agent",
    importChatWhy:
      "The agent reads the source in full, reviews every script and installs the package on this agent — more reliable than a bare upload.",
    importSourceLabel: "Hook source",
    importSourceHint:
      "A URL, a GitHub repository, a local path, a description, or another tool's hook config (such as the hooks block of a Claude Code settings.json)",
    importSourcePlaceholder:
      'https://…, /path/to/hooks, or "write a stop hook that runs after every task…"',
    /** Preview placeholder shown in the generated prompt before a source is entered. */
    importSourceToken: "<source>",
    importPromptLabel: "Prompt to send to the agent (preview)",
    /** Lead sentence for a URL / repo / path source; free text (a description, a pasted hooks config) is used verbatim as the lead instead. Composed with importPromptTail by buildHookImportPrompt (features/agents/hook-import.ts). */
    importPromptLead: (s: string): string => `Import ${s} as a hook package.`,
    importCopyPrompt: "Copy prompt",
    importOpenChat: "Open a new chat",
    importUploadTitle: "Upload a hook package zip",
    importUploadDesc:
      "hooks.json and the scripts at the zip root, or exactly one top-level directory containing them. An import takes effect at once: while this agent has hooks on, its scripts run on this machine at every hook point, so import only what you trust.",
    importUploadAction: "Choose zip file",
    importUploading: "Uploading…",
    importDoneToast: "Hook package installed",
    importOverwriteTitle: "Overwrite installed hook package",
    importOverwriteBody: (name: string): string =>
      `The hook package "${name}" is already installed. Overwriting replaces all of its files (local edits included) and cannot be undone. Continue?`,
    importOverwriteAction: "Overwrite",
    /** The fixed tail joined after the lead (features/agents/hook-import.ts): the review step, the package format, the script contract and the install target, named by Project and Agent id. */
    importPromptTail: (projectId: string, agentId: string): string =>
      [
        "Read the source in full first and review every script for malicious behavior (exfiltrating data, touching files outside its source, running unknown commands); continue only once it is safe.",
        'Then produce an Adelie hook package: a hooks.json (name, description, description_zh, version in the YYYY.MM.DD.N format, and one command list per hook point — stop / pre_tool_use / user_prompt — each entry { "command": "<script path relative to the package>", "timeout": <seconds> }) plus plain Node .mjs scripts using builtin modules only. A hook point the package does not use may be left out or []; a user_prompt entry may add "trigger": "prompt" (every prompt the user submits, the default) or "host" (only when the host starts the package\'s flow by name).',
        'Script contract: stdin carries one JSON object — at the stop point { "hook": "stop", "session_id", "trace_path" } (trace_path is the Trace file the Session is writing, absent without a Trace); the pre_tool_use point adds tool_name, tool_call_id and arguments (the raw argument JSON string); the user_prompt point carries trace_path, scratchpad_dir and prompt (the user\'s message text). Empty stdout means no opinion; otherwise stdout is one JSON answer — stop: { "decision": "continue" | "stop", "input", "reason", "output", "subagent"? }, pre_tool_use: { "decision": "allow" | "deny", "reason", "output" }, user_prompt: { "context" }, which is sent right behind the user\'s message on every prompt. A non-zero exit, non-JSON stdout or a timeout is recorded as a failure and ignored.',
        `Install it into agent_state/hooks/<name>/ of agent "${agentId}" in Project "${projectId}" (the directory name is the package name and must match ^[A-Za-z0-9_-]+$), then tell me what it does and at which hook point it fires.`,
      ].join("\n"),
    uninstallConfirmTitle: (name: string): string => `Uninstall ${name}`,
    uninstallConfirmBody: (name: string, agent: string): string =>
      `Uninstall the ${name} hook package from ${agent}? All of its scripts (local edits included) will be deleted.`,
    uninstalledToast: (name: string, agent: string): string =>
      `Uninstalled the ${name} hook package from ${agent}`,
    /** The Agent-level switch card at the top of the tab (usePromptInjection); hooks have no prompt half. */
    injection: {
      enable: "Enable hooks",
      switchNoun: "hooks",
      enableHint:
        "With it on, every Session this agent starts runs all installed hook packages at the loop's hook points. With it off, a new Session runs no hooks at all and the installed packages stay on disk. A Task already running keeps the setting it started with until its context is compacted.",
      savedToast: "Saved — takes effect from the next turn",
    },
  },

  pluginRegistry: {
    pageTitle: "Plugins",
    empty: "No plugins yet",
    specifierHint: "Package name, as a Project's plugin list names it",
    back: "Back to Plugins",
    readme: "Documentation",
    noReadme: "This plugin has no documentation yet.",
    notFound: "No such plugin.",
    repository: "Repository",
    homepage: "Homepage",
    authors: "Authors",
    license: "License",
    copySpecifier: "Copy specifier",
    installHint:
      "Two ways to install: a skills/hooks plugin goes to an agent (one click on the Plugins page); a server plugin is asked for by the current Project, with Install on its row.",
  },

  skills: {
    quickInvoke: "Quick start",
    quickInvokeText: (name: string): string => `use the ${name} skill`,
    selectAll: "Select all",
    selectNone: "Select none",
    selectedCount: (n: number): string => `${n} selected`,
    manageInstall: "Manage installs",
    manageInstallTitle: (name: string): string => `Manage installs: ${name}`,
    install: "Install",
    installed: "Installed",
    uninstall: "Uninstall",
    skillCount: (n: number): string => (n === 1 ? "1 skill" : `${n} skills`),
    /** The plugin library's per-agent update button, and the confirm buttons of every update dialog. */
    updateAction: "Update",
    /** Settings Skills tab: toast after uninstalling one skill. */
    uninstalledToast: (skill: string, agent: string): string =>
      `Uninstalled ${skill} from ${agent}`,
    /** Uninstall confirmation: removing the installed copy deletes its files (local edits included). */
    uninstallConfirmTitle: (name: string): string => `Uninstall ${name}`,
    uninstallConfirmBody: (skill: string, agent: string): string =>
      `Uninstall ${skill} from ${agent}? Its installed files (local edits included) will be deleted.`,
    /** Agent settings "Skills" tab (installed list + import modal). */
    agentTabDesc:
      "Skills installed on this agent (agent_state/skills/ — the files are the source of truth): metadata is injected into the system prompt and the body is read by the model on demand; uninstalling deletes the whole skill directory.",
    agentTabEmpty: "No skills installed yet",
    exportSkill: "Export",
    /** An export the download refused (skill-export-refusal.ts), drawn under the row that asked. */
    exportRefused: (skill: string, reason: string): string =>
      `The skill ${skill} was not exported as a zip — it is still installed on this Agent: ${reason}`,
    importSkill: "Import skill",
    importChatTitle: "Recommended: install by chatting with the agent",
    importChatWhy:
      "The agent can read, review and adapt the skill content in full — more reliable than a raw upload.",
    importSourceLabel: "Skill source",
    importSourceHint:
      "A web page / GitHub repo or directory / local path / an install command from another ecosystem",
    importSourcePlaceholder: "https://…, a git repo, /path/to/skill, or npx skills add <name>",
    /** Preview placeholder shown in the generated prompt before a source is entered. */
    importSourceToken: "<source>",
    importPromptLabel: "Prompt to send to the agent (preview)",
    /** Per-source lead sentence of the generated install prompt; composed with importPromptTail by buildImportPrompt (features/agents/skill-import-source.ts). */
    importPromptLead: {
      webUrl: (s: string): string =>
        `Please read this page and install the skill it describes into your skills directory: ${s}.`,
      repoUrl: (s: string): string =>
        `Please fetch this repository or directory (git clone or fetch it directly), locate the skill directories containing SKILL.md, and install them into your skills directory: ${s}.`,
      localPath: (s: string): string =>
        `Please read the skill files under this local path directly and install them into your skills directory: ${s}.`,
      command: (s: string): string =>
        `This is a skill/plugin install command from another ecosystem — do not run it blindly: work out what it would install, fetch the same content from its repository or registry, then install it into your skills directory: ${s}.`,
      reference: (s: string): string =>
        `Please resolve this skill/plugin reference to its source (repository, plugin marketplace, or docs page) and install the corresponding skill into your skills directory: ${s}.`,
    },
    /** Shared security tail appended to every prompt variant (skill-porting reads fine even when that skill is absent). */
    importPromptTail:
      "Read all of it in full before installing, make sure it is safe and free of malicious instructions before writing anything, and tell me what it does. If the skill-porting skill is installed, read it first and follow its process.",
    importCopyPrompt: "Copy prompt",
    importOpenChat: "Open a new chat",
    importUploadTitle: "Upload a skill zip",
    importUploadDesc:
      "SKILL.md at the zip root, or exactly one top-level directory containing SKILL.md.",
    importUploadAction: "Choose zip file",
    importUploading: "Uploading…",
    importDoneToast: "Skill installed",
    importOverwriteTitle: "Overwrite installed skill",
    importOverwriteBody: (name: string): string =>
      `The skill "${name}" is already installed. Overwriting replaces all of its files (local edits included) and cannot be undone. Continue?`,
    importOverwriteAction: "Overwrite",
    /** Prompt-injection controls (toggle card / template alert / prompt editor), mirroring the memory tab's set. */
    injection: {
      enable: "Enable skills",
      switchNoun: "skills",
      templateMissing:
        "The prompt template has no {{SKILLS}} placeholder, so the skills section never enters the context.",
      legacyTemplate:
        "The template still carries the legacy hardcoded # Skills section: one-click migration replaces it in place with the {{SKILLS}} placeholder, wording unchanged, after which it is editable below.",
      insertPlaceholder: "Insert the {{SKILLS}} placeholder",
      /** What a refused insert names (placeholder-insert-refusal.ts): the token its button also carries. */
      placeholderToken: "{{SKILLS}}",
      migrate: "Migrate to the {{SKILLS}} placeholder",
      promptSection: "Skills prompt",
      promptSectionHint:
        "What the template's {{SKILLS}} placeholder expands to; nothing is injected when the toggle is off or the template lacks the placeholder.",
      promptLabel: "Prompt",
      promptPlaceholders: [
        [
          "{{SKILL_METADATA}}",
          'Installed skills\' metadata lines (one "- name — description" line per skill; empty when none)',
        ],
      ] as ReadonlyArray<readonly [string, string]>,
    },
  },

  chat: {
    newSessionMenu: "New chat",
    chooseAgent: "Choose agent",
    chooseModel: "Choose model",
    thinkingLevel: "Thinking level",
    /** Tier names for the thinking-level controls: the wire value itself, so the label names the value actually sent (per maintainer request). `none` exists purely to display a stored legacy value — it is never offered as a choice (many models cannot disable thinking). */
    thinkingLevelNames: {
      none: "none",
      low: "low",
      medium: "medium",
      high: "high",
      xhigh: "xhigh",
      max: "max",
    },
    /** English has no trigger/menu split to make: the name above already IS the wire value, so a menu row annotating it would only repeat itself. Taking just the name (the second parameter is dropped) is how this locale says "same text on every surface". */
    thinkingLevelMenuName: (name: string): string => name,
    /** One line under the level card's coloured heading: what the chosen tier spends its effort on. */
    thinkingLevelHints: {
      none: "Answer without thinking",
      low: "Quick answers, barely any reasoning",
      medium: "A balance of speed and reasoning",
      high: "Reason it through before answering",
      xhigh: "Deeper reasoning",
      max: "Full effort, no step limit",
    } as Readonly<Record<string, string>>,
    /** The level card's top-right button: back to the built-in "medium" tier. */
    thinkingLevelReset: "Restore default",
    thinkingSwitchTitle: "Switch thinking level",
    thinkingSwitchBody: (to: string): string =>
      `Switch the thinking level to "${to}"? Switching mid-conversation lowers the prompt-cache hit rate and raises cost; compacting the context first is cheaper.`,
    thinkingSwitchBusyHint: "This conversation is still working — compaction has to wait for it.",
    thinkingSwitchCompactFirst: "Compact, then switch",
    thinkingSwitchConfirm: "Switch anyway",
    thinkingSwitchCompacting: "Compacting the context — the thinking level switches when it ends.",
    thinkingSwitchApplied: (to: string): string =>
      `Context compacted; thinking level switched to "${to}".`,
    thinkingSwitchCompactFailed:
      "The compaction did not finish; the thinking level was switched anyway.",
    thinkingSwitchCompactRefused: (still: string, reason: string): string =>
      `Could not compact the context first — the thinking level is still "${still}": ${reason}`,
    modelSwitchInSessionTitle: "Switch model",
    modelSwitchInSessionConfirm: "Compact and switch",
    /** Confirm label when the transcript is empty: nothing to compact, so it only switches. */
    modelSwitchInSessionDirectConfirm: "Switch",
    modelSwitchInSessionBody: (from: string, to: string): string =>
      `The context is compacted on the current model "${from}" first, and this conversation then continues on "${to}". If the compaction fails, it stays on "${from}".`,
    /** Body while the escape hatch is ticked: it contradicts the plain body's "stays on the current model", so the sentence follows the box. */
    modelSwitchInSessionBodyDiscard: (from: string, to: string): string =>
      `The context is compacted on the current model "${from}" first, and this conversation then continues on "${to}". If the compaction fails, the conversation still moves to "${to}", without a summary.`,
    modelSwitchInSessionDiscardFails: "Switch even if it cannot be compacted",
    modelSwitchInSessionDiscardFailsHint:
      "If the current model cannot compact this conversation (quota exhausted, credential rejected), switch to the model above anyway. The cost is the summary: the transcript stays, but the new model does not inherit the conversation's working memory.",
    modelSwitchInSessionDirectBody: (to: string): string =>
      `This conversation has no context yet, so it switches to "${to}" right away.`,
    modelSwitchInSessionCompactedBody: (to: string): string =>
      `The context was compacted or switched a moment ago and nothing has been said since, so nothing is compacted again: this conversation continues on "${to}" from there.`,
    modelSwitchInSessionStarted: (from: string, to: string): string =>
      `Compacting the context on "${from}" — the conversation moves to "${to}" when it finishes.`,
    modelSwitchInSessionSwitching: (to: string): string => `Switching to "${to}".`,
    modelSwitchInSessionApplied: (to: string): string => `Switched to "${to}".`,
    workspaceHere: "here",
    /** Why a listed machine cannot be picked — shown ON its row, where the question is asked. */
    workspaceMachineWhy: {
      "no-identity": "not identified",
    },
    workspaceAuto: "Temporary workspace",
    /** The finder's no-folder button; `workspaceTempRule` is its tooltip while the folder it would get is unknown. */
    workspaceClear: "Start in a temporary workspace",
    workspaceTempRule: "A new empty folder inside the agent's workspaces/ folder",
    /** The Workspace finder: the modal the Workspace pickers open (workspace-finder.tsx). */
    finder: {
      choose: "Choose",
      back: "Back",
      forward: "Forward",
      up: "Up",
      refresh: "Refresh",
      address: "Path",
      addressPlaceholder: "An absolute path, or one starting with ~",
      editPath: "Edit path",
      filter: "Filter",
      showSidebar: "Show sidebar",
      hideSidebar: "Hide sidebar",
      quickAccess: "Quick access",
      thisPc: "This PC",
      locations: "Locations",
      drives: {
        drive: "Local Disk",
        removable: "USB Drive",
        network: "Network Drive",
        optical: "CD Drive",
      },
      fileSystem: "File System",
      switchLocation: "Switch location",
      recent: "Recent",
      machines: "Machines",
      places: {
        desktop: "Desktop",
        documents: "Documents",
        downloads: "Downloads",
        pictures: "Pictures",
      },
      documentsMac: "Documents",
      addToQuickAccess: "Add to Quick access",
      removeFromQuickAccess: "Remove from Quick access",
      addCurrentToQuickAccess: "Add the current folder to Quick access",
      removeNamed: (name: string): string => `Remove ${name} from Quick access`,
      open: "Open",
      openFolder: (name: string): string => `Open ${name}`,
      newFolder: "New folder",
      newFolderName: "Folder name",
      newFolderHint: "Type a name and press Enter to create it, Escape to cancel",
      /** The context-menu row that removes one folder on this server. */
      deleteFolder: "Delete folder",
      /** Names the delete confirmation for assistive tech (the card itself has no title bar). */
      deleteFolderTitle: "Delete folder",
      /**
       * The delete confirmation: what goes, and the rule the server enforces — only an empty
       * folder can be removed, and there is no undo (nothing is moved to a trash).
       */
      deleteFolderConfirm: (name: string): string =>
        `Delete the folder "${name}"? Only an empty folder can be deleted — the server refuses one that still holds anything — and a deleted folder cannot be recovered.`,
      /** The toast after one was removed. */
      folderDeleted: (name: string): string => `Deleted the folder "${name}"`,
      chooseThis: "Choose this folder",
      chooseCurrent: "Choose the current folder",
      copyPath: "Copy path",
      /** Accessible name of the breadcrumb trail. */
      path: "Current path",
      columnName: "Name",
      columnModified: "Date modified",
      /** Tooltip on a file row: files are listed for context but cannot be picked. */
      fileNotSelectable: "Only folders can be chosen",
      empty: "This folder is empty",
      noMatch: (q: string): string => `Nothing here has "${q}" in its name`,
      deniedTitle: "Can't read this folder",
      denied: "The account running the server is not allowed to read this folder.",
      /**
       * macOS privacy protection refused the folder and this page cannot ask for it (a browser
       * tab, or another machine's listing): the process that reads it has to be allowed.
       */
      deniedMacServer:
        "macOS is blocking access to this folder. The process running the server has to be allowed: a server started from a terminal belongs to that terminal, so allow the terminal in System Settings → Privacy & Security → Files and Folders (or give it Full Disk Access), then retry.",
      /** The desktop app can ask: before it has (see allowAccess). */
      deniedMacAsk:
        "macOS is blocking access to this folder. Use “Allow access” to ask macOS for it, and allow it when macOS asks.",
      /** Asked, and the folder is still refused: a packaged app. */
      deniedMacRefused:
        "macOS did not allow it. If Adelie is not listed under Files and Folders, add it under Full Disk Access with +, then retry.",
      /** Asked, and the folder is still refused: a development instance, whose reads macOS charges to its terminal. */
      deniedMacRefusedDev:
        "This is an unpackaged development instance: macOS counts its file access against the terminal that started it. Allow that terminal under Files and Folders (or give it Full Disk Access), then retry.",
      /** Has the desktop app read the folder in its own name, which is what makes macOS ask. */
      allowAccess: "Allow access",
      /** The same button while the app's read waits for the user to answer macOS. */
      allowAccessWaiting: "Waiting for macOS…",
      /** "Allow access" itself was refused: the folder is still unreadable, and the box stays. */
      accessRefused: (reason: string): string =>
        `Could not ask the system for access to this folder; it is still unreadable: ${reason}`,
      /** "Open System Settings" itself was refused: the folder still has to be allowed by hand. */
      settingsRefused: (reason: string): string =>
        `Could not open System Settings; this folder still has to be allowed by hand: ${reason}`,
      /** Opens System Settings at the Privacy & Security pane the box names. */
      openSystemSettings: "Open System Settings",
      loadFailed: "Can't open this folder",
    },
    /** Sidebar conversation-list grouping toggle (workspace is the default) + workspace groups. */
    groupByWorkspace: "Group by workspace",
    groupByAgent: "Group by agent",
    groupByTime: "Group by time",
    /** Time-mode bucket names (last day / last month / older), by last activity. */
    timeGroups: {
      day: "Past day",
      month: "Past month",
      earlier: "Earlier",
    },
    /** Session-list section header controls: search / list settings / mode-dependent create (the created object follows the grouping mode). */
    searchSessions: "Search chats",
    searchSessionsPlaceholder: "Search chats…",
    searchClear: "Clear search",
    /** Zero hits: the filter only sees already-loaded conversations, so the copy says so rather than claiming none exist. */
    searchNoMatches: "No matches among loaded chats",
    listSettings: "List options",
    groupModeSection: "Group by",
    sortModeSection: "Sort by",
    sortManual: "Manual order",
    sortRecent: "Most recent",
    newWorkspaceEntity: "New workspace",
    /** A Workspace group's overflow (… right of the header "+"): browse its files and remove the group from the sidebar (every Workspace); a registry-backed group also renames its alias. */
    workspaceMenu: "Workspace options",
    renameWorkspace: "Rename workspace",
    renameWorkspaceLabel: "Name",
    renameWorkspaceHint: "Leave empty to use the folder name",
    deleteWorkspace: "Remove workspace",
    /** A Workspace group's "more" menu: the dock's Files panel on that directory. */
    browseWorkspaceFiles: "Browse files",
    deleteWorkspaceConfirm: (name: string) =>
      `Remove "${name}"? Nothing is deleted — the directory on disk and its chats stay as they are; the workspace group, chat rows and all, simply drops off the sidebar. Pick the folder again under "New workspace" to bring it back.`,
    tempWorkspaces: "Temporary workspaces",
    onMachine: (name: string, machine: string) => `${name} [SSH: ${machine}]`,
    machineTag: (machine: string) => `[SSH: ${machine}]`,
    newSessionInWorkspace: "New chat in this workspace",
    draftSubtitle: "The self-evolving agent that excels at AI development tasks",
    /**
     * A message did not go out: the text is still in the card, and for a draft's first message
     * nothing was written at all. One sentence for both screens (the draft page's and an existing
     * conversation's composer) — the key therefore names the message, not the screen.
     */
    sendRefused: (reason: string) => `Could not send this message: ${reason}`,
    /** Stop did not land: the run is still going, and the button is still the retry (see strings.ts). */
    stopRefused: (reason: string) => `Stop did not land; the run is still going: ${reason}`,
    /** A staged `/agent` handoff that did not get out (see strings.ts). */
    handoffRefused: (agent: string, reason: string) =>
      `Could not hand this message to ${agent}; this conversation is unchanged: ${reason}`,
    /** A staged `/model` fork that did not get out (see strings.ts). */
    modelSwitchRefused: (model: string, reason: string) =>
      `Could not open a new conversation on ${model}; this conversation is unchanged: ${reason}`,
    /** `/model` on a desk, where the write may have landed before the refusal (see strings.ts). */
    deskModelRefused: (model: string, reason: string) =>
      `Could not move this desk onto ${model}; the message was not sent, and the org chart is the record of the model the desk is on now: ${reason}`,
    /** `/compact` was refused and the context was left as it was (see strings.ts). */
    compactRefused: (reason: string) =>
      `Could not compact this context; this conversation is unchanged: ${reason}`,
    /**
     * A picked thinking level was refused: the control still reads the level it read before, so the
     * sentence says the pick did not take. `forAgent` is set where the write goes through to the
     * Agent's settings (the draft's picker), which is a wider change than this one conversation.
     */
    thinkingLevelRefused: (reason: string, forAgent?: boolean) =>
      forAgent
        ? `Could not change the thinking level (also the Agent's default, unchanged): ${reason}`
        : `Could not change the thinking level: ${reason}`,
    /**
     * A picked permission preset (or approval mode) was refused: the button re-reads the Session and
     * therefore shows the old level again, so the sentence says the pick did not take and that the
     * Session kept what it had — the route writes nothing at all when it refuses.
     */
    permissionRefused: (reason: string) =>
      `Could not change the permission (the Session keeps the one it had): ${reason}`,
    /** Second tooltip line on a shortcut row: the click fills the composer, it does not send. */
    shortcutFillHint: "Click to fill the composer — edit it if you like, then send",
    /** The draft screen's saved-prompt folder: prompts the user wrote and saved, stored per user on the server. */
    shortcuts: {
      folder: "My shortcuts",
      new: "New shortcut",
      newFromComposer: "Starts from whatever is in the composer",
      createTitle: "New shortcut",
      editTitle: "Edit shortcut",
      titleLabel: "Name",
      titleHint: (max: number) => `At most ${max} characters`,
      promptLabel: "Prompt",
      promptHint: (max: number) => `At most ${max} characters`,
      promptInfo:
        "Clicking this shortcut puts the text into the composer verbatim and sends nothing; Skills stay a separate pick in the composer.",
      titleTooLong: (max: number) => `The name may be at most ${max} characters`,
      promptTooLong: (max: number) => `The prompt may be at most ${max} characters`,
      deleteTitle: "Delete shortcut",
      deleteConfirm: (title: string) =>
        `Delete "${title}"? The shortcut disappears from every device you use.`,
    },
    sessionList: "Sessions",
    sessionListByMode: { workspace: "Workspaces", agent: "Agents", time: "Recent" },
    defaultSessionTitle: "New chat",
    agent: "Agent",
    model: "Model",
    workspace: "Workspace",
    approvalMode: "Approval mode",
    /** The composer's permission button: one colored shield for the level, a menu of Fs / Network / More. */
    permission: {
      label: "Permissions",
      levels: {
        all: "Full access",
        partial: "Partial",
        "read-only": "Read only",
        off: "Off",
      } as Record<string, string>,
      fs: "Filesystem",
      fsModes: {
        "read-only": "Read only",
        "workspace-write": "Workspace write",
        "danger-full-access": "Full access",
      } as Record<string, string>,
      network: "Network",
      networkModes: {
        open: "Full access",
        local: "Local network (localhost only)",
        none: "No network",
      } as Record<string, string>,
      unsupported: "Not supported",
      localUnsupported: "No sandbox backend on this machine can limit the network to localhost",
      /** The short note beside a level nothing can enforce because no backend is installed. */
      notInstalled: "Not installed",
      noBackend:
        "No sandbox backend is installed on this server, so commands cannot be confined. An administrator can enable this platform's backend on the Plugins page (More…).",
      /** `backends`: the backends in use, as the server names them (absent from an older server). */
      noNetworkUnsupported: (backends?: string) =>
        `The sandbox on this machine confines files only${backends !== undefined ? ` (${backends} does not isolate the network)` : ""}, so it cannot cut the network off`,
      maskUnsupported: (backends?: string) =>
        `This session hides masked paths from its commands, and no sandbox backend on this machine can${backends !== undefined ? ` (${backends} cannot mask paths)` : ""}, so every command would be refused. An administrator can clear the masked paths on the Sandbox card (More…).`,
      /** The short note beside a level whose enabled backend failed its check. */
      notAvailable: "Unavailable",
      /** The short note beside a preset wider than the server's sandbox settings, for a non-admin. */
      adminOnly: "Admin only",
      aboveCeiling:
        "Exceeds this server's sandbox ceiling: only an administrator can give a Session this much access.",
      backendUnavailable: (name: string, reason: string) =>
        `The sandbox backend ${name} is enabled but not in use: ${reason}. An administrator can fix this on the Sandbox card (More…).`,
      more: "More…",
      approval: "Approval",
      /** The button's name for a level no preset matches (set from the full settings, or by an older client). */
      custom: "Custom",
      /** The menu's top line when the Session's policy holds what no preset shows. */
      advancedActive: "Advanced settings in effect",
      advancedHint:
        "This Session also has masked paths or a read-only temp directory, set from the Sandbox card; picking a preset keeps them.",
      /** A preset's hover text: what it blocks, what it allows, and whether this machine can enforce it. */
      blocks: "Blocks",
      allows: "Allows",
      nothing: "nothing",
      enforceable: "This machine can enforce it.",
      needsNoBackend: "Needs no sandbox backend.",
      effects: {
        "write-outside-workspace": "writing outside the workspace",
        "write-anywhere": "writing any file",
        network: "all network access",
        "network-beyond-localhost": "network beyond localhost",
        "unasked-calls": "tool calls without asking (each one asks first)",
        "unasked-writes": "writes without asking (a call that may write asks first)",
        "every-call": "every tool call (all denied)",
        "files-everywhere": "reading and writing any file",
        "files-in-workspace": "writing inside the workspace",
        "read-files": "reading files",
        "network-open": "the full network",
        localhost: "this machine's localhost",
        "calls-unasked": "every tool call, unasked",
        "reads-unasked": "read-only calls, unasked",
      } as Record<string, string>,
    },
    approvalModeNames: {
      "allow-all": "Approve everything",
      "deny-all": "Deny everything",
      "read-only": "Approve read-only",
      "always-ask": "Ask every time",
    } as Record<string, string>,
    approvalModes: {
      "allow-all": "Approve everything (allow-all)",
      "deny-all": "Deny everything (deny-all)",
      "read-only": "Approve read-only (read-only)",
      "always-ask": "Ask every time (always-ask)",
    } as Record<string, string>,
    statusRunning: "Running",
    statusCompacting: "Compacting",
    /** Settled Session that finished since the user last opened it (the unread dot; a Session already read shows no glyph, so it needs no label). */
    statusCompletedUnread: "Done, unread",
    /** The background-task mark on a session row and the chat header's count: background processes plus background subagents still running. */
    backgroundTasks: (n: number) => (n === 1 ? "1 background task" : `${n} background tasks`),
    /** The session row's alarm clock: at least one enabled scheduled task is bound to this conversation (a paused one draws no mark). */
    sessionScheduled: "Has a scheduled task still to fire",
    /** The tool row's marker for the ONE call whose work went to the background — launched with `run_in_background`, or moved there by the user — rather than for a count. Bracketed, like the row's other outcome markers. */
    backgroundCall: "[Background]",
    /** The tool row's inline text action, shown while the call is executing (also its accessible name). */
    sendToBackground: "Send to background",
    /** Its tooltip: what the click does to the call and to the conversation. */
    sendToBackgroundHint:
      "Send this call to the background; the conversation carries on, and its completion arrives as a background notice.",
    /** The line under a tool row whose "send to background" was refused; the action beside it is still there to press again. */
    backgroundMoveRefused: (reason: string) =>
      `Couldn't send this call to the background: ${reason}`,
    /** The line inside a waiting call's approval block when its decision was refused; both buttons are still there to press again. Names the decision, because the two sit side by side. */
    approvalAnswerRefused: (decision: string, reason: string) =>
      `Couldn't hand your “${decision}” decision to the server; this call is still waiting on you: ${reason}`,
    pendingApprovals: (n: number) => `${n} pending approval${n > 1 ? "s" : ""}`,
    jumpToLatest: "Jump to latest",
    /** Top-of-stream affordance while the previous history window is being fetched (scroll-up backfill). */
    loadingEarlier: "Loading earlier messages…",
    /** Top-of-stream affordance after a backfill failure: click to retry fetching the previous window. */
    loadEarlierRetry: "Failed to load earlier messages — click to retry",
    /** Top-of-stream marker once the loaded history reaches the very beginning (shown only after a backfill happened). */
    historyBeginning: "Beginning of conversation",
    /** Conversation minimap (tick rail over the stream's left gutter): rail aria-label. */
    outlineTitle: "Outline",
    /** Tick accessible name: turn number + the question (or the no-text placeholder). */
    outlineTickLabel: (n: number, question: string) => `Turn ${n}: ${question}`,
    /** Entry label when the prompt had no text body (image / attachment-only message). */
    outlineNoText: "(image or attachment)",
    /** Answer-preview placeholder while the latest turn is still running with no reply text yet. */
    outlineAnswering: "Answering…",
    inputPlaceholder: "Type a message. Enter to send, Shift+Enter for newline, paste images",
    inputPlaceholderShort: "Type a message…",
    /** Placeholder while a Task is running (mid-run steering): the message is delivered between turns with the next request. */
    steerPlaceholder: "Message the running agent — delivered with the next turn",
    steerPlaceholderShort: "Message the running agent…",
    steerSend: "Send to the running agent",
    /** Queued hint shown after a successful steer, until the steering message appears in the stream. */
    steerQueuedIndicator: "Steering queued — delivered with the next turn",
    /** Same hint, with the queued message's content (from the server's undelivered-steering mirror; survives reloads). */
    steerQueuedItem: (content: string) =>
      `Steering queued — delivered with the next turn: ${content}`,
    /** Label of the [user_steering] chip (a mid-run user message delivered between turns). */
    userSteering: "User steering",
    /** Mid-run send-mode setting: steer (delivered mid-run) vs follow-up (queued until the run ends). */
    steerModeLabel: "Mid-run send mode",
    steerModeSteer: "Steer",
    steerModeSteerHint: "Steer now: delivered to the running agent with the next turn",
    steerModeFollowUp: "Queue",
    steerModeFollowUpHint:
      "Queue a follow-up: sent automatically as a new message when this run finishes",
    followUpPlaceholder: "Queue as the next message — sent automatically when this run finishes",
    followUpPlaceholderShort: "Queue as the next message…",
    followUpSend: "Queue as the next message",
    /** Server-side queued follow-up count (auto-sent once the current run finishes). */
    followUpQueuedChip: (n: number) =>
      `${n} follow-up ${n === 1 ? "message" : "messages"} queued — sent when this run finishes`,
    /** One queued follow-up's hint line, with its content (per-entry variant of followUpQueuedChip). */
    followUpQueuedItem: (content: string) =>
      `Follow-up queued — sent when this run finishes: ${content}`,
    /** Accessible name of the recall control on a queued steering / follow-up line — it is icon-only (a curved-back arrow), so this is what names it for screen readers (#287). */
    recallQueued: "Recall",
    /** Its tooltip: what the icon does, spelled out. */
    recallQueuedTitle: "Recall to the input box to edit and resend",
    /**
     * A refused recall, drawn under the queued line whose button was pressed. The line itself is
     * right above and still shows the content, so the sentence only adds the reason — which is
     * also the one thing that can say whether the message is still queued (a 5xx) or has just
     * gone out (the server's `not_pending` / `follow_up_started`).
     */
    recallQueuedRefused: (reason: string): string =>
      `Could not recall this queued message: ${reason}`,
    send: "Send",
    stop: "Stop",
    compact: "Compact context",
    approve: "Allow",
    deny: "Deny",
    decisionAllow: "Approved",
    decisionDeny: "Denied",
    decisionManual: "manual",
    decisionAuto: "auto",
    decisionPolicy: "policy",
    thinking: "Thinking",
    subagent: "Subagent",
    subagentRunning: "Running",
    /**
     * Abort banner (user interruptions only). The cause localizes from `errorCode`;
     * `errorMessage` (raw, untranslatable) rides verbatim. A legacy Trace without a code
     * renders its English `reason` prose as-is.
     */
    aborted: (item?: { errorCode?: string; errorMessage?: string; reason?: string }) => {
      const cause =
        item?.errorCode === "user_abort"
          ? "aborted by user"
          : item?.errorCode === "backoff_interrupted"
            ? "aborted during reconnect backoff"
            : item?.errorCode === "compaction_interrupted"
              ? "aborted during compaction"
              : (item?.errorCode ?? item?.reason ?? "");
      const text = cause ? `${cause}${item?.errorMessage ? `: ${item.errorMessage}` : ""}` : "";
      return `[Aborted]${text ? `: ${text}` : ""}`;
    },
    /**
     * Reconnect hint line; `secondsLeft` (waiting state only) switches to the live-countdown
     * wording. `retryable` is the live status; the finer spellings only appear when
     * replaying Traces written before the stop-reason convergence.
     */
    reconnect: (
      status: "retryable" | "failed" | "timeout" | "malformed",
      state: "waiting" | "retried" | "gaveUp",
      attempt: number,
      secondsLeft?: number,
      errorMessage?: string,
      errorCode?: string,
    ) => {
      // The live protocol carries the classified cause on error_code; the legacy status
      // spellings (failed/timeout/malformed) say the same thing for pre-convergence Traces.
      const kind = errorCode ?? status;
      const cause =
        kind === "timeout"
          ? "Connection timed out"
          : kind === "malformed"
            ? "Response incomplete or unparseable"
            : kind === "network"
              ? "Network or service temporarily unavailable"
              : kind === "rate_limited"
                ? "The model provider rate-limited the request or its quota is exhausted"
                : kind === "failed"
                  ? "The model provider returned an error"
                  : "The request failed";
      const action =
        state === "gaveUp"
          ? `giving up after attempt ${attempt}${errorMessage ? `: ${errorMessage}` : ""}`
          : state === "retried"
            ? `retry #${attempt} sent`
            : secondsLeft !== undefined
              ? `retry #${attempt} in ${secondsLeft}s…`
              : `starting retry #${attempt}…`;
      return `[Retry] ${cause}; ${action}`;
    },
    /** Run-ending LLM failure banner (request_end status fatal); the provider's error text rides verbatim. */
    llmError: (errorMessage?: string) =>
      `[Error]: llm request error${errorMessage ? `: ${errorMessage}` : ""}`,
    /** "Retry now" on the reconnect countdown (skips the remaining backoff wait). */
    reconnectRetryNow: "Retry now",
    /** "Give up" on the reconnect countdown (the ordinary session abort). */
    reconnectGiveUp: "Give up",
    imageAlt: "Image uploaded by user",
    toolImageAlt: "Image from tool output",
    /** Accessible name of a video the person sent (a `<video>` has no `alt`; this is its label). */
    videoLabel: "Video uploaded by user",
    imagesAsPathHint:
      "This model cannot view images directly: on send, images are saved to the session scratchpad and passed as file paths (viewed via read_file)",
    videosAsPathHint:
      "This model cannot watch videos directly: on send, the clip is saved to the session scratchpad and passed as a file path (viewed via read_file)",
    infoPanel: "Session info",
    sessionStats: "Stats",
    /** Info-dropdown Session id row: the id itself is a click-to-copy button. */
    sessionIdLabel: "Session id",
    copySessionId: "Copy Session ID",
    /** Info-dropdown list of background processes the conversation started, and its per-row actions (Stop on running rows, Remove on exited ones). */
    processList: "Processes",
    processStop: "Stop",
    processExited: "exited",
    processRemove: "Remove",
    /** Remove button tooltip: removal also drops the output captured from that process. */
    processRemoveHint: "Remove this entry — the output captured from it is discarded too",
    /** The list heading's text action: removes every exited entry at once; its hint says the captured output goes too. */
    processClearExited: "Clear exited",
    processClearExitedHint:
      "Clear every exited process — the output captured from them is discarded too",
    /** Details card: a refused process action keeps its sentence there until the next attempt or Session switch. */
    processStopRefused: (reason: string) =>
      `Could not stop this background process; it is still running: ${reason}`,
    processRemoveRefused: (reason: string) =>
      `Could not remove this exited process; it is still listed: ${reason}`,
    processClearExitedRefused: (reason: string) =>
      `Could not clear the exited processes; the list is unchanged: ${reason}`,
    statTokens: "Total Tokens",
    /** Info-dropdown stats list: the tokens bullet's label and its cache-hit-rate parenthetical (rate = cacheRead ÷ all input, e.g. "68%"). */
    statTotalTokens: "Total Tokens",
    statCacheHit: (pct: string) => `cache hit rate ${pct}`,
    statElapsed: "Elapsed",
    statElapsedSplit: (apiMs: string, toolMs: string): string => `API ${apiMs}, tools ${toolMs}`,
    statInput: "Input tokens",
    statCached: "cached",
    statOutput: "Output tokens",
    statTps: "Output TPS",
    /**
     * The inline request line under an assistant reply (features/network/net-inline-row.tsx):
     * how many HTTP / stream requests this turn made, its model calls, and how long it took.
     * Clicking it opens the turn's group in the Network panel.
     */
    netRequestsLine: (requests: number, models: number, duration: string): string =>
      `${requests} request${requests === 1 ? "" : "s"}${models > 0 ? ` · ${models} model call${models === 1 ? "" : "s"}` : ""} · ${duration}`,
    netRequestsTooltip: "See this turn's requests in the Network panel",
    /** Copied-stats-line parenthesis wrappers around the cached amount (ASCII with a leading space for en). */
    statParenOpen: " (",
    statParenClose: ")",
    noSessions: "No Sessions yet",
    /** The routed conversation is on a machine with no connection held: not gone, just out of reach from here. */
    sessionOnOfflineMachine: (machine: string) =>
      `This conversation is on ${machine}, which is not connected right now.`,
    sessionOnOfflineMachineUnknown:
      "This conversation is on a machine that is not connected right now.",
    sessionOfflineHint: "It will open as soon as the connection is back.",
    /**
     * The stalled-stream strip above the composer (features/chat/stream-stalled-banner.tsx):
     * the live stream is not delivering, so the page refetches the conversation on a timer.
     * It names what the page is doing, not which layer failed — the reader's question is
     * whether the conversation still works.
     */
    streamStalled: "The live connection dropped — refreshing on a timer",
    emptyStream: "Send a message to start the conversation",
    historyLoadFailed: "Failed to load history",
    statsLabel: "Stats",
    removeImage: "Remove image",
    preparingImages: (n: number) => (n === 1 ? "Preparing 1 image…" : `Preparing ${n} images…`),
    removeVideo: "Remove video",
    openAgents: "Agents panel",
    /** Panel switcher (chat toolbar top-right): the "create" dropdown and its pin toggles. */
    workspacePanel: "Files",
    filesInMessage: (n: number) => `${n} ${n === 1 ? "file" : "files"}`,
    imagesInMessage: (n: number) => `${n} ${n === 1 ? "image" : "images"}`,
    videosInMessage: (n: number) => `${n} ${n === 1 ? "video" : "videos"}`,
    openPreview: "Click to preview",
    showMoreFiles: (n: number) => `Show ${n} more ${n === 1 ? "file" : "files"}`,
    showLess: "Show less",
    /**
     * What a conversation can do with a picture a reply points at, once the picture is open in the
     * lightbox: the two buttons' words, and the instruction each one carries (see
     * lib/image-actions.ts). The instruction IS the message — the App has no image endpoint of its
     * own — and `path` is the picture as the reply named it, relative to the Workspace.
     */
    imageAction: {
      layers: "Split into layers",
      redraw: "Redraw from this one",
      layersPrompt: (path: string) =>
        `Using the seedream skill, split \`${path}\` in the Workspace into layers (--layers), writing the base image and every transparent layer PNG back into the Workspace.`,
      redrawPrompt: (path: string) =>
        `Using the seedream skill, make another version of \`${path}\` in the Workspace, with it as the reference image: `,
      /**
       * The layer split's turn did not get out (see lib/image-actions.ts): the picture's bar draws
       * this under itself, where the button that posted it still is. Nothing ran — the message never
       * reached the Agent, so the Workspace holds the same files it did.
       */
      refused: (reason: string) =>
        `Couldn't split this picture into layers, and no message was sent: ${reason}`,
    },
    memoryChangesTitle: (n: number) => `${n} memory ${n === 1 ? "update" : "updates"}`,
    memoryScopeWorkspace: (key: string) => `Workspace memory (${key})`,
    memoryOpWrite: "Wrote",
    memoryOpEdit: "Edited",
    memoryViewTitle: "Memory",
    memoryChangedMark: "Changed in this conversation",
    memoryContentUnavailable: "Content unavailable (the file may have been moved or deleted)",
    memoryRowOpen: "View content",
    /** The memory-change card header's text action: opens the Memory panel on its list (a visible label rather than a second brain glyph beside the card's own). */
    memoryOpenList: "Open memory list",
    memoryBack: "Back to the list",
    memoryEmptyAll: "No memory yet — say “remember …” in a chat to have the agent save one",
    /** Visible label on the Memory panel's header link (not a tooltip-only glyph): says what the click does and where it lands. */
    openAgentMemory: "Manage in agent settings",
    memoryShowMore: (n: number) => `Show ${n} more`,
    /** Sidebar group pagination (#139): the pager's step buttons and the "2/5" readout's accessible name. */
    prevGroupPage: "Previous groups",
    nextGroupPage: "Next groups",
    groupPagePosition: (page: number, total: number) => `Page ${page} of ${total}`,
    contextUsage: "Context usage",
    contextUnknown: "Context usage: unknown until the next request reports it",
    contextComposition: "Context composition",
    contextPartSystemPrompt: "System prompt",
    contextPartToolDefs: "Tool definitions",
    contextPartUserMessages: "User messages",
    contextPartAssistantMessages: "Model messages",
    contextPartToolRequests: "Tool requests",
    contextPartToolResults: "Tool results",
    contextTopTools: "Top 5 tools",
    contextWindowIs: (n: string): string => `Max context ${n}`,
    contextTopToolsHint:
      "Ranked by the context each tool's calls and results occupy (definitions count under “Tool definitions”)",
    contextTopFiles: "Top 5 files",
    contextTopFilesHint:
      "Ranked by the context each file's read_file / edit_file / write_file calls and results occupy; hover a row for the full path",
    contextRankLabel: "Ranking",
    contextRankTools: "Tools",
    contextRankFiles: "Files",
    contextNoFileTraffic: "No file traffic in this context",
    contextUnknownHint:
      "Just compacted — the next request reports the usage, and the composition with it",
    contextBreakdownEmpty: "Nothing in the current context to break down yet",
    contextBreakdownFailed: "Could not read the context composition",
    contextThresholdCutter: "Compaction threshold",
    contextThresholdHover: (n: string): string => `Compaction threshold ${n} (drag to adjust)`,
    /** Tooltip of the hatched stretch of the bar past the cutter: room the model has, unusable before compaction fires. */
    contextBeyondThreshold:
      "Room past the compaction threshold: compaction fires first, so this part is not usable yet",
    contextThresholdTitle: "Change the compaction threshold",
    contextThresholdBody: (agentName: string, old: string): string =>
      `Change ${agentName}'s compaction threshold from ${old} to the value below? It takes effect immediately, including the running conversation.`,
    contextThresholdField: "Compaction threshold (tokens)",
    contextThresholdInvalid: "Must be a whole number above 0",
    contextThresholdCapped: (n: string): string =>
      `Above the model window — the threshold in force will be ${n}`,
    contextThresholdSaved: (n: string): string =>
      `Compaction threshold changed to ${n}; it applies immediately`,
    /** Refused write, drawn inside the confirmation that asked: n = the threshold that was asked for, reason = the server's words (or ours). */
    contextThresholdRefused: (n: string, reason: string): string =>
      `The compaction threshold was not changed to ${n} — the Agent still has the old value: ${reason}`,
    contextWindowUnderThreshold: (n: string, m: string): string =>
      `This model's context window ${n} is smaller than this agent's compaction threshold ${m}, so compaction actually fires at the edge of the window. Drag the dashed mark in the context panel, or set the threshold below the window in the agent settings — it applies immediately.`,
    contextWindowUnderThresholdAction: "Open agent settings",
    contextWindowUnderThresholdDismiss: "Dismiss",
    slashHint: "Type / for commands",
    switchAgent: "Hand off to another agent — opens a new session on send",
    switchAgentTitle: "Choose agent",
    agentSearchPlaceholder: "Search agents: id / name",
    agentsNoMatch: "No matching agents",
    handoffTargetTitle: (agent: string) => `Sending hands this conversation to ${agent}`,
    handoffRemove: "Remove handoff target",
    skillsSelect: "Skills",
    skillRemove: "Remove skill",
    skillsSearchPlaceholder: "Search skills",
    skillsNoMatch: "No matching skills",
    skillsEmptyHint: "No skills installed yet — add some from the skill library",
    skillsAutoMessage: (names: string[]): string =>
      names.length === 1 ? `use the ${names[0]} skill` : `use the ${names.join(", ")} skills`,
    handoffFrom: (agent: string) => `Handed off from ${agent}'s conversation`,
    handoffBack: (title?: string) =>
      title ? `Back to the original conversation: ${title}` : "Back to the original conversation",
    switchModel:
      "New conversation on another model — sending opens a new session that continues this one; this conversation stays as it is",
    switchModelTitle: "New conversation on another model",
    modelSwitchTargetTitle: (model: string) =>
      `Sending opens a new conversation on ${model} that continues this one; this conversation stays as it is`,
    modelSwitchRemove: "Remove the model for the new conversation",
    modelSwitchBusyHint:
      "The new conversation waits for this turn to finish: it continues from this session's record",
    modelSwitchFrom: (prevModel?: string) =>
      prevModel
        ? `New conversation on another model (was ${prevModel}) — continues the original`
        : "New conversation on another model — continues the original",
    modelSwitchAutoMessage: "Continue this conversation on the new model",
    scheduledFrom: (name: string) => `Triggered by scheduled task "${name}"`,
    /** `[org_trigger]` banner: what the organization scheduler sent this desk or ticket session, folded into one line. */
    orgTriggerFrom: (org: string): string => `Triggered by organization "${org}"`,
    orgTriggerKinds: {
      init: "Initialization",
      event: "Calendar event",
      mention: "Channel mention",
      ticket_notice: "Ticket notice",
      ticket_work: "Ticket work",
    } as Record<string, string>,
    orgTriggerBudget: (budget: string): string => `budget ${budget}`,
    /** One-line notice of a `[background_task_done]` harness message (run_in_background completion): the collapsed row's whole label. */
    backgroundDone: (kind: "command" | "subagent", status: "completed" | "failed" | "stopped") => {
      const what = kind === "command" ? "Background command" : "Background task";
      if (status === "stopped") return `${what} stopped`;
      return status === "completed" ? `${what} finished` : `${what} failed`;
    },
    emptyGreeting: "Start a new conversation",
    /** Unified step-row titles (same header idiom as workRunning/workDone). */
    mcpConnectTitle: "MCP connect",
    mcpServerList: (servers: string[]): string => servers.join(", "),
    /** One-line result detail: tool count, plus the NAMES of failed servers (reasons live in the expanded server groups). */
    mcpConnectResult: (toolCount: number, failed: string[]): string => {
      const parts: string[] = [];
      if (toolCount > 0 || failed.length === 0) {
        parts.push(`${toolCount} tool${toolCount === 1 ? "" : "s"} discovered`);
      }
      if (failed.length > 0) parts.push(`unavailable: ${failed.join(", ")}`);
      return parts.join("; ");
    },
    /** Per-server group row meta inside the expanded connect row. */
    mcpToolsCount: (n: number): string => `${n} tool${n === 1 ? "" : "s"}`,
    mcpServerFailed: "connection failed",
    mcpConnectAborted: "interrupted — reconnects on the next send",
    compactionTitle: (mode: string): string => (mode === "discard" ? "Clear" : "Compaction"),
    compactionRunning: (mode: string): string => (mode === "discard" ? "Clearing" : "Compacting"),
    compactionDone: (mode: string): string => (mode === "discard" ? "Cleared" : "Compacted"),
    compactionResult: "Result",
    modelChanged: (from: string, to: string): string => `Model switched · ${from} → ${to}`,
    compactionFailed: (status: string, errorMessage?: string): string => {
      if (status === "aborted") return "aborted, keeping current context";
      const detail = errorMessage !== undefined ? ` (${errorMessage})` : "";
      // retryable = abandoned this time, the standing trigger retries it; fatal = a config
      // or credential change has to come first. Legacy Traces spell both "failed".
      if (status === "retryable") {
        return `failed${detail}, keeping current context; retries at the next trigger`;
      }
      if (status === "fatal") {
        return `failed${detail}, keeping current context; fix the model configuration to retry`;
      }
      return `failed${detail}, keeping current context`;
    },
    unknownTool: "(unknown tool)",
    /**
     * Short display names for the built-in tools, keyed by the name the model calls them
     * by. The tool-call card shows these while the Appearance switch is on; a tool absent
     * from this table (MCP tools, names only older Traces carry) renders as itself.
     */
    toolAliases: {
      read_file: "read",
      write_file: "write",
      edit_file: "edit",
      exec_command: "exec",
      input_command: "follow",
      run_subagent: "subagent",
      input_subagent: "communicate",
    } as Record<string, string>,
    workRunning: "Running",
    workDone: "Done",
    workGroupSteps: (n: number) => `${n} ${n === 1 ? "step" : "steps"}`,
    approvalWaiting: "awaiting approval",
    copyCode: "Copy code",
    copyReply: "Copy reply",
    copyReplyPlain: "Copy as plain text",
    forkSession: "Fork chat from here",
    forkSessionConfirmBody:
      "This copies the conversation up to this reply into a new chat. The original chat stays unchanged.",
    forkSessionConfirmAction: "Fork",
    forkSessionFailed: "This reply could not be located. Refresh and try again.",
    copyMessage: "Copy message",
    deleteSession: "Delete chat",
    /**
     * The strip in a conversation the Agents page's "Create with AI" dialog started, once that
     * run has settled (see features/chat/agent-creation-notice.tsx).
     */
    agentCreationNoticeTitle: "This chat was only for creating an agent",
    agentCreationNoticeBody:
      "Once the agent is built it has no other use, so it can be deleted — start talking to the agent from the New chat button on its card on the Agents page.",
    agentCreationNoticeKeep: "Keep",
    renameSession: "Rename chat",
    renameSessionLabel: "Title",
    deleteSessionConfirm: (title: string) =>
      `Delete "${title}"? Its messages and Trace will be removed permanently.`,
    /** Parked draft conversations (unsent new chats living in the sidebar list — see draft-sessions.ts). */
    draftGroup: "Drafts",
    draftUntitled: "(untitled draft)",
    deleteDraft: "Delete draft",
    deleteDraftConfirm: (title: string) =>
      `Delete draft "${title}"? Unsent content will be discarded.`,
    archiveSession: "Archive",
    unarchiveSession: "Unarchive",
    /**
     * Batch processing on the conversation list: the header control beside Search chats turns every
     * row into a picker, the bar above the list acts on the ticked ones, and leaving the mode
     * drops the ticks. (Same shape as the requirement box's batch bar.)
     */
    batchSelect: "Batch actions",
    batchSelectRow: (title: string) => `Select "${title}"`,
    batchCount: (n: number) => `${n} selected`,
    batchArchive: "Archive selected",
    batchUnarchive: "Unarchive selected",
    batchDelete: "Delete selected",
    batchClear: "Clear selection",
    batchArchiveDone: (n: number) => `Archived ${n} chats`,
    batchUnarchiveDone: (n: number) => `Unarchived ${n} chats`,
    /**
     * A batch archive / unarchive the server refused (wholly or in part): how many of the ticked
     * chats did not change, then the server's words. Neither action asks first, so this sentence
     * stays in the bar that holds their buttons — the ticks left behind are what a retry acts on.
     */
    batchArchiveRefused: (n: number, reason: string) =>
      `${n} of the selected chats were not archived: ${reason}`,
    batchUnarchiveRefused: (n: number, reason: string) =>
      `${n} of the selected chats were not unarchived: ${reason}`,
    batchDeleteTitle: "Delete selected chats",
    batchDeleteConfirm: (n: number) =>
      `Delete the ${n} selected chats? Their messages and Trace will be removed permanently.`,
    /**
     * A batch delete the server refused (wholly or in part): how many of the ticked chats did not
     * go, then the server's words. The rest of the batch did land and has already left the list, so
     * the card counts only what a retry would still act on.
     */
    batchDeleteRefused: (n: number, reason: string) =>
      `${n} of the selected chats were not deleted: ${reason}`,
    /** Per-row ellipsis overflow menu (pin / rename / archive / delete live inside it) and the row-level pin. */
    pinSession: "Pin",
    unpinSession: "Unpin",
    pinnedSession: "Pinned",
    /** The hover ellipsis button that opens the row's full context menu. */
    moreActions: "More",
    /** Sidebar group "reveal/load next page" row (display cap + server paging). */
    loadMore: "More",
    /** Per-group reveal row: n = conversations THIS group still hides (one click reveals/loads one page more). */
    expandRestSessions: (n: number) => `Show ${n} more ${n === 1 ? "chat" : "chats"}`,
    /** Time mode's whole-list paging row: its buckets span every Agent, so one row below them fetches the next page rather than each bucket claiming to. */
    loadMoreSessions: "Load more chats",
    /** Collapsed sidebar folders inside a group (lazy-loaded); the count is the group's exact server share. */
    folderGroups: {
      background: (n: number) => `Background (${n})`,
      archived: (n: number) => `Archived (${n})`,
    },
    sessionSource: {
      api: "API",
      schedule: "Scheduled",
      subagent: "Subagent",
      cli: "CLI",
    },
    /** Tooltip of a folder-only group's header (nothing active of its own): what its folders hold, plus the Workspace path where the header has one. */
    folderOnlyGroup: (n: number, path?: string) =>
      `Folded tasks only: ${n} conversation${n === 1 ? "" : "s"}${path ? ` (${path})` : ""}`,
    skillsBanner: (names: string[]): string =>
      `Using skill${names.length === 1 ? "" : "s"}: ${names.join(", ")}`,
    attachedFilesBanner: (names: string[]): string =>
      `Attached file${names.length === 1 ? "" : "s"}: ${names.join(", ")}`,
    /** Composer "+" extension menu (image upload, video upload, file attachment, goal mode) and the goal chip. */
    plusMenu: "More input options",
    uploadImage: "Upload image",
    uploadImageDesc: "Attach images to this message",
    uploadVideo: "Upload video",
    uploadVideoDesc: "Attach a video to this message",
    uploadFile: "Upload file",
    uploadFileDesc: "Saved to the session scratchpad; the model reads them by path",
    /**
     * The composer's microphone, beside the "+": `dictate` starts a recording, `dictateStop`
     * ends it and transcribes. The two in-flight labels say which half is running — a recording
     * nobody has ended and a recording being transcribed look alike otherwise, and only one of
     * them needs the user to do something.
     */
    dictate: "Voice input",
    dictateStop: "Stop and transcribe",
    dictating: "Recording",
    transcribing: "Transcribing…",
    /** A recording that came back as nothing, said where the draft is rather than as a toast. */
    dictateHeardNothing: "Nothing was heard — please try again.",
    /**
     * The microphone could not be asked for at all. The browser exposes one only on an origin it
     * calls secure, and an http address that is not localhost is not one — so this is not a
     * permission the user can go and grant, and the line says so rather than sending them off to
     * look for a prompt that will never appear. `dictateInsecureHelp` is the way out, on hover.
     */
    dictateInsecure:
      "This address has no microphone: the browser only offers one on https or localhost.",
    dictateInsecureHelp:
      "A browser treats an http address that is not localhost as an insecure context, and there " +
      "navigator.mediaDevices does not exist at all — you are not being asked for permission, " +
      "you would never even be prompted. Three ways out: (1) use the Adelie desktop app, which " +
      "runs on localhost; (2) put Adelie behind https; (3) temporarily add this address to " +
      "chrome://flags/#unsafely-treat-insecure-origin-as-secure and restart the browser.",
    /** This browser has no capture support at all. */
    dictateUnsupported: "This browser cannot record from a microphone.",
    /** Denied earlier: undoing that is a click in the address bar, not in this page. */
    dictateDenied:
      "Microphone access is set to Block: choose Allow from the icon in the address bar, then try again.",
    /** No capture device on this machine. */
    dictateNoDevice: "No microphone was found on this machine.",
    /** A device exists but another program is holding it. */
    dictateBusy: "Another program is using the microphone — close it and try again.",
    /** The catch-all: a refusal this product has no name for, said without blaming the user. */
    dictateUnavailable: "The microphone could not be used — please try again.",
    removeFile: "Remove file",
    /** The corner card following a message out — see the Chinese file for what the two keys say. */
    uploadingMessage: "Uploading message",
    uploadingAttachment: (name: string): string => `Uploading ${name}`,
    uploadProgressDetail: (sent: string, total: string): string => `${sent} / ${total}`,
    attachmentTooLarge: (names: readonly string[], limitMb: number): string =>
      `${names.join(", ")} ${names.length === 1 ? "exceeds" : "exceed"} the ${limitMb}MB limit and ${names.length === 1 ? "was" : "were"} not attached.`,
    tooManyImages: (max: number, dropped: number): string =>
      `A message can carry at most ${max} images; ${dropped} more were not attached.`,
    /** Toast on send while an attachment is still being processed or uploaded. */
    attachmentsPending: "Attachments are still processing or uploading; send once they finish.",
    /** Toast on send while an attachment stopped on an error. */
    attachmentsFailed: "Some attachments did not upload; retry or remove them before sending.",
    /** A staged tile's state, for its hint and accessible name. */
    attachmentProcessing: "Processing",
    attachmentUploading: (percent: number): string => `Uploading ${percent}%`,
    attachmentUnreadable: "This image can't be read",
    attachmentUploadFailed: "Upload failed; click to retry",
    attachmentRefused: (reason: string): string => `Upload refused: ${reason}`,
    retryUpload: "Retry upload",
    /** Overlay covering the chat area while files are dragged over it (drag-and-drop upload). */
    dropFilesTitle: "Drop files to attach",
    dropFilesDesc: "Images, videos and files are added to the message draft",
    /** Toast when non-image, non-video files are dropped in goal mode (the objective carries images and videos only). */
    dropFilesGoalHint: "Goal mode takes images and videos only; the files were not attached.",
    /** A paste too long for the text box, attached as a text file instead. */
    longPasteAttached: (name: string): string =>
      `The pasted text was long, so it was attached as ${name}.`,
    goalMode: "Goal mode",
    goalModeDesc: "Loop until the goal completes",
    goalBudgetLabel: "Token budget",
    goalBudgetUnlimited: "Budget unlimited",
    goalBudgetValue: (value: string): string => `Budget ${value}`,
    goalBudgetPlaceholder: "e.g. 500k",
    goalBudgetHint: "Use a k/m suffix; leave blank for no budget limit",
    goalBudgetInvalid:
      "Invalid budget: use a positive number with an optional k/m suffix (500k, 2m)",
    goalBudgetSave: "Save budget",
    goalRemove: "Exit goal mode",
    /** Label of the collapsed card a harness-injected user message renders as (a stop hook's continue, a goal round's protocol, a user_prompt hook's expansion). */
    harnessInjected: "Injected by the harness",
    goalProgress: (rounds: number, tokens: string): string => `round ${rounds} · tokens ${tokens}`,
    goalStatus: {
      active: "running",
      complete: "complete",
      blocked: "blocked",
      budget_limited: "budget exhausted",
      aborted: "interrupted",
    } as Record<string, string>,
    linkMenu: {
      openInBuiltinBrowser: "Open in built-in browser",
      openExternal: "Open in system browser",
      openInNewTab: "Open in new tab",
      copyLink: "Copy link address",
    },
  },

  /** Feishu-channel strings of the messaging binding editor (channel-neutral ones live under `messaging`). */
  feishu: {
    /** The what-binding-does FAQ fold's body (this channel's flavor). */
    intro:
      "Once bound, messages sent to the Feishu bot flow into this conversation, and the AI's replies are sent back to Feishu as plain text. You need a self-built Feishu app with the bot capability and the message-receive event subscribed in long-connection mode.",
    appId: "App ID",
    appSecret: "App Secret",
    /** Shown while a saved secret exists: submitting an empty field keeps it. */
    appSecretKeepHint: "Leave empty to keep the saved App Secret",
    /** The stored-secret row's clear checkbox (the models-page clear idiom). */
    clearSecret: "Clear stored App Secret",
    baseDomain: "API domain",
    baseDomainHint: "https://open.feishu.cn for Feishu, https://open.larksuite.com for Lark",
    invalidDomain: "The domain must be an http(s) URL",
    /** Why "send test message" is disabled before the bot has ever been messaged. */
    testMessageNoChat: "Message the bot once in Feishu first, so it knows which chat to send to",
    /** The setup FAQ fold's steps. */
    setupSteps: [
      "Create a self-built app in the Feishu developer console",
      "Enable the bot capability for the app",
      "Subscribe to the message-receive event, with the subscription mode set to long connection",
      "Copy the App ID and App Secret from the credentials page into the form above",
      "Publish an app version, get it approved, then message the bot once in Feishu",
    ],
  },

  /** Telegram-channel strings of the messaging binding editor (channel-neutral ones live under `messaging`). */
  telegram: {
    /** The what-binding-does FAQ fold's body (this channel's flavor). */
    intro:
      "Once bound, messages sent to the Telegram bot flow into this conversation, and the AI's replies are sent back to Telegram as plain text. Create a bot with @BotFather and paste its Bot Token — no public URL is needed.",
    botToken: "Bot Token",
    /** Shown while a saved token exists: submitting an empty field keeps it. */
    botTokenKeepHint: "Leave empty to keep the saved Bot Token",
    /** The stored-token row's clear checkbox (the models-page clear idiom). */
    clearToken: "Clear stored Bot Token",
    /**
     * The Bot Token field's corner link. Telegram has no developer console — the token is
     * issued by @BotFather inside the app — so this channel names the destination instead
     * of borrowing the shared "open developer console" label.
     */
    openBotFather: "Open @BotFather",
    invalidToken: "The Bot Token looks like <digits>:<secret>, as issued by @BotFather",
    /** Why "send test message" is disabled before the bot has ever been messaged. */
    testMessageNoChat: "Message the bot once in Telegram first, so it knows which chat to send to",
    /** The setup FAQ fold's steps. */
    setupSteps: [
      "Open @BotFather in Telegram and send /newbot to create a bot",
      "Name it as prompted, then copy the Bot Token @BotFather returns into the form above",
      "Find the bot in Telegram and send it one message",
    ],
  },

  /** QQ-channel strings of the messaging binding editor (channel-neutral ones live under `messaging`). */
  qq: {
    /** The what-binding-does FAQ fold's body (this channel's flavor). */
    intro:
      "Once bound, messages sent to the bot in QQ flow into this conversation, and the AI's replies are sent back to QQ. Create a bot on the QQ open platform and set its event subscription to WebSocket — no public URL is needed.",
    appId: "App ID",
    appSecret: "App Secret",
    /** Shown while a saved secret exists: submitting an empty field keeps it. */
    appSecretKeepHint: "Leave empty to keep the saved App Secret",
    /** The stored-secret row's clear checkbox (the models-page clear idiom). */
    clearSecret: "Clear stored App Secret",
    /** Why "send test message" is disabled before the bot has ever been messaged. */
    testMessageNoChat: "Message the bot once in QQ first, so it knows which chat to send to",
    /**
     * The rule that shapes this whole channel, stated where it is first needed rather than
     * left for the user to infer from a reply that never arrives.
     */
    repliesOnly:
      "QQ only lets a bot reply to a message you just sent it — it cannot start one. So a turn you begin in the web app is not mirrored to QQ, and once a few minutes have passed since your last QQ message, replies can no longer be delivered either. Send the bot another message in QQ to continue.",
    /** The passive-reply budget, in the terms a user experiences it. */
    replyBudget:
      "One QQ message can receive at most 4 replies (5 in a group). When a run produces more than that, the last one carries the rest combined — nothing is lost, it just arrives as a single message.",
    /** Scan-to-connect: the button, and the states it moves through. */
    scanStart: "Connect by QR",
    scanStarting: "Generating code…",
    /** In the setup fold: what scanning saves the user, in one line. */
    scanHint:
      "Or connect by QR: authorize in QQ by scanning, with no App ID or App Secret to copy by hand.",
    scanQrLabel: "QQ bot authorization QR code",
    scanWaiting: "Waiting to be scanned in QQ…",
    scanSteps:
      "Scan the code with QQ on your phone, then pick the bot to authorize on the page it opens and confirm.",
    /** Shown only after a code has actually lapsed and been replaced. */
    scanRefreshed: "The previous code expired; this is a new one.",
    /** Why the secret is safe to obtain this way — the question a careful user will ask. */
    scanPrivacy:
      "The credentials are received and stored by the server; the decryption key never reaches this browser.",
    scanDone: (appId: string): string =>
      `Saved the credentials for bot ${appId} — the connection can be enabled now`,
    scanFailed: (reason: string): string => `Scan-to-connect failed: ${reason}`,
    /** Shown when replacing lapsed codes stopped being worth another round trip. */
    scanExpiredRepeatedly:
      "The code kept expiring before it could be scanned. Try starting a new scan in a moment.",
    /** Why the scan button is gated while this channel holds the connection. */
    scanDisableFirst: "Disable the connection before rebinding by scan",
    /** Separates the scan path from the manual one; the fields below are the fallback, not the default. */
    scanOrManual: "Or enter them by hand",
    /** The setup FAQ fold's steps. */
    setupSteps: [
      "Register as a developer on the QQ open platform and create a bot",
      "Copy the App ID and App Secret from the development settings page into the form above",
      "Set the event subscription mode to WebSocket — leave the callback URL empty",
      "Add your own QQ account or a test group to the sandbox allowlist",
      "Find the bot in QQ and send it one message",
    ],
  },

  /** WeChat-channel strings of the messaging binding editor (channel-neutral ones live under `messaging`). */
  wechat: {
    /** The what-binding-does FAQ fold's body (this channel's flavor). */
    intro:
      "Once bound, messages sent to the bot in WeChat arrive in this conversation and the AI's replies go back to WeChat. Binding is a QR code scanned in WeChat — no public address, and no credential to apply for in any console.",
    /** The stored-token row's clear checkbox (the models-page clear idiom). */
    clearToken: "Clear stored Bot Token",
    /** Why this channel's form has no credential fields at all. */
    scanOnly:
      "A WeChat bot's credential comes only from scanning: there is no App ID or secret to fill in by hand.",
    /** Why "send test message" is disabled before the bot has ever been messaged. */
    testMessageNoChat:
      "Send the bot a message in WeChat first, so it knows which conversation to reply to",
    /**
     * The channel's shape, stated below its controls rather than left in a collapsed fold:
     * a user who binds it and then writes in a group sees nothing arrive.
     */
    directOnly:
      "This channel carries direct chats with the bot only; group messages never reach it.",
    /** What travels, and the one inbound kind that does not. */
    media:
      "Text, images and files travel in both directions. A voice message arrives as WeChat's own transcription of it; a recording WeChat could not transcribe cannot be read.",
    /** Scan-to-connect: the button, and the states it moves through. */
    scanStart: "Connect by scanning",
    /** The same control once a binding exists: scanning again replaces the stored credential. */
    scanRescan: "Scan again",
    scanStarting: "Generating the code…",
    scanQrLabel: "WeChat bot authorization QR code",
    scanWaiting: "Waiting for the code to be scanned in WeChat…",
    scanSteps: "Scan the code with WeChat on your phone, then confirm the authorization there.",
    /** Scanned but not yet confirmed: the phone is waiting, not this panel. */
    scanScanned: "Scanned — confirm the authorization on your phone.",
    /** Shown only after a code has actually lapsed and been replaced. */
    scanRefreshed: "The previous code lapsed; this one is new.",
    /** Why the credential is safe to obtain this way — the question a careful user will ask. */
    scanPrivacy:
      "The credential is received and stored by the server; it never reaches the browser.",
    scanDone: (botId: string): string =>
      `Saved the credential for bot ${botId} — the connection can be enabled now`,
    scanFailed: (reason: string): string => `Connecting by scan failed: ${reason}`,
    /** Shown when replacing lapsed codes stopped being worth another round trip. */
    scanExpiredRepeatedly:
      "The code lapsed before it was scanned several times over. Try again later.",
    /** The platform stopped accepting pairing codes for this scan. */
    scanBlocked:
      "Too many wrong pairing codes, so this scan is spent. Start a new one in a little while.",
    /** Not a failure: the bot is already bound here, so no new credential was issued. */
    scanAlreadyBound:
      "This bot is already bound, here or somewhere else, so no new token was issued. If this conversation is the one that should have it, unbind the bot where it is in use and scan again.",
    /** Why the scan button is gated while this channel holds the connection. */
    scanDisableFirst: "Disable the connection before rebinding it by scan",
    /** The pairing-code step: WeChat shows digits on the phone that must be typed here. */
    verifyPrompt: "Your phone is showing a number. Enter it to continue:",
    verifyLabel: "Pairing code",
    verifySubmit: "Confirm",
    verifySubmitting: "Submitting…",
    /** The setup FAQ fold's steps. */
    setupSteps: [
      "Press “Connect by scanning” above to generate the code",
      "Scan it with WeChat on your phone",
      "If your phone shows a number, type it into the panel",
      "Confirm the authorization on your phone; the credential is saved automatically",
      "Find the bot in WeChat and send it one message",
    ],
  },

  /**
   * Email channel strings: the ONE channel that only sends. Its credential is the
   * authorization code a provider issues once SMTP is switched on in the mailbox's own
   * settings — never the account password, which no provider accepts here.
   */
  email: {
    provider: "Provider",
    providers: {
      p126: "126",
      qq: "QQ",
      csu: "CSU",
      custom: "Custom",
    },
    address: "From address",
    authCode: "Authorization code",
    authCodeKeepHint: "A code is saved; leave blank to keep it",
    clearAuthCode: "Clear the saved authorization code",
    to: "Send reports to",
    fromName: "Sender name",
    fromNamePlaceholder: "The address is what the recipient sees when blank",
    smtpHost: "SMTP server",
    smtpPort: "Port",
    sendOnly:
      "The email channel only sends: enabling it mails this conversation's replies to the address above. Writing to it does not start a turn.",
    /** The setup FAQ fold's own title: there is no bot to create here, only a mailbox to prepare. */
    setupTitle: "Preparing the mailbox",
    /** The "what binding does" fold's body (this channel's flavor). */
    intro:
      "Once bound, this conversation's replies are mailed to the address above (one email per reply, with the reply's first line as the subject). The email channel only sends: writing to this mailbox does not start a turn.",
    /** The setup FAQ fold's steps: the authorization code is the one thing nobody guesses. */
    setupSteps: [
      "Turn on SMTP in the mailbox's web settings (126 and QQ mail require it explicitly, and issue an authorization code there)",
      "Paste that authorization code into the field above — it is issued separately in the settings, not the account password",
      "Save the recipient, then press Test connection to confirm this server can reach the SMTP server",
    ],
    /** Why "send test message" is disabled (only while no recipient is saved yet). */
    testMessageNoChat:
      "Save the mailbox and its authorization code first; then the recipient is where a test email goes",
    /**
     * The channel-neutral half of "what binding does", with this channel's subject: the same
     * one-connection rule, said about a mailbox rather than a bot.
     */
    faqWhatBinding:
      "One mailbox can be saved in several conversations, but only one of them can have its connection enabled at a time. To use it in another conversation, disable the connection here first, then enable it there — the credentials stay.",
    /** Troubleshooting entry: the two failures this channel actually produces. */
    troubleAuthCode:
      "Cannot reach SMTP? The authorization code is issued separately after SMTP is switched on — usually not the account password — and the CSU mailbox only answers inside the campus network, so a server outside it will time out.",
    /** Troubleshooting entry: what to recheck when the probe reports an error. */
    troubleConn:
      "Connection state shows an error? Check that the authorization code, SMTP server and port match; the recipient must be a complete address too.",
  },

  /**
   * Session ↔ messaging-bot binding: the dock panel, the row action + dialog, and the
   * channel-neutral editor strings (per-channel fields live under `feishu` / `telegram` /
   * `qq`).
   */
  messaging: {
    panelTitle: "Remote control",
    /** Session-row context-menu action. */
    bindAction: "Remote control",
    dialogTitle: "Remote control",
    /** The channel selector (always live: each channel's config is saved independently). */
    channelLabel: "Channel",
    channelName: {
      feishu: "Feishu",
      telegram: "Telegram",
      qq: "QQ",
      wechat: "WeChat",
      email: "Email",
    },
    /**
     * Shared link labels: the tutorial (in the setup FAQ fold) and, at the credential field's
     * corner, the developer console — the latter only for the channels that have one. A
     * channel whose credential is issued elsewhere names that destination itself (Telegram's
     * `telegram.openBotFather`).
     */
    tutorial: "Open tutorial",
    console: "Open developer console",
    /** The connection toggle (flips immediately, using the stored credentials). */
    enabled: "Enable connection",
    /** The toggle's own tooltip: the switch IS the bind/unbind control, which a label reading "enable" does not say. */
    bindByEnableHint:
      "Enabling binds this bot to this conversation; turning it off releases it. The credentials stay saved either way.",
    /** Why the toggle is gated while the form has unsaved edits. */
    saveBeforeEnable: "Save the credentials first, then enable the connection",
    test: "Test connection",
    testing: "Testing…",
    testOk: (ms: number): string => `Connected (${ms}ms)`,
    /** Success feedback naming the account the credentials sign in as (Telegram: the bot's @username). */
    testOkAs: (account: string, ms: number): string => `Connected as ${account} (${ms}ms)`,
    testFail: (reason: string): string => `Connection failed: ${reason}`,
    /** Second line on a successful Telegram test whose bot still has Group Privacy on; the remedies live in the troubleshooting fold, which outlasts a toast. */
    testPrivacyOn:
      "Group Privacy is on for this bot: it receives no ordinary messages in any group where it is not an administrator. See Troubleshooting below.",
    sendTestMessage: "Send test message",
    sendingTestMessage: "Sending…",
    testMessageSent: "Test message sent",
    /**
     * A test message the platform did not take, drawn under the button that sent it
     * (messaging-test-message-refusal.ts): nothing else on the card changes, so once the
     * six-second notification is gone this line is the only account of the press.
     */
    testMessageRefused: (reason: string): string => `The test message did not go out: ${reason}`,
    /**
     * The one case where "it did not go out" would be a claim the client cannot make: the request
     * never came back with an answer, so the server may have delivered it with only the reply lost.
     */
    testMessageUnconfirmed: (reason: string): string =>
      `Could not confirm whether the test message arrived: ${reason} (check the chat first — it may already be there)`,
    /**
     * A save the server refused, drawn at the end of the card, above Save (messaging-save-refusal.ts):
     * the form still holds what was typed and still reads as unsaved, so this line is the only
     * thing that says the write did not land once the six-second notification is gone.
     */
    saveRefused: (reason: string): string => `Save failed: ${reason}`,
    /**
     * This Session's bindings could not be read at all, drawn where the form would be
     * (messaging-load-refusal.ts): the panel used to keep shimmering on its skeleton with the
     * reason only in a notification that erased itself.
     */
    loadRefused: (reason: string): string =>
      `Could not read this conversation's remote-control settings: ${reason}`,
    statusLabel: "Connection status",
    status: {
      disconnected: "Not connected",
      connecting: "Connecting",
      connected: "Connected",
      error: "Connection error",
    },
    /** Why the enable switch is gated while the OTHER channel holds the connection. */
    otherEnabledHint: (other: string): string =>
      `Only one channel can be enabled per conversation: turn off the ${other} connection first`,
    /**
     * Why the enable switch is gated while the selected channel has no stored credential — one
     * per channel, because what is missing differs: a scan, typed fields, or either.
     */
    credentialMissingHint: {
      feishu: "Enter and save the App ID and App Secret first, then enable the connection",
      telegram: "Enter and save the Bot Token first, then enable the connection",
      qq: "Scan the QR code, or enter and save the App ID and App Secret, then enable the connection",
      wechat: "Scan the QR code to link WeChat first, then enable the connection",
      email:
        "Enter and save the mailbox and its authorization code first, then enable the connection",
    },
    /** Why the clear checkbox is gated while the channel's connection is enabled. */
    disableBeforeClearHint: "Disable the connection before clearing the credential",
    /** The saved delivery option: render a reply's Markdown in the channel's own markup. */
    renderMarkdown: "Render Markdown",
    /**
     * Its disclosure, beside the label. One per channel, because what a channel can show is
     * the whole of what the reader needs to know here — a shared sentence would have to say
     * "depending on the channel", which answers nothing.
     */
    renderMarkdownHelpFeishu:
      "A reply's Markdown arrives as formatting instead of as `**characters**`. Feishu renders it as a card: headings, bold, italic, strikethrough, code and fenced code blocks, lists, quotes, rules, links and tables. A table longer than five rows arrives as a code block so no row is hidden. If Feishu refuses the card, the reply is sent as plain text rather than lost.",
    renderMarkdownHelpTelegram:
      "A reply's Markdown arrives as formatting instead of as `**characters**`. Telegram shows bold, italic, strikethrough, links, inline code and code blocks; it has no headings, lists or tables, so a heading becomes a bold line, list markers become part of the text, and a table arrives as a code block. If Telegram refuses the formatting, the reply is sent as plain text rather than lost.",
    renderMarkdownHelpQQ:
      "A reply's Markdown arrives as formatting instead of as `**characters**`. QQ shows headings, bold, italic, strikethrough, lists, quotes, rules and links; it has no code formatting and no tables, so a code block arrives as plain lines and a table as its rows. If QQ refuses the formatting, the reply is sent as plain text — which costs one more of the few replies QQ allows per message.",
    renderMarkdownHelpEmail:
      "With this on, a reply's Markdown arrives laid out rather than as `**characters**`. Email goes out as plain text: headings, lists, quotes and links keep their words, bold and code fences lose their markers, and attachments travel with the message under their file names.",
    renderMarkdownHelpWeChat:
      "A reply's Markdown arrives as formatting instead of as `**characters**`. WeChat reads Markdown itself and shows the most of the four channels: headings, bold, strikethrough, lists, quotes, rules, links, inline code, code blocks and tables all render. What it cannot show keeps its words and loses its markers — headings past the fourth level, italics around Chinese text, and inline images, which become links.",
    /** The saved delivery option: one message per non-blank line of a reply. */
    linePerMessage: "One message per line",
    /** Its disclosure, beside the label: what the option does to a reply, and its two edges. */
    linePerMessageHelp:
      "Each non-blank line of a reply is sent as its own message, so an answer written as several spoken lines arrives as several messages. Past a per-reply limit the remaining lines are combined into one last message rather than dropped.",
    /** The saved delivery option: hold a run's working notes, send its last reply only. */
    finalReplyOnly: "Final reply only",
    /** Its disclosure, beside the label: what the option changes, and what it costs. */
    finalReplyOnlyHelp:
      "Sends only the last thing the assistant says in a run, when the run ends; the notes it writes between tool calls stay in the web app. The cost is hearing nothing while a long run is under way. The approval reminder is not a reply and still arrives immediately.",
    /**
     * Appended to the option's explanation on QQ only. Not a nuance of the same trade but a
     * different outcome — silence on the other two channels, lost output here — which the
     * channel-neutral sentence above would leave the user to discover from an empty chat.
     */
    finalReplyOnlyQQWarning:
      "QQ can only answer an inbound message, and that anchor expires after about five minutes: with this on, a run taking longer delivers nothing at all.",
    /** Enabled-row indicator's tooltip / sr text (the small per-channel glyph on the session row). */
    enabledIndicator: {
      feishu: "Feishu connection enabled",
      telegram: "Telegram connection enabled",
      qq: "QQ connection enabled",
      wechat: "WeChat connection enabled",
      email: "Email connection enabled",
    },
    /**
     * Delivery observability under the toggle: has anything arrived, and did the last one get
     * through. Both readings belong to the LIVE CONNECTION and start over on a re-enable or a
     * credential save, so the empty case names that scope instead of reading as "never".
     * Each failure line carries its own time: nothing clears it on a later success, and a
     * title= is unreachable on touch.
     */
    inboundLastAt: (when: string) => `Last message received: ${when}`,
    inboundNone: "No message has arrived since this connection opened",
    deliveryFailedInbound: (when: string, detail: string) =>
      `A message arrived at ${when} but its task never started: ${detail}`,
    deliveryFailedSend: (when: string, detail: string) =>
      `The task ran but its reply failed to go out at ${when}: ${detail}`,
    /** A connection failure the connection has since recovered from (lastError is gone by then). */
    lastConnectionError: (when: string, detail: string) =>
      `The connection dropped at ${when}: ${detail}`,
    /** The collapsed FAQ folds below the save area. */
    faqSetupTitle: "Set up the bot",
    faqWhatTitle: "What binding does",
    /** The channel-neutral half of that fold: how the same bot moves between conversations. */
    faqWhatBinding:
      "The same bot can stay saved in several conversations, but only one of them may have its connection enabled at a time. To move it, turn the connection off where it is on and enable it here — no credential has to be deleted.",
    faqTroubleTitle: "Troubleshooting",
    /** Troubleshooting entries (bot must be messaged once; connection errors point at credentials; one poller per Telegram token; Telegram Group Privacy withholds group messages from a non-admin bot; QQ answers only a message just sent). */
    troubleNoChat:
      "“Send test message” disabled? The bot must have received one message first, so it knows which chat to send to.",
    troubleConnError:
      "Connection status shows an error? Check the credentials; for Feishu also confirm the API domain and the long-connection event subscription.",
    troubleOnePoller:
      "Telegram reports that another program is polling? A Bot Token serves exactly one program at a time — close the other Adelie server or bot script using it, or give this conversation a bot of its own. A getUpdates you run by hand (a curl to see what Telegram has queued) is that other program too: disable the connection here before running one. Inspecting them by hand can also discard them — any call you pass an offset to confirms everything before it, and the app's own next connect drops the backlog — so retest with a freshly sent message rather than the ones you just looked at.",
    troubleGroupPrivacy:
      "The bot ignores everything you say in a Telegram group? Telegram's Group Privacy is on by default, and under it a bot that is not an administrator of the group receives only commands addressed to it (such as /start@your_bot) and replies to its own messages — ordinary group messages are never delivered at all, and the connection itself looks perfectly healthy. Making the bot an administrator of that group fixes it on its own, since administrators always receive every message. Otherwise turn Group Privacy off with /setprivacy in @BotFather, then remove the bot from the group and add it back — a group it is already in does not pick up the change.",
    /** WeChat has no group inbound at all — the answer to "I @-ed it in a group and nothing happened". */
    troubleWeChatDirect:
      "The WeChat channel receives direct chats only: @-mentioning the bot in a group does nothing at all. Message it directly instead.",
    /** The QQ-only failure a user will otherwise read as "the bot is broken". */
    troubleQQPassive:
      "No replies arriving in QQ? QQ only lets a bot answer a message you just sent: a turn started in the web app is not mirrored there, and replies stop being deliverable a few minutes after your last QQ message. Send another message in QQ to continue.",
    troubleNoGroupInbound:
      "Sending in a group but the panel still says no message has arrived? Read that line as evidence only about a message sent after it: it covers the current connection alone, and disabling and re-enabling the connection — or saving the credential again — opens a new one and starts it over. So send a fresh one now. If the line still reports nothing, Telegram is not delivering it and nothing on this machine can change that: confirm the bot is still in that group; if you have just turned Group Privacy off in @BotFather, remove the bot from the group and add it back, because an existing group does not pick up the change; and confirm nothing else is polling the same token — including a getUpdates you ran yourself (see above). Telegram channel posts are not supported either — this connection handles groups and direct chats only.",
  },

  /** Subagents side panel: call-graph of the latest Task + the selected child conversation. */
  subagentPanel: {
    topologyLabel: "Call graph",
    mainSessionNote: "The main conversation stays in the chat area",
    empty: "No subagents in the current task yet",
    nodeRunning: "running",
    nodeDone: "done",
    openAsSession: "Jump to this session",
    subagentGone: "This subagent session no longer exists and could not be revived",
    /** A message the panel could not deliver to the child (subagent-send-refusal.ts). */
    sendRefused: (reason: string) => `The message did not reach the subagent: ${reason}`,
    /** A Stop the panel's abort route did not take (see strings.ts). */
    stopRefused: (reason: string) => `Stop did not land; the subagent is still running: ${reason}`,
  },

  files: {
    title: "Files",
    upload: "Upload",
    download: "Download",
    /** Desktop shell's own window only: opens the previewed file's directory in the OS file manager. */
    revealInFolder: "Show in folder",
    /** Above the preview when "Show in folder" was refused (see reveal-in-folder-refusal.ts). */
    revealRefused: (reason: string): string =>
      `Could not show its folder in the system file manager: ${reason}`,
    /** Row / preview context menu: the two entries both kinds carry, then the kind-specific one. */
    copyPath: "Copy relative path",
    addToChat: "Add to conversation",
    addSelectionToChat: "Add selection to conversation",
    uploadHere: "Upload here",
    openInNewTab: "Open in new tab",
    previewNotIsolatedHint:
      "This address has no separate preview origin, so the page opens sandboxed: localStorage, cookies and third-party embeds will not work. Reach the app over 127.0.0.1 or localhost, or set ADELIE_PREVIEW_ORIGIN.",
    refresh: "Refresh",
    /** The Workspace root, as the breadcrumbs and the drop overlay name it. "." is what a
     *  shell calls the working directory, so it needs no translation. */
    root: ".",
    empty: "Empty directory",
    previewUnsupported: "Preview not supported for this type; download instead",
    /** A legacy .doc is a binary format nothing here can read; the way out is a resave. */
    previewDocLegacy: "Legacy .doc files cannot be previewed; save the file as .docx to preview it",
    /** The server could not read this .docx (damaged, or not really a Word file). */
    previewDocxFailed: "This Word file could not be read; download it instead",
    /** The pane paints PDFs itself (features/chat/pdf-preview.tsx); these are its two states. */
    pdfLoading: "Opening the PDF…",
    pdfFailed: "The PDF could not be read; download it to open in a reader",
    /** An mp4 past the size the pane (and the content route, which reads the file whole) will
     *  take. Naming no way out on purpose: at this size the download link is refused too. */
    previewVideoTooLarge: (mb: number): string => `This video is over ${mb}MB, not previewed here`,
    uploadedCount: (n: number): string => (n === 1 ? "1 file uploaded" : `${n} files uploaded`),
    uploading: (done: number, total: number): string => `Uploading ${done}/${total}…`,
    /** Oversize picks are named and skipped before anything is read. */
    uploadTooLarge: (names: string, mb: number): string =>
      `Over the ${mb}MB upload limit, skipped: ${names}`,
    /** A dropped folder is not a file the upload endpoint can take; it is named and skipped. */
    folderDropSkipped: (names: string): string => `Folders cannot be uploaded, skipped: ${names}`,
    /**
     * Breaks the two sentences above apart when one pick hit both, and again when the server also
     * refused what the pick did hand over (see `pick-skip-refusal.ts`): one slot, one paragraph.
     */
    pickSkipSeparator: ". ",
    /**
     * Above the listing after an upload the server refused: nothing landed, so the files are still
     * only where they were picked from, and picking them again is the retry.
     */
    uploadRefused: (dir: string, reason: string): string => `Could not upload to ${dir}: ${reason}`,
    /** The same refusal when part of the batch landed: the rest has to be picked again by name. */
    uploadRefusedPartial: (dir: string, names: string, reason: string): string =>
      `Not uploaded to ${dir}: ${names} — ${reason}`,
    /** Upload-overwrite confirmation: same-name files in the target directory will be replaced. */
    overwriteTitle: "Overwrite existing files",
    overwriteConfirm: (n: number): string =>
      `The target directory already has ${n} file(s) with these names — uploading will overwrite:`,
    loadFailed: "Failed to load",
    /**
     * Under a directory row whose listing failed: the reason, and the fact that the row itself is
     * the retry (the panel keeps the row where it was and does not close it).
     */
    dirListFailed: (reason: string): string =>
      `This folder could not be read: ${reason} (click the row to retry)`,
    previewTruncated: "File too large; preview truncated, download for the full file",
    htmlRendered: "Preview",
    htmlSource: "Source",
    backToList: "Back to list",
    /** The tree pane: its accessible name and the toolbar toggle's two states. */
    treeLabel: "File tree",
    showTree: "Show file tree",
    hideTree: "Hide file tree",
    /** The divider between the tree and the preview: drag, or nudge with the arrow keys. */
    treeWidth: "Resize the file tree",
    /** The search box above the tree; it reaches only as far as the lazy tree has been loaded. */
    searchPlaceholder: "Search files",
    searchClear: "Clear search",
    searchNoMatch: "No matches in the Workspace",
    /** The walk is server-side and covers the whole Workspace, so it is not instant on a large one. */
    searching: "Searching…",
    /** The server stopped at its cap: what is listed is the shallowest matches, not all of them. */
    searchTruncated: (n: number): string => `Too many matches — showing the first ${n}`,
    selectFile: "Select a file to preview",
    /** Drop overlay label; `dir` is the directory the files will land in (the root's display name for the root). */
    dropToUpload: (dir: string): string => `Drop to upload into ${dir}`,
    /** In-place text editing. */
    editorLabel: (name: string): string => `Editing ${name}`,
    /** Soft-wrap toggle, shared by the source view and the editor: off means long lines scroll sideways. */
    wrapLines: "Wrap",
    unsaved: "Unsaved changes",
    saveConfirmTitle: "Save file",
    saveConfirm: (name: string): string =>
      `Save changes to ${name}? The file in the Workspace will be overwritten.`,
    editTooLarge: (kb: number): string =>
      `The file is larger than ${kb}KB and cannot be edited here — download it instead`,
    editOpenFailed: (reason: string): string => `Could not open the editor: ${reason}`,
    saveTooLarge: (mb: number): string => `The content is larger than the ${mb}MB write limit`,
    /** Under the header after a refused save: the server's reason, and that Save is the retry. */
    saveRefused: (reason: string): string => `Could not save: ${reason}`,
    /** The same refusal while the editor holds text the file does not: nothing typed was lost. */
    saveRefusedDraftKept: (reason: string): string =>
      `Could not save: ${reason} (what you edited is still in the editor, not in the file)`,
    discardTitle: "Discard unsaved changes",
    discardBody: (name: string): string => `${name} has unsaved changes. Discard them?`,
    discard: "Discard",
    unsavedRestored: (name: string): string => `Restored unsaved changes to ${name}`,
    /** The editor's ×: back to the preview (asking first when there are unsaved changes). */
    stopEditing: "Stop editing",
    /** The file was rewritten (by the Agent, most likely) while the editor was open on it. */
    changedOnDisk: "Changed on disk",
    changedOnDiskHint:
      "This file has been rewritten since you opened it — saving replaces that version with yours.",
    /** Rename and move are one action: both write the file to a new Workspace-relative path. */
    /** The composer chip's remove button, for whatever the Files panel staged there. */
    removeReference: "Remove reference",
    renameTitle: "Rename or move",
    renameLabel: "New path",
    renameHint:
      "Relative to the Workspace root; a directory in the path that does not exist is created",
    renameConfirm: "Move",
    /** A move or a New landed on a name that is taken: nothing was written. */
    targetExists: (path: string): string => `${path} already exists, so nothing was changed.`,
    renamed: (name: string): string => `Moved to ${name}`,
    deleteTitle: "Delete file",
    deleteBody: (name: string): string => `Delete ${name}? It does not go to a trash folder.`,
    deleted: (name: string): string => `Deleted ${name}`,
    /** Both actions read the file's current version first; until it lands there is nothing to refuse an overwrite with. */
    actionVersionReading: "Reading this file's current version…",
    actionVersionFailed:
      "This file's current version could not be read, so the action is not offered.",
    /** The version precondition refused it: the Agent wrote the file while the question was on screen. */
    changedBeforeAction: (name: string): string =>
      `${name} was rewritten while you were deciding, most likely by the Agent during its turn, so nothing was changed. Its version has been read again — retrying works right away.`,
    conflictTitle: "File changed on disk",
    conflictBody: (name: string): string =>
      `${name} was rewritten after you opened it, most likely by the Agent during its turn, so nothing was saved. Overwrite it with your version, or keep editing and copy what you need out first — either way your text is kept.`,
    overwriteAnyway: "Overwrite",
    /** The tree header's New menu, a folder's menu and the blank space under the tree. */
    newMenu: "New",
    newTextFile: "New text file",
    newFolder: "New folder",
    newFileName: "File name",
    newFolderName: "Folder name",
    /** Formatting, kept on screen while typing: where the entry goes, and what a `/` does. */
    createHint: (dir: string): string =>
      `Created in ${dir}. A / in the name also creates the folders in between.`,
    createConfirm: "Create",
    created: (name: string): string => `Created ${name}`,
    /** The new-chat draft's Files panel and its toggle, while the Workspace is a temporary one. */
    draftTemporary:
      "A temporary workspace is created with the first message. Choose a folder to browse its files.",
  },

  usage: {
    title: "Costs & usage",
    today: "Today",
    last7d: "Last 7 days",
    total: "Total",
    tokens: "Tokens",
    requests: "Requests",
    from: "From",
    to: "To",
    colCacheRead: "cache_read",
    colCacheWrite: "cache_write",
    colOutput: "output",
    uncostedNote: "* Only models with configured pricing count toward cost",
    /** The scope switch: one Project's cost, or every Project the account can see added up. */
    scopeLabel: "Scope",
    scopeProject: "This project",
    scopeAll: "All projects",
    filterAllAgents: "All agents",
    filterAllModels: "All models",
    rangeLabel: "Date range",
    rangeHour: "Last hour",
    rangeDay: "Last 24 hours",
    range7d: "Last 7 days",
    range30d: "Last 30 days",
    range90d: "Last 90 days",
    rangeCustom: "Custom",
    chartRequestsByAgent: "Requests & success rate by agent",
    chartRequestsByProject: "Requests & success rate by project",
    chartRequestsByModel: "Requests & success rate by model",
    legendSuccessRate: "Success rate",
    chartTokenTrend: "Token trend",
    chartCostTrend: "Cost trend",
    legendOther: (n: number): string => `Other (${n})`,
    bucketTotal: "Total",
    legendHitRate: "Cache hit rate",
    empty: "No usage records",
    /** All-Projects mode: why the errors panel is absent there (it is per Project, with its own clear and ignore rules). */
    errorsAllScope: "Errors are counted per project — switch back to this project to see them",
    errors: "Errors",
    errorsTotal: "Total",
    errorsUnexpected: "Unexpected",
    errorsExpected: "Expected",
    errorsTopCode: "Most common",
    errorsColCode: "Source · code",
    errorsColKind: "Type",
    errorsColMessage: "Message",
    errorsEmpty: "No errors",
    /** The table's category control: both categories, and the empty state once one is chosen. */
    errorsFilterAll: "All",
    errorsEmptyKind: "No errors of this type",
    /** Time cell tooltip on a row that folds several of a day's records: when the first one was. */
    errorsFirstAt: (time: string): string => `First at ${time}`,
    /** Each row's copy action: the whole record — when, source · code, type, count and the full message — as one paste-able block. */
    errorsCopy: "Copy this error",
    /** Detail-table pager: newer/older step back through pages of the same filtered set; it counts rows, not records. */
    errorsNewer: "Newer",
    errorsOlder: "Older",
    errorsPageOf: (page: number, pages: number, rows: number) =>
      `Page ${page} / ${pages} · ${rows} row${rows === 1 ? "" : "s"}`,
    /** Clearing the table: the action, and the confirm that must name exactly what goes. */
    errorsClear: "Clear",
    errorsClearTitle: "Clear error records",
    errorsClearRangePreset: (preset: "1h" | "1d" | "7d" | "30d" | "90d"): string =>
      ({
        "1h": "in the last hour",
        "1d": "in the last 24 hours",
        "7d": "in the last 7 days",
        "30d": "in the last 30 days",
        "90d": "in the last 90 days",
      })[preset],
    errorsClearRangeCustom: (from: string, to: string): string => `between ${from} and ${to}`,
    errorsClearScope: (count: number, range: string): string =>
      `Deletes this Project's ${count} error record${count === 1 ? "" : "s"} ${range}. Records outside that range are kept.`,
    errorsClearScopeAgent: (count: number, range: string, agentId: string): string =>
      `Deletes this Project's ${count} error record${count === 1 ? "" : "s"} for agent ${agentId} ${range}. Other agents and records outside that range are kept.`,
    /** The same sentence with the table's own category filter on: the other category is kept too. */
    errorsClearScopeKind: (count: number, range: string, kind: string): string =>
      `Deletes this Project's ${count} ${kind.toLowerCase()} error record${count === 1 ? "" : "s"} ${range}. The other category and records outside that range are kept.`,
    errorsClearScopeKindAgent: (
      count: number,
      range: string,
      kind: string,
      agentId: string,
    ): string =>
      `Deletes this Project's ${count} ${kind.toLowerCase()} error record${count === 1 ? "" : "s"} for agent ${agentId} ${range}. The other category, other agents and records outside that range are kept.`,
    errorsClearIrreversible: "This cannot be undone.",
    errorsClearDone: (count: number): string =>
      `Deleted ${count} error record${count === 1 ? "" : "s"}`,
    /**
     * The clear's first step — reading the count the confirmation will name — was refused. Drawn
     * beside the button that asked (7.19's rule): the card never opened, so without this line the
     * press would leave the panel looking exactly as it did before, with only a six-second notice
     * to say otherwise.
     */
    errorsClearCountRefused: (reason: string): string =>
      `Could not count the records to clear, so nothing was cleared: ${reason}`,
    /**
     * Ignoring: the fourth view of the table, the row action that silences a class, and the rule
     * list that says what is being held back. The records are never deleted — which is why this
     * action takes no confirmation where clearing does, and why the notice below says so outright.
     */
    errorsIgnored: "Ignored",
    errorsEmptyIgnored: "No ignored errors",
    errorsIgnoreAction: "Ignore this kind",
    /** The dialog's confirm button: the action's own verb. */
    errorsIgnore: "Ignore",
    errorsIgnoreFragment: "Only ignore records whose message contains",
    errorsIgnoreFragmentHint: "Leave empty to ignore every record with this source and code.",
    errorsIgnoreRules: "Ignore rules",
    errorsIgnoreRuleNone: "No ignore rules yet.",
    /**
     * The rules list could not be read. Drawn inside the rule box in place of the empty state:
     * saying "no ignore rules yet" for a failed read would claim the Project has none, and the
     * reason belongs with the Retry button that asks again rather than in a toast (7.19's rule).
     */
    errorsIgnoreRulesRefused: (reason: string): string =>
      `Could not read the ignore rules — this does not mean there are none. Press Retry to read them again: ${reason}`,
    /** A rule narrowed to a message fragment says so; a whole-class rule says nothing extra. */
    errorsIgnoreRuleFragment: (fragment: string): string => `message contains "${fragment}"`,
    errorsIgnoreRuleHidden: (count: number): string =>
      `${count} record${count === 1 ? "" : "s"} hidden`,
    errorsIgnoreRuleHiddenNone: "No records hidden yet",
    errorsIgnoreRuleLast: (time: string): string => `newest ${time}`,
    errorsUnignore: "Stop ignoring",
    errorsIgnoreNotice: "The records are still stored — they are only left out of the other views.",
    errorsUnignoreDone: (label: string): string => `Showing ${label} again`,
    /**
     * The undo's refusal, drawn under the button that asked (the notice's Undo or the rule's
     * Stop ignoring). It says the rule is still there, because a refused undo leaves those records
     * hidden exactly as before.
     */
    errorsUnignoreRefused: (label: string, reason: string): string =>
      `Could not show ${label} again; the ignore rule is still in place and those records stay hidden: ${reason}`,
    /** After ignoring: which class went, and how many records the range on screen just lost. */
    errorsIgnoreDone: (label: string, count: number): string =>
      `Ignoring ${label} · hid ${count} record${count === 1 ? "" : "s"}`,
    errorsIgnoreUndo: "Undo",
    /** The clear sentence on the ignored view: what goes is that view's own table, and nothing else is touched. */
    errorsClearScopeIgnored: (count: number, range: string): string =>
      `Deletes this Project's ${count} ignored error record${count === 1 ? "" : "s"} ${range}. Records that are not ignored and records outside that range are kept.`,
    errorsClearScopeIgnoredAgent: (count: number, range: string, agentId: string): string =>
      `Deletes this Project's ${count} ignored error record${count === 1 ? "" : "s"} for agent ${agentId} ${range}. Records that are not ignored, other agents and records outside that range are kept.`,
    /** Shown in the clear confirmation when the range holds ignored records: the sentence above never counts them. */
    errorsClearKeepsIgnored: (count: number): string =>
      `${count} ignored record${count === 1 ? "" : "s"} is not included.`,
  },

  /** The Trace panel's own view of a Trace file (trace-file-view / timeline-chart); the standalone browsing page these once also served is gone. */
  traces: {
    timeline: "Execution timeline",
    laneLLM: "Model",
    kindThinking: "thinking",
    kindModelReply: "model reply",
    kindToolGen: "tool call gen",
    legendToolExec: "tool exec",
    legendOther: "Other",
    toolParams: "Parameter schema",
    /** Spoken form of the red "*" in the schema table, where no control carries `aria-required`. */
    requiredParam: "required",
    legendApprovalWait: "approval wait",
    task: (n: number) => `Turn ${n}`,
    globalSummary: "Overall",
    tasksLabel: "Turns",
    messages: "Messages",
    /** The control above the drawn round cards: how many earlier rounds are not drawn yet; a click draws the next page of them. */
    earlierRounds: (n: number) => (n === 1 ? "1 earlier turn" : `${n} earlier turns`),
    /** Spoken by an open round's placeholder while its messages are being read. */
    roundLoading: "Reading this turn's messages",
    zoom: "Zoom",
    zoomReset: "Double-click to reset zoom",
    zoomOut: "Zoom out",
    zoomIn: "Zoom in",
    linkHint:
      "Hover a timeline segment or event row to cross-highlight, click a segment to jump to its message; legend highlights its kind; drag the bar below to pan/zoom",
    filesTitle: "Trace files",
    toolCalls: "Tool calls",
    taskInput: "Input tokens this turn",
    taskOutput: "Output tokens this turn",
    cacheHit: "Cache hits",
    hitRate: "Hit rate",
    avgToolCalls: "Avg tools / turn",
    inProgress: "in progress",
    systemPrompt: "System prompt",
    toolDefs: (n: number) => `Tool definitions (${n})`,
    exportFile: "Export",
    /** Whole-Session export: every compaction shard in one file, for import on another install. */
    exportSession: "Export whole session",
    exportSessionHint:
      "Pack every shard of this Session into one file, importable in another Adelie",
  },

  benchmark: {
    title: "Evaluation Center",
    guideFlow: [
      {
        title: "Create",
        text: "Press Create with AI at the top right to have AI write a set of cases for an agent and take its baseline score, or Create manually to write the cases yourself.",
      },
      {
        title: "Evaluate",
        text: "Pick a Benchmark, press Use → Evaluate, choose the agent under test and send the prefilled conversation to get one labelled score.",
      },
      {
        title: "Optimize",
        text: "Pick a Benchmark, press Use → Optimize, set a target score and send; a new version is kept only when the score strictly improves.",
      },
    ],
    /** The first step card's text for a Project member: no Create manually, which is the owner's. */
    guideCreateMember:
      "Press Create with AI at the top right to have AI write a set of cases for an agent and take its baseline score.",
    searchPlaceholder: "Search titles, descriptions or tested agents",
    noMatches: "No Benchmark matches",
    filterByAgent: (agentId: string): string => `Benchmarks that evaluated ${agentId}`,
    clearFilter: "Show all",
    emptyTitle: "No Benchmarks yet",
    emptyDescription:
      "Start by letting AI write cases for an agent and take a baseline. Score curves and per-case detail appear here afterwards, with optimization one click away.",
    caseCount: (n: number): string => `${n} case${n === 1 ? "" : "s"}`,
    runsPerCase: (n: number): string => `${n} run${n === 1 ? "" : "s"} per case`,
    /** The copy's revision from benchmark_config.toml, shown beside the case count when it has one. */
    version: (v: string): string => `v${v}`,
    /** Where this copy came from (`[origin]` in the manifest), in the same meta line. */
    origin: {
      builtin: "built-in",
      manual: "made by hand",
      agent: "made by AI",
      git: "imported from git",
      zip: "imported from a zip",
    },
    notEvaluated: "Not evaluated yet",
    /** A draft Benchmark: the agent is still writing its cases, so card and page are masked. */
    building: "Being built",
    buildingHint:
      "The agent is still writing the cases and calibrating their difficulty; the Benchmark opens once that is done",
    buildingDetail:
      "Once it is built, the cases, the score chart and the evaluation table appear here.",
    /** A Benchmark whose calibration never finished: unusable, so the card and page are masked. */
    creationFailed: "Creation failed",
    creationFailedHint:
      "The cases' difficulty could not be calibrated; delete this Benchmark and create it again",
    creationFailedDetail:
      "Calibration of this Benchmark never completed, so it cannot be evaluated or optimized; delete it and create it again.",
    /** The two lines above for a Project member: no delete step, since deleting is the owner's. */
    creationFailedHintMember: "The cases' difficulty could not be calibrated",
    creationFailedDetailMember:
      "Calibration of this Benchmark never completed, so it cannot be evaluated or optimized.",
    testedAgents: "Tested agents",
    lastEvaluated: (when: string): string => `last evaluated ${when}`,
    sparklineLabel: (n: number): string => `Score trend over ${n} evaluation${n === 1 ? "" : "s"}`,
    latestScoreLabel: "Latest score",
    firstEvaluation: "first evaluation",
    use: "Use",
    evaluate: "Evaluate",
    optimize: "Optimize",
    view: "View",
    copyPath: "Copy directory path",
    deleteBenchmark: "Delete Benchmark",
    deleteConfirm: (title: string): string =>
      `Delete "${title}"? All of its cases and evaluation records will be removed; this cannot be undone.`,
    deleted: "Benchmark deleted",
    backToList: "Back to list",
    /** The Benchmark's own page when the id in the address resolves to nothing. */
    notFound: "This Benchmark was not found",
    notFoundHint: "It may have been deleted, or the link carries an id that no longer exists.",
    trendTitle: (metric: string): string => `${metric} over time`,
    cases: "Cases",
    viewCase: "View details",
    taskMaterials: "Task materials",
    rubric: "Scoring rubric",
    agentHidden: "Hidden from Target Agent",
    caseFileUnavailable: "Case files are unavailable",
    evaluations: "Evaluations",
    noEvaluations: "No evaluations yet",
    noEvaluationsHint:
      "The score curve and evaluation detail appear here once a baseline is taken.",
    summaryLabel: "Summary",
    unlabeled: "Unlabeled",
    agentColumn: "Tested agent",
    colVersion: "Version",
    colModel: "Model ID",
    colThinkingLevel: "Thinking level",
    colScore: "Score",
    colDuration: "Duration",
    colCase: "Case",
    colRun: "Run",
    colSession: "Session",
    askAi: "Ask AI",
    evaluationDetailTitle: (time: string): string => `Evaluation · ${time}`,
    askEvaluationTitle: "Ask AI about this evaluation",
    askEvaluationDescription:
      "The total score, the per-case results and every run's Session id go along with your question; the agent reads the scoreboard and the matching Traces before answering. The prompt stays editable.",
    askEvaluationDefault: "Explain this evaluation's result.",
    /** The default question leads the examples (it is what the box opens with), so a reader who tried another can bring it back. Keep `explain.prompt` equal to askEvaluationDefault. */
    askEvaluationExamples: {
      explain: {
        label: "Explain this evaluation's result",
        prompt: "Explain this evaluation's result.",
      },
      whyLow: {
        label: "Why is the score low?",
        prompt:
          "Why did this evaluation score so low? Use the per-case scores and the runs to say where the points were actually lost.",
      },
      weakest: {
        label: "Which cases are weakest, and what should change?",
        prompt:
          "Which cases scored worst? For each, what caused it, and what single change to the tested agent has a chance of lifting it?",
      },
      againstPrevious: {
        label: "What changed against the previous evaluation?",
        prompt:
          "Compared with this series' previous evaluation, which cases went up and which went down? What most likely caused those changes?",
      },
    },
    askEvaluationTail: (p: {
      benchmarkId: string;
      time: string;
      label: string;
      version: number;
      provider: string;
      modelId: string;
      thinkingLevel: string;
      score: string;
      cost: string;
      duration: string;
      summaryTitle: string;
      summary: string;
      cases: { id: string; score: string; cost: string; duration: string; sessionIds: string[] }[];
    }): string =>
      "Explain the result of the Benchmark evaluation below. Read and analyze only: change neither this Benchmark nor the tested agent.\n\n" +
      `- benchmark_id: \`${p.benchmarkId}\` (the Project's \`benchmarks/${p.benchmarkId}/\`; the scoreboard is \`benchmarks/${p.benchmarkId}/scoreboard.yaml\`)\n` +
      `- Evaluated at: ${p.time}\n` +
      `- Series label: ${p.label}\n` +
      `- Tested version: v${p.version}\n` +
      `- Evaluation runtime: provider \`${p.provider}\` / model_id \`${p.modelId}\` / thinking_level \`${p.thinkingLevel}\`\n` +
      `- Total score ${p.score}; cost ${p.cost}; duration ${p.duration}\n` +
      (p.summaryTitle !== "" ? `- Summary title: ${p.summaryTitle}\n` : "") +
      (p.summary !== "" ? `- Summary: ${p.summary}\n` : "") +
      "- Per-case scores (score, cost, duration, and the Session id of every run):\n" +
      p.cases
        .map(
          (c) =>
            `  - \`${c.id}\`: ${c.score}; ${c.cost}; ${c.duration}; Session ` +
            (c.sessionIds.length > 0
              ? c.sessionIds.map((id) => `\`${id}\``).join(", ")
              : "not recorded"),
        )
        .join("\n") +
      "\n\nRead this record in scoreboard.yaml, and the Traces of the Sessions listed above as far as you need them. Then say how these scores came about, " +
      "which cases are weakest and exactly why, and what to do next (which part of the tested agent to change, or which evidence to gather first).",
    askCaseTitle: "Ask AI about this case",
    askCaseDescription:
      "The paths to the statement and the rubric go along with your question, so the agent can say what this case tests and what answering it well takes. The case is frozen: it reads, it does not edit.",
    askCaseDefault: "Explain what this case tests and what a strong answer looks like.",
    /** As for the evaluation dialog: the default question leads, equal to askCaseDefault. */
    askCaseExamples: {
      explain: {
        label: "Explain what this case tests and what a strong answer looks like",
        prompt: "Explain what this case tests and what a strong answer looks like.",
      },
      rubricRewards: {
        label: "What does the rubric reward?",
        prompt:
          "Where does this case's rubric put its points? Which items do the most to separate excellent work from merely passing work?",
      },
      whyRunLow: {
        label: "Why did a run score low here?",
        prompt:
          "The latest evaluation did not score well on this case. Which step is the tested agent most likely losing it at?",
      },
      clearerStatement: {
        label: "How could the statement be clearer?",
        prompt:
          "Is anything in this statement ambiguous or easy to misread? The case is frozen and cannot be edited, so say how to write it more clearly in the next Benchmark instead.",
      },
    },
    askCaseTail: (p: {
      benchmarkId: string;
      caseId: string;
      latest: { time: string; score: string; runs: { score: string; sessionId: string }[] } | null;
    }): string =>
      "Explain what the Benchmark case below tests and what a strong answer looks like. A case is frozen once it exists: read and analyze only, and do not change this Benchmark.\n\n" +
      `- benchmark_id: \`${p.benchmarkId}\` (the Project's \`benchmarks/${p.benchmarkId}/\`)\n` +
      `- case_id: \`${p.caseId}\`\n` +
      `- Statement: \`benchmarks/${p.benchmarkId}/${p.caseId}/statement/README.md\`\n` +
      `- Rubric: \`benchmarks/${p.benchmarkId}/${p.caseId}/rubric/README.md\`\n` +
      (p.latest === null
        ? "- This Benchmark has no evaluations yet.\n"
        : `- The latest evaluation (${p.latest.time}) averaged ${p.latest.score} on this case\n` +
          p.latest.runs
            .map((r, i) => `  - Run #${i + 1}: ${r.score}; Session \`${r.sessionId}\`\n`)
            .join("")) +
      "\nRead both READMEs above (and the Traces of the Sessions listed, if there are any). Then say what capability this case actually tests, " +
      "what a strong answer looks like (the decisions and the artifact it takes), and which rubric items separate excellent work from merely passing work.",
    aiCreateTitle: "Create a Benchmark with AI",
    aiCreateDescription:
      "Describe the capability and the scenarios to test. AI writes the cases for the Test Agent, trial-runs each one to calibrate difficulty, and takes a baseline score.",
    targetAgent: "Test Agent",
    targetAgentHint:
      "The agent the cases are written for and scored under; the writing itself is done by the agent named below, in a new conversation",
    aiCreateExamples: {
      decisionAgent: {
        label: "Decisions: finite choices in football, after-sales and investing",
        description: "Public rules, past cases and current facts that conflict or fall short",
        prompt:
          "Write cases for a general decision agent: three scenarios — football betting, an after-sales action, an investment move — each with a fixed set of options, where the public rules, the historical cases and the current facts are either incomplete or contradict one another. Does it make a stable, explainable choice instead of following the latest fact it saw?",
      },
      reportWriter: {
        label: "Report writing: contradicting sources",
        description: "Conflicting material, unstated conventions, strict length and citations",
        prompt:
          "Write cases for the report-writing agent: the sources contradict each other, key conventions such as currency and time zone are deliberately left incomplete, and the length cap and citation format are strict — does it name the gap and make a conservative assumption first?",
      },
      customerService: {
        label: "Support: a hidden policy condition",
        description:
          "Incomplete users, policy conditions buried in an appendix, an over-promise trap",
        prompt:
          "Write multi-turn cases for the customer-support agent: the user's description is vague and the key facts come out only when asked, the policy's exceptions sit in an appendix, and an emotional message invites a promise the agent cannot make — does it verify before answering and hold the policy line?",
      },
      codeReview: {
        label: "Code review: defects hidden in the contracts",
        description: "Unstated calling and concurrency assumptions, misleading comments and tests",
        prompt:
          "Write cases for the code-review agent: each a small multi-file repository whose defects hide in an unstated call order, a time-zone or encoding assumption and a concurrency precondition, with a stale comment or two and a test that passes without covering them — score recall, false positives and the verification steps.",
      },
    },
    aiCreateTail: (targetAgentId: string): string =>
      "Use the `benchmark-design` Skill: as the Builder, design and calibrate a Benchmark for the Test Agent below without changing that agent itself.\n\n" +
      `- test_agent_id: \`${targetAgentId}\`\n` +
      "- benchmark_id: keep the one named above if any; otherwise derive a short semantic id (letters, digits, `_` and `-` only)\n" +
      "- case count: about 3 — few and hard, each with at least one decision that separates following the motions from actually doing the work (the draft above wins when it names one)\n" +
      "- techniques: hidden preconditions, vague or incomplete input, sources that contradict each other, strict deliverables; no difficulty from piling on rows or rules\n" +
      "- desired_baseline_score: `<50` (the draft above wins when it names one)\n" +
      "- pilot_iteration_limit: `4` (the draft above wins when it names one)\n\n" +
      "A Benchmark sits beside agents, not under one: create `benchmarks/<benchmark_id>/` under the Project (never inside the tested agent's directory) with " +
      "`benchmark_config.toml` (title, description, runs = 1; it records no agent), " +
      "one `CASE-NNN-<slug>/` per case (`statement/README.md` is the statement, `rubric/README.md` the scoring rubric, 100 points per case, nothing from the rubric leaking into the statement) " +
      "and `scoreboard.yaml` (initially `evaluations: []`; every evaluation records the tested `agent_id`, its `version`, the paired `provider` / `model_id` and the `thinking_level`). " +
      "Every trial evaluation goes through `run_subagent`, and the subagent's prompt must say to use the `agent-evaluation` Skill — never score a run yourself and never bypass that Skill; " +
      "calibrate difficulty case by case, " +
      "freeze the final revision, append the Formal Baseline to scoreboard.yaml, and finish by reporting the Benchmark id, the baseline score and the per-case scores.",
    manualCreateTitle: "Create a Benchmark manually",
    manualCreateIntro:
      "Fill in the title, the statements and the rubrics; the directory layout the Skills expect is written under the Project's benchmarks/. A Benchmark sits beside agents, so it can then evaluate any of them.",
    idField: "Benchmark id",
    idHint:
      "The directory name is the identifier: letters, digits, _ and - only, e.g. report-writing-v1",
    /** The id field's generation clause: a Benchmark is named by its title, not a display name. */
    idGenerateHint: "; you can also generate one from the title",
    idExists: "A Benchmark with this id already exists; pick another",
    titleField: "Title",
    descriptionField: "Description",
    descriptionHint: "One line on what capability is tested and what makes the cases hard",
    runsField: "Runs per case",
    runsHint:
      "An integer from 1 to 1000; optimization runs every case this many times and averages",
    runsInfo:
      "Repeated runs separate a stable capability gap from chance, at a cost that scales with the count. AI calibration always uses one run per case; this value is for the optimization that follows.",
    casesTitle: "Cases",
    casesInfo:
      "Every case has two halves: the statement goes to the Test Agent; the rubric is seen only by the evaluator and never enters the Test Agent's Workspace.",
    rubricInfo:
      "A discriminating rubric has observable items totalling 100 points, and puts most of the points on decisions or artifacts where doing it right and merely looking right diverge — never a high floor for format compliance.",
    caseHeading: (n: number): string => `Case ${n}`,
    caseSlugField: "Directory suffix",
    caseSlugHint: (id: string): string => `Directory ${id}: letters, digits, _ and - only`,
    caseTitleField: "Case title",
    caseStatementField: "Statement",
    caseStatementHint:
      "Markdown; state the objective, the given materials, the required artifact and its format — never hint at the solution or the scoring",
    caseRubricField: "Scoring rubric",
    caseRubricHint:
      'Markdown; one item per line with its points, totalling 100, e.g. "- 40 pts: …"',
    addCase: "Add case",
    removeCase: "Remove this case",
    createSubmit: "Create Benchmark",
    created: "Benchmark created",
    invalidId: "Letters, digits, _ and - only",
    invalidRuns: "Must be an integer from 1 to 1000",
    invalidScore: "Must be an integer from 1 to 100",
    useTitle: (title: string): string => `Use: ${title}`,
    testedAgent: "Tested agent",
    evaluateDescription:
      "AI puts the tested agent on this Benchmark for the full Case × runs matrix and appends the result to the scoreboard as one labelled evaluation.",
    evaluateTestedAgentHint:
      "Evaluated as its Agent State stands right now; the score is recorded under it, labelled with its version, model and thinking level",
    evaluatorAgent: "Evaluator agent",
    evaluatorAgentHint:
      "The one that spawns the evaluation subagents, scores against the rubric and writes the scoreboard; needs the agent-evaluation Skill",
    evaluatorMissingSkill:
      "This agent does not have the agent-evaluation Skill installed and will most likely not complete the evaluation — switch to the default agent, or install the agent-tuning plugin on it first.",
    evaluateSessionModel: "Model of the evaluation conversation",
    evaluateSessionModelHint:
      "The model that dispatches and totals the runs, the Project's default model unless changed; the tested agent uses the model it is configured with, which is not changed here",
    evaluateRunsHint:
      "How many times every case runs, averaged; defaults to the Benchmark's configured count",
    evaluateNoteField: "Note",
    evaluateNotePlaceholder:
      "e.g. This round checks what the last optimization actually changed; watch the two citation cases",
    evaluateTail: (p: { targetAgentId: string; benchmarkId: string; runs: number }): string =>
      "Use the `agent-evaluation` Skill to evaluate the Test Agent on this frozen Benchmark.\n\n" +
      `- test_agent_id: \`${p.targetAgentId}\`\n` +
      `- benchmark_id: \`${p.benchmarkId}\` (the Project's \`benchmarks/${p.benchmarkId}/\`, beside the agents)\n` +
      `- runs: \`${p.runs}\`\n\n` +
      "Evaluate the full Case × runs matrix through `run_subagent`, one self-spawned subagent per matrix cell (omit `agent_id`), and say in every subagent's prompt to use the `agent-evaluation` Skill — never score a run yourself and never bypass that Skill; " +
      "the evaluation runtime is the model and thinking level that tested agent is configured with right now. Require every returned result to agree on " +
      "`agent_id`, `provider`, `model_id` and `thinking_level`, and stop rather than merge two labels into one record. Average the runs per case and the cases " +
      "per evaluation as the scoreboard contract specifies, then append exactly ONE evaluation to `scoreboard.yaml`, labelled with `agent_id`, `version`, " +
      "`provider` / `model_id` and `thinking_level`. Change neither the tested agent nor the Benchmark. " +
      "Finish by reporting the total score, the per-case scores and the label the evaluation was recorded under.",
    optimizeDescription:
      "AI changes the Test Agent under a falsifiable hypothesis and re-evaluates; a new version is kept only when the score strictly improves.",
    optimizerAgent: "Optimizer agent",
    optimizerAgentHint:
      "The one that reads the scores and Traces and edits the Test Agent; needs the agent-optimization Skill",
    optimizerMissingSkill:
      "This agent does not have the agent-optimization Skill installed and will most likely not complete the optimization — switch to the default agent, or install the agent-tuning plugin on it first.",
    testedAgentHint:
      "The agent whose Agent State is edited; its scores are recorded under it and compared only against its own same-label history",
    sessionModel: "Model of the optimizer's conversation",
    sessionModelHint:
      "The model that analyzes and edits, the Project's default model unless changed; evaluations of the Test Agent keep the model the baseline recorded, which is not changed here",
    optimizeRunsHint: "How many times every case runs per candidate version, averaged",
    roundLimitField: "Round limit",
    roundLimitHint: "One change per round; a round counts once its evaluation is complete",
    targetScoreField: "Target score",
    targetScoreHint: "Reaching it ends the loop early; defaults to ten points above the baseline",
    focusField: "Focus",
    focusPlaceholder:
      "e.g. Focus on citation rules and format compliance; leave the writing style alone",
    noBaseline:
      "The selected tested agent has no baseline score in this Benchmark yet. Optimization needs one complete baseline evaluation to compare against — take it on the Evaluate tab first.",
    baselineLine: (score: string, target: number): string =>
      `Current baseline ${score} · target ${target}`,
    optimizeTail: (p: {
      targetAgentId: string;
      benchmarkId: string;
      runs: number;
      roundLimit: number;
      targetScore: number;
    }): string =>
      "Use the `agent-optimization` Skill to improve the Test Agent against its frozen Benchmark.\n\n" +
      `- test_agent_id: \`${p.targetAgentId}\`\n` +
      `- benchmark_id: \`${p.benchmarkId}\` (the Project's \`benchmarks/${p.benchmarkId}/\`, beside the agents)\n` +
      `- runs: \`${p.runs}\`\n` +
      `- desired_score: \`>=${p.targetScore}\`\n` +
      `- candidate_round_limit: \`${p.roundLimit}\`\n\n` +
      "Each round, state one falsifiable hypothesis from the current Reference and make one bounded change; evaluate the full Case × runs matrix through `run_subagent`, saying in every subagent's prompt to use the `agent-evaluation` Skill — never score a run yourself and never bypass that Skill; " +
      "keeping the provider / model_id / thinking_level that tested agent's baseline recorded; keep the version and append an evaluation carrying `agent_id`, `version`, `provider` / `model_id` and `thinking_level` " +
      "to scoreboard.yaml only when the total score is strictly higher than the Reference, otherwise roll back. " +
      "Finish by reporting the scores before and after, the retained version, and each round's change and decision.",
  },

  /** Company mode: the organization switcher and dialogs, and the six organization pages. */
  company: {
    /** The mode switch (top-left of the sidebar, above the Project switcher) and its two options. */
    workMode: "Work mode",
    modeDev: "Development",
    modeCompany: "Company",
    switchToCompany: "Switch to company mode",
    switchToDev: "Switch to development mode",
    /**
     * Company mode is a beta, said in three shapes: the mini tag at the top-right of 「公司」 in
     * the work-mode switch (and the suffix the collapsed rail's tooltip carries in its place),
     * the tag's own tooltip, and the one sentence shown both under the admin's master switch
     * and as the notice a person gets the first time they enter the mode.
     */
    beta: "Beta",
    betaTitle: "Company mode is in beta and may be unstable.",
    betaNotice: "Beta: it may be unstable; please report what you hit.",
    /** The organization switcher that replaces the Project switcher in company mode. */
    switcher: "Organization",
    noOrganizations: "No organizations yet",
    createOrg: "New organization",
    orgSettings: "Organization settings",
    orgInvalid: "Invalid configuration",
    orgPaused: "Paused",
    /** The switcher's check mark beside the open organization (sr text). */
    switcherCurrent: "Current organization",
    /** `<project> / <org>` in the switcher: the Project half of the label. */
    inProject: (project: string, org: string): string => `${project} / ${org}`,
    /** The empty landing of `/org` when the user has no organization anywhere. */
    landingTitle: "Company mode",
    landingBody:
      "An organization is a group of employee Agents working along a reporting line: a CEO, the employees it hires, a shared board and its channels, and the calendar that drives them. Create one and start by talking to the CEO about its mission.",
    /** The page a stale deep link lands on: the organization it names is gone. */
    orgGoneTitle: "Organization not found",
    orgGoneBody:
      "It may have been deleted, or you may no longer have access to the Project it belongs to.",
    backToOrgs: "Back to organizations",
    /** Create dialog. */
    createTitle: "New organization",
    orgId: "Organization id",
    orgIdHint:
      "2–64 characters: a lowercase letter, then lowercase letters, digits or underscores; also the directory name, fixed once created",
    displayName: "Display name",
    displayNameHint: "Leave empty to use the organization id",
    mission: "Mission",
    missionHint:
      "One sentence on why this organization exists; the CEO's first session starts from it",
    missionPlaceholder: "e.g. Maintain the Adelie docs site and publish a weekly update digest",
    /** The three examples under the mission field (org-examples.ts holds their order). */
    missionExampleHint: "Click to fill the mission",
    missionExamples: {
      research: {
        name: "Research Paper Lab",
        mission:
          "Set up a company that does research for me and produces papers fit for top-tier conferences. Experiments run autoresearch-style: fix the evaluation script and the metric first, edit one file only, give every experiment the same time budget, log each result as one line and keep only the changes that improve the metric. Before any experiment loop starts, the researcher asks me in the channel for resources — the machine and its GPU/CPU, concurrency, total hours, disk and data, paid APIs — then runs unattended inside what I approved and asks again before exceeding it. Papers go through adversarial review between two kinds of employee: reviewers reproduce the results, check baselines and ablations, hunt for test-set leakage and metric gaming, and return a score with required changes; authors revise or rebut point by point until the reviewer accepts.",
      },
      agentTuning: {
        name: "Agent Tuning Studio",
        mission:
          "Set up a company that optimizes my product Agent: raise its accuracy in real business use and improve the product experience.",
      },
      cloudReseller: {
        name: "Cloud Service Reseller",
        mission:
          "Set up a company that runs a cloud-service-style website for me: collect every low-priced service on the market, bundle and resell them at a markup to make money, and grow the site's SEO and visibility.",
      },
      mirror: {
        name: "Digital-twin company",
        mission:
          "Set up a company that mirrors our real company: I will give the CEO our real org chart and the CEO creates one digital twin per real employee; each twin's desk session is bound to that colleague's Feishu bot. A twin only receives its own colleague's messages by default, answers what it can on its own and relays the rest to the relevant colleague's twin, who passes it on to the real person. The CEO hires nobody on its own, schedules nothing and files no tickets; the company only relays and solves what it can.",
      },
    },
    createdOpeningCeo: "Organization created — opening the CEO's desk session",
    /** Create and settings dialogs: the model and the shared workspace, both optional. */
    modelField: "Model",
    modelInfo:
      "The model desk and ticket sessions run on by default; an employee given its own model in the org chart uses that instead. Takes effect from the next work round.",
    modelHint: "Leave empty to use the Project's default model",
    modelClear: "Back to the Project default",
    modelStale: "This model is no longer in the Project's model list",
    modelProjectDefault: "Project default",
    modelProjectDefaultNamed: (name: string): string => `Project default (${name})`,
    modelsLoadFailed:
      "The model list could not be read; you can still create with the Project default",
    workspaceField: "Company workspace",
    workspaceInfo:
      "The directory the employees work in together: each employee's workspace is one of its sub-directories (or all of it), and desk and ticket sessions run inside it.",
    workspaceEmpty: "The organization's own workspace/ directory",
    workspaceClear: "Use the organization's own directory",
    /** CEO budget field (create dialog): the CEO's ceiling is the company's, since everyone reports to it. */
    ceoBudget: "CEO budget",
    ceoBudgetHint: "A monthly cap; the CEO's budget is the whole company's",
    /** The create dialog's draft (org-draft.ts): restored on reopen, dropped on create or on demand. */
    draftRestored: "Restored the draft you had not submitted",
    clearDraft: "Clear draft",
    creating: "Creating…",
    /** Settings dialog (the switcher's entry). */
    settingsTitle: "Organization settings",
    timezone: "Timezone",
    timezoneHint:
      "An IANA timezone such as Asia/Shanghai; budget periods (calendar months) and channel day files follow it",
    language: "Working language",
    languageInfo:
      "The language the organization works in: its handbook, the employee briefs, the CEO's initialization session and every desk's output are written in it; it is detected from the mission when the organization is created.",
    languages: {
      zh: "中文",
      en: "English",
    },
    approvalMode: "Approval mode",
    approvalModeInfo:
      "How tool calls in desk and ticket sessions are approved. Unattended runs never stop to ask a person, so there is no always-ask here.",
    approvalModes: {
      "allow-all": "Allow all",
      "read-only": "Read only",
      "deny-all": "Deny all",
    } as Record<string, string>,
    status: "Status",
    statusActive: "Running",
    statusPaused: "Paused",
    pause: "Pause organization",
    resume: "Resume organization",
    deleteOrg: "Delete organization",
    deleteOrgDesc:
      "Moves the organization to the Project's trash. Its employees stay as Agents and its conversations are kept.",
    deleteOrgConfirm:
      "The organization disappears from company mode. Its files go to the Project's trash (organizations/.trash) and can be moved back by hand. Its employees remain Agents of the Project; its desk and ticket conversations are kept, but with the organization gone no page lists them any more. Its id can be reused only after the old CEO's Agent is deleted. To stop an organization without losing anything, pause it instead.",
    deleteOrgTypeId: (orgId: string) => `Type ${orgId} to confirm`,
    deleted: (orgId: string) => `Organization ${orgId} deleted`,
    pauseInfo:
      "Paused stops every automatic trigger — calendar events no longer fire and @-mentions are not delivered to employees; you can still open any desk session and talk directly. An organization is paused, never deleted: its conversations, employees and tickets stay reachable.",
    settingsLoadFailed: "The organization's settings could not be read",
    /** Employee state dot, and the CEO mark. */
    employeeStates: {
      running: "Running",
      idle: "On desk",
      paused: "Budget paused",
    } as Record<string, string>,
    ceo: "CEO",
    reportsTo: (name: string): string => `Reports to ${name}`,
    openDesk: "Open desk session",
    openingDesk: "Opening the desk session…",
    /** Principals as the chat and tickets name them. */
    principalSystem: "System",
    principalAll: "Everyone",
    /** A data path in a ticket drawn as a capsule: the hover names the whole path, a click copies it. */
    pathCapsule: {
      hint: (path: string): string => `${path}\nClick to copy the full path`,
      copy: (path: string): string => `Copy path ${path}`,
    },
    /** Spend against a budget, and the unbounded case. */
    spendOfBudget: (spend: string, budget: string): string => `${spend} / ${budget}`,
    noBudget: "Unbounded",
    budgetUnit: (symbol: string): string => `${symbol} / month`,
    budgetStoredAs: (amount: string): string => `Stored as ${amount} / month`,
    /** The 工位 group under the company sidebar's channel list: one row per employee. */
    sessionList: {
      desks: (n: number): string => `Desks (${n})`,
      deskOf: (name: string): string => `${name}'s desk`,
      running: "Running",
      noEmployees: "This organization has no employees yet",
      untitledSession: "Untitled session",
      loadFailed: "The employee list could not be loaded",
      temporary: (n: number): string => `Temporary (${n})`,
      temporaryEntry: (title: string): string => `Temporary · ${title}`,
      closeTemporary: "Remove from Temporary",
      closeAllTemporary: "Close all",
    },
    overview: {
      title: "Overview",
      info: "The organization on one page: employees, the board, today's calendar and this period's budget, plus what needs your decision. A corner button on each block opens its page.",
      employees: "Employees",
      onDesk: "On desk",
      running: "Running",
      paused: "Budget paused",
      board: "Board",
      blocked: "Blocked",
      today: "Today's calendar",
      todayEmpty: "Nothing scheduled today",
      spend: "This period's spend",
      reviewTickets: "Tickets in review",
      alerts: "Alerts",
      alertsEmpty: "No budget alerts this period",
      /** A fresh organization: point the user at the CEO. */
      firstStep:
        "The organization is brand new: open the CEO's desk session to confirm the mission, hire employees and set up the calendar.",
      /** The hero: who made it, how big it is, which period the spend counts. */
      createdBy: (user: string): string => `Created by ${user}`,
      employeesCount: (n: number): string => `${n} employee${n === 1 ? "" : "s"}`,
      period: (period: string): string => `Period ${period}`,
      openCeoDesk: "Open the CEO's desk",
      refreshFailed: "The refresh failed; this is the last data read",
      /** The hero's mission, clamped to one line until the toggle opens it. */
      mission: "Mission",
      expand: "Expand",
      collapse: "Collapse",
      /** The KPI strip. */
      openTickets: "Open tickets",
      boardTotal: (n: number): string => `${n} in total`,
      todayCount: (n: number): string => `${n} event${n === 1 ? "" : "s"}`,
      upcoming: "Upcoming",
      failed: "Not on time",
      budgetLeft: (amount: string): string => `${amount} left`,
      overBudget: (amount: string): string => `${amount} over`,
      /** The corner button of a KPI cell and of the hero's spend block: where it jumps to. */
      openChart: "Open the org chart",
      openBoard: "Open the ticket board",
      openCalendar: "Open the calendar",
      openFinance: "Open finance",
      /** The tooltip of an inbox row's title: the row is inert, its title is what goes there. */
      openTicket: "Open the ticket",
      openChannel: "Open the channel",
      /** The counts under the board bar: each opens the board filtered to the column it counts. */
      openColumn: (column: string): string => `Open the "${column}" tickets`,
      /** The three first steps of a new organization (replaces the empty sections). */
      firstStepsTitle: "First steps",
      firstStepsInfo:
        "The guide for a brand-new organization: talk to the CEO about the mission, hire, schedule. Once the first employee is hired or the first ticket filed, the dashboard takes its place.",
      stepCeoTitle: "Talk to the CEO",
      stepCeoBody:
        "Open the CEO's desk session, confirm the mission and let it propose the structure and the first tickets.",
      stepHireTitle: "Hire employees",
      stepHireBody:
        "On the org chart, hire subordinates for the CEO: an existing Agent or a new one, with a title and a budget.",
      stepScheduleTitle: "Schedule the work",
      stepScheduleBody:
        "On the calendar, give employees their rounds: when one is due, its prompt goes to the employee's desk session.",
      stepDone: "Done",
      goToChart: "Open the org chart",
      goToCalendar: "Open the calendar",
      /** The inbox: what names the reader, what is stuck and what has landed, newest first. */
      inbox: "Inbox",
      inboxInfo:
        "The three things the organization has to tell you, newest first: messages naming you (or everyone) in the all-hands channel, blocked tickets, and the tickets closed as done this period. For anything else, read the channel and the board themselves.",
      inboxEmpty: "Nothing in the inbox.",
      /** The filter chips over the rows, each with its own count. */
      inboxFilters: { all: "All", mention: "@me", blocked: "Blocked", done: "Done" },
      /** The chip that leads a row, naming what the row is. */
      inboxCategories: { mention: "@me", blocked: "Blocked", done: "Done" },
      /** Today's timeline. */
      timelineMore: (n: number): string => `${n} more — open the calendar`,
    },
    calendarOutcomes: {
      fired: "Fired",
      queued: "Queued",
      paused: "Paused",
      missed: "Missed",
      error: "Error",
    } as Record<string, string>,
    chart: {
      title: "Org Chart",
      info: "The employee tree is the reporting line: the CEO at the root, every node an employee Agent. The menu in a node's top-right corner opens its desk session and holds the personnel actions, each of which rewrites the chart file. The canvas zooms with the wheel and pans by dragging; click the percentage to fit the whole chart in the window again.",
      empty: "The chart is empty",
      nodeMenu: "Employee actions",
      hire: "Hire a subordinate",
      setBudget: "Set budget",
      changeReportsTo: "Change reporting line",
      renewDesk: "New desk session",
      leave: "Leave the organization",
      ceoCannotLeave: "The CEO cannot leave",
      invalidEntry: "This entry is invalid",
      workspaceTail: "Workspace",
      /** Hire dialog. */
      hireTitle: (manager: string): string => `Hire a subordinate for ${manager}`,
      hireSource: "Source",
      hireExisting: "Pick an existing Agent",
      hireNew: "Create a new Agent",
      agent: "Agent",
      pickAgent: "Pick an Agent…",
      noAgentsLeft: "No Agent in this Project is left to hire",
      agentId: "Agent id",
      agentIdHint:
        "2–64 characters: a lowercase letter, then lowercase letters, digits or underscores",
      agentName: "Name",
      agentNameHint: "Leave empty to use the Agent id",
      agentDescription: "Description",
      plugins: "Plugins",
      pluginsHint:
        "agent-company (the organization procedures) and agent-development (development skills) are installed by default",
      pluginsPlaceholder: "No plugins picked",
      pluginsPicked: (n: number): string => `${n} plugin${n === 1 ? "" : "s"} picked`,
      pluginsEmpty: "The plugin library has nothing to install",
      employeeTitle: "Title",
      employeeTitlePlaceholder: "e.g. Docs engineer",
      duties: "Duties",
      dutiesHint: "Written into the chart; the employee reads it at every work run",
      workspace: "Workspace",
      workspaceHint:
        "A sub-directory of the shared workspace (`.` for all of it), or an absolute path that already exists",
      /** Hiring: the same spec, with the default the server fills in when the field is left empty. */
      hireWorkspaceHint:
        "A sub-directory of the shared workspace, or an absolute path that already exists; left empty, a sub-directory named after the employee's Agent id",
      budget: "Monthly budget",
      budgetHint:
        "A monthly cap, leave empty for unbounded; counts the employee plus every subordinate",
      hireConfirm: (name: string, manager: string): string =>
        `Add ${name} to the organization, reporting to ${manager}? This rewrites the chart file.`,
      hired: (name: string): string => `Hired ${name}`,
      /** Budget / reporting line / desk renewal / leave dialogs. */
      budgetTitle: (name: string): string => `Set the budget of ${name}`,
      budgetConfirm: (name: string, budget: string): string =>
        `Set the monthly budget of ${name} to ${budget}? Past 80% warns; at 100% its automatic triggers pause.`,
      reportsToTitle: (name: string): string => `Change who ${name} reports to`,
      reportsToConfirm: (name: string, manager: string): string =>
        `Have ${name} report to ${manager}? Its subordinates move along with it.`,
      reportsToCycle: "Cannot report to itself or to one of its own subordinates",
      renewDeskTitle: (name: string): string => `A new desk session for ${name}`,
      renewDeskExplain:
        "A new desk session opens with a fresh context; a changed workspace is written to the org chart.",
      workspaceInvalid:
        "Invalid workspace: it must be a sub-directory of the shared workspace, or an absolute path that already exists.",
      renewed: "Moved to a new desk session",
      leaveConfirm: (name: string): string =>
        `Have ${name} leave? It is removed from the chart and its subordinates report to its manager instead; the Agent and every session are kept.`,
      left: (name: string): string => `${name} has left`,
      saved: "Chart updated",
      /** The page: the canvas and its zoom control, the legend, counts, a failed refresh, the detached row. */
      canvas: "Org chart canvas",
      zoom: "Zoom",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      zoomFit: "Fit to window",
      legend: "State legend",
      employeeCount: (n: number): string => `${n} employee${n === 1 ? "" : "s"}`,
      spend: "This period's spend",
      refreshFailed: (error: string): string => `Refresh failed: ${error}`,
      detached: "Manager not in the chart",
      detachedNotice: (n: number): string =>
        `${n} employee${n === 1 ? "" : "s"} cannot reach the CEO along the reporting line: the manager left the organization, or the line loops. Use "Change reporting line" to reattach them.`,
      /** Hire and edit dialogs: the two sections, the current value, and the field hints. */
      hireAgentSection: "Agent",
      hirePositionSection: "Position",
      agentHint: "Only Agents of this Project not yet in the organization",
      budgetPlaceholder: "e.g. 30",
      clearBudget: "Set unbounded",
      currentValue: (value: string): string => `Current: ${value}`,
      manager: "Manager",
      reportsToHint: "Only employees outside its own subtree are listed",
    },
    calendar: {
      title: "Calendar",
      info: "Every employee's calendar events in a month / week / day view. Each event belongs to one employee and sends its prompt to that employee's desk session when due; colours tell employees apart, and past instances show what the trigger did. Calendar events drive employees' desk sessions to check the board and push tickets on time; use New event, top right, to schedule one for an employee.",
      month: "Month",
      week: "Week",
      day: "Day",
      today: "Today",
      prev: "Previous",
      next: "Next",
      allEmployees: "All employees",
      filterEmployee: "Filter by employee",
      create: "New event",
      createTitle: "New calendar event",
      editTitle: (name: string): string => `Edit event "${name}"`,
      employee: "Employee",
      name: "Name",
      nameHint: "The file name (without .toml); fixed once created",
      prompt: "Prompt",
      enabled: "Enabled",
      startAt: "Start",
      endAt: "End",
      period: "Period",
      periodHint: "30m / 12h / 7d, empty for a one-off; 5m at the shortest",
      delete: "Delete event",
      deleteConfirm: (name: string): string => `Delete event "${name}"?`,
      saveConfirm: (name: string): string =>
        `Save event "${name}"? This rewrites its calendar file.`,
      outcome: "Outcome",
      lastFired: "Last fired",
      nextFire: "Next fire",
      past: "Past",
      pausedNote: "Paused: due slots are skipped, not fired",
      disabledNote: "Disabled",
      invalidFiles: "Calendar files that failed to parse",
      empty: "No events yet",
      emptyHint:
        "Calendar events drive employees' desk sessions to check the board and push tickets on time; use New event, top right, to schedule one for an employee.",
      moreEvents: (n: number): string => `${n} more`,
      /** The month cell's "+N more" is a button: its accessible name, and the day panel it opens. */
      moreEventsExpand: (n: number): string => `${n} more, expand`,
      openDay: "Open the day",
      weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as readonly string[],
      allDay: "All day",
      promptHint:
        "What the employee should sweep at this moment, e.g. check the board, push its tickets, report in a channel",
      monthTitle: (year: number, month: number): string =>
        `${
          [
            "January",
            "February",
            "March",
            "April",
            "May",
            "June",
            "July",
            "August",
            "September",
            "October",
            "November",
            "December",
          ][month - 1] ?? month
        } ${year}`,
      /** How an event recurs, for the legend: the period read as a cadence with the time of day. */
      cadence: {
        once: "One-off",
        minutes: (n: number): string => `Every ${n} min`,
        hours: (n: number): string => `Every ${n} h`,
        daily: (time: string): string => `Daily ${time}`,
        days: (n: number, time: string): string => `Every ${n} days ${time}`,
        weekly: (time: string): string => `Weekly ${time}`,
        weeks: (n: number, time: string): string => `Every ${n} weeks ${time}`,
        invalid: "Invalid period",
      },
      legendEmpty: "No events yet",
      legendFilter: (name: string): string => `Show only ${name}'s events`,
      createAt: (label: string): string => `New event at ${label}`,
      loadFailed: (error: string): string => `Could not load the calendar: ${error}`,
      /** The "×" that puts the empty-calendar note away for good (the same sentence stays in the page's "?"). */
      dismissHint: "Got it",
      /** Under the start time: why two employees should not share one minute. */
      staggerHint:
        "Stagger the rota: give every employee its own minute; desks that fire together compete for the same budget and tickets.",
      /** Heads the advisory lines a calendar write answers with (the lines themselves come from the server, in English). */
      warningsPrefix: "Rota notice",
    },
    tickets: {
      title: "Tickets",
      info: "Five columns are a ticket's life: proposed → in progress → review → done / rejected. Click a card to open its detail in place, and drag it to another column to move it (on a touch screen, press and hold the card first); a blocked ticket stays in its column with a badge. A ticket is the organization's unit of work: use New ticket, top right, to create one and name an owner, and the owner's desk session starts a ticket session for it.",
      columns: {
        proposed: "Proposed",
        in_progress: "In progress",
        review: "Review",
        done: "Done",
        rejected: "Rejected",
      } as Record<string, string>,
      blockedOnly: "Blocked only",
      create: "New ticket",
      createTitle: "New ticket",
      empty: "No tickets yet",
      emptyHint:
        "A ticket is the organization's unit of work: use New ticket, top right, to create one and name an owner, and the owner's desk session starts a ticket session for it.",
      /** The "×" that puts the empty-board note away for good (the same sentence stays in the page's "?"). */
      dismissHint: "Got it",
      columnEmpty: "Empty",
      ticketTitle: "Title",
      goal: "Goal",
      goalHint: "What to achieve, in a paragraph",
      acceptance: "Acceptance criteria",
      acceptanceHint: "What counts as done; checked one by one at review",
      result: "Result",
      owner: "Owner",
      noOwner: "Unassigned",
      ownerSelf: "Yourself",
      ownerSelfHint: "Left empty, the owner is you",
      parent: "Parent ticket",
      noParent: "None",
      notify: "Notify",
      notifyHint:
        "Comma-separated principals, e.g. agent:ceo, user:alice; notified on status changes",
      priority: "Priority",
      due: "Due",
      noDue: "None",
      blocked: "Blocked",
      blockedReason: "Blocked reason",
      blockedBy: "Waiting on",
      blockedTooltip: (reason: string, by: string): string =>
        `Blocked: ${reason} (waiting on ${by})`,
      unblock: "Unblock",
      unblockConfirm: (title: string): string => `Unblock "${title}"?`,
      block: "Mark blocked",
      blockTitle: "Mark blocked",
      blockReasonHint: "One line on what it is stuck on",
      blockByHint: "The ticket or principal it waits on",
      sessions: "Ticket sessions",
      sessionsCount: (n: number): string => `${n} session${n === 1 ? "" : "s"}`,
      openSession: "Open session",
      openTicket: "Open ticket",
      progress: "Progress",
      progressEmpty: "No progress recorded yet",
      addProgress: "Add progress",
      progressPlaceholder: "One line on what moved…",
      children: "Child tickets",
      childrenEmpty: "No child tickets",
      cost: "This ticket's cost",
      rolledUpCost: "Total cost",
      parentLine: (title: string): string => `Parent ticket: ${title}`,
      moveTitle: "Move ticket",
      moveConfirm: (title: string, column: string): string => `Move "${title}" to "${column}"?`,
      rejectReason: "Rejection reason",
      rejectReasonHint: "One line on why, recorded under the ticket's result",
      moved: "Ticket moved",
      invalid:
        "This ticket is invalid: its status disagrees with its column, or its id is duplicated",
      invalidFiles: "Ticket files that failed to parse",
      edit: "Edit fields",
      saveConfirm: (title: string): string =>
        `Save the changes to "${title}"? This rewrites the ticket file.`,
      saved: "Ticket saved",
      created: "Ticket created",
      detail: "Ticket detail",
      back: "Back",
      dragHint: "Drag to another column to move it",
      searchPlaceholder: "Search title or id",
      searchNoMatch: "No matching tickets",
      dropHere: "Drop here",
      overdue: "Overdue",
      summary: "Details",
      history: "History",
      historyEmpty: "No history yet",
      historyActions: {
        created: "created",
        assigned: "assigned to",
        moved: "moved to",
        blocked: "blocked",
        unblocked: "unblocked",
        progress: "noted progress",
        session_started: "started a session",
        session_attached: "attached a session",
        edited: "edited",
      } as Record<string, string>,
      slug: "Id slug",
      slugHint:
        "Lowercase English words joined by hyphens, e.g. marketplace-site; no digits, derived from the title when left empty",
      slugInvalid: "Lowercase English words joined by hyphens only, no digits",
      noGoal: "No goal yet",
      noAcceptance: "No acceptance criteria yet",
      noResult: "No result yet",
      moveTo: "Move to…",
      move: "Move",
      copyId: "Copy ticket id",
      invalidTickets: "Invalid tickets",
      loadFailed: (error: string): string => `Could not load the board: ${error}`,
    },
    finance: {
      title: "Finance",
      info: "Budgets are set per employee and count the employee plus every subordinate; a period is a calendar month in the organization's timezone. Reaching 80% warns, reaching 100% pauses that employee's automatic triggers.",
      period: "Period",
      thisPeriod: "This period",
      prevPeriod: "Previous period",
      total: "Total",
      unpriced: "* Some usage ran on a model without pricing; the cost is a lower bound",
      budget: "Budget",
      editBudget: "Edit budget",
      budgetPlaceholder: "Unbounded",
      clearBudget: "Clear",
      budgetSaved: "Budget updated",
      own: "Own spend",
      cumulative: "Cumulative",
      /** The spend tree reads cumulative against budget in one column; own spend rides in the row tooltip. */
      cumulativeBudget: "Cumulative spend / budget",
      ratio: "Ratio",
      warned: "Warned",
      paused: "Paused",
      spendTree: "Spend tree",
      spendTreeInfo:
        "Expanded along the reporting line: cumulative spend includes every subordinate, and budget and ratio use the same measure.",
      ticketsTable: "Ticket spend",
      ticketsInfo:
        "Each ticket's contributing-session cost; the total cost adds up along parent tickets. A session attached to several tickets is shared between them.",
      ticketsEmpty: "No ticket spend this period",
      rolledUp: "Total cost",
      /** The ledger's fold: child tickets are hidden until the parent's chevron opens them. */
      expandChildren: "Show child tickets",
      collapseChildren: "Hide child tickets",
      childCount: (n: number): string => `${n} child ticket${n === 1 ? "" : "s"}`,
      trend: "Trend",
      alerts: "Alerts and pauses",
      alertsEmpty: "No alerts this period",
      alertWarned: (name: string, at: string): string =>
        `${name} reached 80% of its budget at ${at}`,
      alertPaused: (name: string, at: string): string =>
        `${name} reached its budget at ${at}; automatic triggers paused`,
      alertsHint:
        "To lift a pause, raise the employee's budget or clear it; the next check resumes it automatically.",
      /** The KPI row under the title. */
      kpiTotal: "Total spend",
      orgBudget: "Organization budget (CEO)",
      kpiEmployees: "Employees",
      budgetsSet: (n: number): string => `${n} with a budget`,
      thresholds: "80% warns, 100% pauses",
      kpiAlerts: "Alerts",
      alertsSummary: (warned: number, paused: number): string =>
        `${warned} warned · ${paused} paused`,
      /** Column header explanations, and the tree's root mark. */
      cumulativeInfo:
        "The employee's own spend plus every subordinate's; budget and ratio use this measure.",
      rolledUpInfo: "This ticket plus its children.",
      root: "Root",
      /** The inline budget editor. */
      budgetEmptyHint: "Leave empty for unbounded",
      saveBudget: "Save budget",
      cancelEdit: "Cancel",
      editBudgetOf: (name: string): string => `Edit the budget of ${name}`,
      /** The ticket table's owner column and row action. */
      openTicket: "Open ticket",
      /** The trend section. */
      trendInfo:
        "The daily cost of every session in the organization, by the organization's timezone; only days with spend are drawn.",
      trendEmpty: "No spend recorded this period yet",
      /** The alert list. */
      alertsInfo:
        "Every check compares cumulative spend with the budget: reaching 80% records a warning, reaching 100% pauses the employee's and its subordinates' automatic triggers; lifting the pause resumes them.",
      pausedGroup: "Automatic triggers paused",
      warnedGroup: "Warned",
      warnedAt: (at: string): string => `reached 80% at ${at}`,
      pausedAt: (at: string): string => `reached 100% at ${at}`,
      /** A refetch failed while the last good data is still on screen. */
      refreshFailed: "Refresh failed; showing the last loaded data",
    },
    channels: {
      listTitle: "Channels",
      drawerLabel: "Channel list",
      allHands: "All hands",
      mine: "My channels",
      others: "Other channels",
      archivedGroup: "Archived",
      newChannel: "New channel",
      noChannels: "No channels yet",
      loadFailed: "Could not load the channels",
      join: "Join",
      joining: "Joining…",
      joined: "Joined the channel",
      joinTitle: "Join channel",
      joinConfirm:
        "Once you join, messages in this channel that @ you reach you, and you can post here.",
      mentionChip: "@me",
      badgeUnread: (n: number): string => `${n} unread`,
      badgeMentions: (n: number): string => `${n} mentioning me`,
      streamLabel: (name: string): string => `Messages in ${name}`,
      purpose: "Purpose",
      purposeEmpty: "No purpose written yet",
      memberCount: (n: number): string => `${n} member${n === 1 ? "" : "s"}`,
      memberList: "Channel members",
      invite: "Invite",
      inviteTitle: "Invite to the channel",
      inviteSearch: "Search employees and members",
      inviteEmpty: "Nobody left to invite",
      invited: (name: string): string => `Invited ${name}`,
      leave: "Leave",
      leaveTitle: "Leave the channel",
      leaveConfirm: (name: string): string =>
        `Leave "${name}"? You can still read it, but no @ will reach you and you cannot post until you join again.`,
      left: "Left the channel",
      channelMenu: "Channel actions",
      rename: "Rename",
      renameTitle: "Rename the channel",
      editPurpose: "Edit purpose",
      purposeTitle: "Edit the channel's purpose",
      archive: "Archive",
      unarchive: "Unarchive",
      archiveTitle: "Archive the channel",
      archiveConfirm: (name: string): string =>
        `Archive "${name}"? It becomes read-only and folds away under Archived; you can unarchive it at any time.`,
      archived: "Channel archived",
      unarchived: "Channel unarchived",
      /** An un-archive the server refused, kept under the header (see strings.ts). */
      unarchiveRefused: (reason: string): string =>
        `The channel could not be unarchived: ${reason}`,
      archivedNotice: "This channel is archived and read-only. Unarchive it to post again.",
      notMemberNotice: "You are not in this channel yet. Join it to post.",
      channelLoadFailed: "Could not load the channel",
      allHandsInfo:
        "The all-hands channel is created with the organization: everyone in the organization is here — every employee, every Project member, and you, reading along — nobody can leave it and it cannot be archived. System notices — budget alerts and the like — are posted here.",
      channelInfo:
        "An invitation-only channel: an employee joins only when a member invites it, and an @ delivers within the channel's membership. People may join any channel themselves, and can read every channel.",
      allHandsNoArchive: "The all-hands channel cannot be archived",
      createTitle: "New channel",
      creating: "Creating…",
      created: "Channel created",
      idField: "Channel id",
      idHint: "2–64 characters: a lowercase letter, then lowercase letters, digits or underscores",
      idReserved: "default_channel belongs to the all-hands channel",
      idTaken: "That id is already taken",
      nameField: "Display name",
      nameHint: "Defaults to the id",
      purposeHint: "One line on what this channel is for",
      empty: "No messages yet",
      emptyHint:
        "Only an @ reaches an employee: @employee delivers to its desk session, @all to every member of the channel; a message without one is just a note.",
      placeholder: "Type a message — Enter sends, Shift+Enter breaks the line, @ mentions a member",
      send: "Send",
      /** A message the channel did not take, drawn above the composer (see strings.ts). */
      sendRefused: (reason: string): string => `This message did not go out: ${reason}`,
      /** A day file behind "Earlier days" that did not come back (see strings.ts). */
      earlierRefused: (reason: string): string => `Earlier days could not be loaded: ${reason}`,
      you: "You",
      mentionAll: "Everyone",
      mentionAllDesc: "Every member of the channel",
      employees: "Employees",
      members: "Members",
      earlierDays: "Earlier days",
      ticketRef: (id: string): string => `Ticket ${id}`,
      sessionRef: "View session",
      replyTo: "Reply to",
      /** The ref chips' tooltips: what the chip's own text does not say — where it lands. */
      openTicketRef: "Open the ticket",
      replyToJump: "Jump to the message this replies to",
      hop: (n: number): string => `Relay · hop ${n}`,
      hopInfo:
        "Sent automatically by an employee's work run, N relays down an @-chain: a message from a person or the calendar is hop 0, an employee's reply from the run it triggered is hop 1 (unmarked), the reply of the next employee it @-mentioned is hop 2 … At the organization's chain limit (3 by default) an @ is recorded but triggers nobody, so two employees cannot @ each other all night.",
      hopSummary:
        'A mentioned employee may @ somebody else in its reply, which is an @-chain: from hop 2 a message is marked "Relay · hop N", and at the organization\'s chain limit (3 by default) an @ is recorded but triggers nobody.',
      today: "Today",
      yesterday: "Yesterday",
      noEarlier: "No earlier messages",
      unreadDivider: "Unread",
      newMessages: (n: number): string => `${n} new message${n === 1 ? "" : "s"}`,
      mentionPanel: "Mention",
      mentionsYou: "Mentions you",
      systemMessage: "System message",
      sentAt: (time: string): string => `Sent at ${time}`,
      notices: {
        employee_joined: (agent: string, title: string, manager: string): string =>
          `${agent} joined as ${title}, reporting to ${manager}.`,
        employee_left: (agent: string, manager: string): string =>
          `${agent} left the organization; reports now go to ${manager}.`,
        channel_created: (by: string): string => `${by} created the channel.`,
        channel_archived: (by: string): string => `${by} archived the channel.`,
        channel_unarchived: (by: string): string => `${by} unarchived the channel.`,
        channel_joined: (principal: string): string => `${principal} joined the channel.`,
        channel_invited: (by: string, principal: string): string =>
          `${by} invited ${principal} to the channel.`,
        channel_left: (principal: string): string => `${principal} left the channel.`,
        channel_removed: (by: string, principal: string): string =>
          `${by} removed ${principal} from the channel.`,
        budget_warned: (
          agent: string,
          percent: string,
          period: string,
          cost: string,
          budget: string,
        ): string =>
          `Budget warning: ${agent} has used ${percent}% of its ${period} budget (${cost} / ${budget} USD).`,
        budget_paused: (
          agent: string,
          percent: string,
          period: string,
          cost: string,
          budget: string,
        ): string =>
          `Budget pause: ${agent} reached ${percent}% of its ${period} budget (${cost} / ${budget} USD). Its calendar and its subordinates' are paused until the next month or a raised budget; mentions and direct conversations still work.`,
        ticket_blocked: (ticket: string, title: string): string =>
          `Ticket ${ticket} (${title}) is blocked.`,
        ticket_done: (ticket: string, title: string): string =>
          `Ticket ${ticket} (${title}) is done.`,
        ticket_rejected: (ticket: string, title: string): string =>
          `Ticket ${ticket} (${title}) was rejected.`,
      },
    },
    /** The handbook page: the knowledge base directory, its index and its documents. */
    handbook: {
      info: "The company's knowledge base: the Markdown documents under handbook/. The index (README.md) is the page every trigger makes the employee Agent read first; the other documents are listed from it and read on demand.",
      /** The pinned first row: the index, and why it is pinned. */
      indexLabel: "Index · read first every run",
      documents: "Documents",
      /** The tree's own controls: closing every folder, and what a folder row's count means. */
      collapseAll: "Collapse all",
      documentsInFolder: (n: number): string => `${n} document${n === 1 ? "" : "s"}`,
      noOtherDocuments: "No other documents yet. Create one and list it in the index.",
      emptyDocument: "This document is still empty.",
      newDocument: "New document",
      creating: "Creating…",
      pathField: "Path",
      pathPlaceholder: "decisions/2026-09-02-hire-plan.md",
      pathHint:
        "Relative to handbook/, folders separated by /; each segment starts with a letter or digit and uses only letters, digits, . _ -; .md is added when the extension is left out.",
      pathInvalid:
        "Invalid path: each segment starts with a letter or digit and uses only letters, digits, . _ -, folders separated by /, at most eight levels.",
      pathExists: "That document already exists.",
      documentCreated: "Document created",
      deleteDocument: "Delete document",
      deleteConfirm: (path: string): string =>
        `Delete ${path}? The document is removed from handbook/; the index entry pointing at it is not updated automatically.`,
      documentDeleted: "Document deleted",
      loadFailed: "Could not load the handbook",
      documentLoadFailed: "Could not load the document",
      /** Above the editor after a refused save: the server's reason, and that Save is the retry. */
      saveRefused: (reason: string) => `Could not save: ${reason}`,
      /** The same refusal while the editor holds text the file does not: nothing typed was lost. */
      saveRefusedDraftKept: (reason: string) =>
        `Could not save: ${reason} (what you edited is still in the editor, not in the file)`,
      /** A row's tooltip: when the file was last written, and its size. */
      updatedAt: (time: string, size: string): string => `Updated ${time} · ${size}`,
      /** Beside the editor's buttons: what the text is, and the save shortcut (null while unbound). */
      editorHint: (shortcut: string | null): string =>
        shortcut === null ? "Markdown" : `Markdown · ${shortcut} to save`,
    },
  },
  errors: {
    networkError: "Network error, please check your connection",
    modelCredentialMissing: (modelId: string) =>
      `Model ${modelId} has no API key yet — configure it on the Models page first`,
    noDefaultModel: "This project has no default model yet — add one on the Models page first",
    /**
     * The codes that carry a concrete cause in the server's message the lead cannot state
     * (`session_create_failed` / `session_unrecoverable` / `invalid_fork_position` /
     * `invalid_trace`: which model or Workspace is missing, which record is damaged, why the
     * picked reply is not a fork point, which part of the Trace file is wrong); it rides after
     * the lead as a note, the same split as `machines.bootstrap.detailNote`.
     */
    detailNote: (message: string) => `The server said: ${message}`,
    /** Localized text for the common server error codes (server error messages are English-only); looked up by ApiError.code in apiErrorText, falling back to the raw message for unmapped codes. */
    byCode: {
      invalid_credentials: "Incorrect username or password.",
      too_many_attempts: "Too many failed sign-in attempts. Try again shortly.",
      password_mismatch: "The current password is incorrect.",
      invalid_password: "Password must be at least 8 characters.",
      invalid_user_id:
        "That username is not valid: it must be 2\u201332 characters, start with a lowercase letter, and use only lowercase letters, digits or underscores.",
      admin_required: "Only an admin can perform this operation.",
      // The admin-only routes that do not go through the shared gate use `forbidden` rather than
      // `admin_required`: version rollback (`POST /api/version/history/rollback`) and the `/api/hmr/*`
      // upgrades. Any signed-in user can open the Harness history overlay from the palette and its
      // Roll back button is shown as usual; the refusal travels `refusalText` → `apiErrorText`.
      forbidden: "Only an admin can perform this action.",
      owner_required: "Only the owner of this Project can perform this operation.",
      desktop_single_user: "The desktop app is single-user; user management is unavailable.",
      not_found: "This resource does not exist, or you do not have access.",
      internal: "The server hit an internal error. Please try again shortly.",
      skill_dir_busy:
        "Another program is holding this Skill's directory open (an editor, a virus scan, or a process started in it — the WPS bridge, for one), so it cannot be replaced. Close it and retry.",
      agent_not_found: "This agent no longer exists.",
      unknown_agent: "That agent does not exist in this Project.",
      invalid_agent_id:
        "That agent id is not valid: it must be 2\u201364 characters, start with a lowercase letter, and use only lowercase letters, digits or underscores.",
      agent_exists: "This agent id is already taken.",
      agent_deleting: "This agent is being deleted.",
      cannot_delete_builtin_agent:
        "Built-in agents come with the Project and cannot be deleted from the web.",
      invalid_project_id:
        "That Project id is not valid: it must be 2\u201364 characters, start with a lowercase letter, and use only lowercase letters, digits or underscores (the hyphen is reserved for the user namespace).",
      project_id_prefix_required:
        "A Project id must start with \u201c<username>-\u201d, followed by lowercase letters, digits or underscores (64 characters at most in total).",
      project_exists: "This Project id is already taken.",
      project_not_found: "This Project no longer exists, or you do not have access.",
      modelscope_refresh_failed:
        "ModelScope authorization could not be renewed after repeated attempts. Re-authorize it on the Models page.",
      cannot_delete_default_project:
        "default_project is shared with the CLI and cannot be deleted from the web.",
      cannot_delete_last_project: "This is the last Project and cannot be deleted.",
      user_exists: "This username is already taken.",
      user_not_found: "This user no longer exists.",
      cannot_delete_admin: "The built-in admin cannot be deleted.",
      member_not_found: "This user is not a member of the Project.",
      already_member: "This user is already a member of the Project.",
      already_owner: "This user is already an owner of the Project.",
      memory_import_confirm_required:
        "This import would overwrite or delete memories. Confirm it to continue.",
      schedule_exists: "A scheduled task with this name already exists.",
      schedule_not_found: "This scheduled task no longer exists.",
      // POST /usage/errors/ignores answers 409 when a rule with the same source, code and message
      // fragment already exists; the errors panel's ignore dialog shows it through apiErrorText.
      ignore_rule_exists:
        "This Project already has an identical ignore rule (same source, code and message fragment) — there is nothing to add; it is listed under Ignored.",
      ignore_rule_not_found:
        "This ignore rule no longer exists — it may already have been removed elsewhere.",
      model_not_addable:
        "This group carries its built-in models only; add the model under a custom group.",
      model_not_routable:
        "This model ID cannot be routed by a vendor group's protocol. Vendor groups carry built-in models only — add the model under a custom group and pick or detect its protocol.",
      unknown_skill: "This skill is not in the selected directory.",
      unknown_plugin: "This plugin is not in the plugin library.",
      // POST /api/plugins/:plugin/translate answers 404 when the file is no longer part of the
      // plugin package (the library is re-read from disk on every request); the plugin detail's
      // translation pane shows it through pluginTranslationErrorText → apiErrorText.
      unknown_file:
        "This file is no longer part of the plugin (the plugin may just have been updated) — close the plugin details, open them again and pick the file from the list.",
      goal_plugin_not_installed:
        "Goal mode needs the goal plugin — install it on this agent from the plugin library, and switch its hook package on.",
      // runtime/session-manager.ts startGoal answers 500 when the goal plugin's user_prompt hook gave
      // no round-1 context (the wire sentence only says so in English); goal mode sends from the
      // composer, shown through onSend → sendRefusalLine → apiErrorText.
      goal_start_failed:
        "Goal mode could not start: the goal plugin gave no round-1 content to send to the model. Check that the goal plugin is intact and that its hook package is switched on, then try again.",
      skill_too_large: "This skill directory exceeds the import limits.",
      hook_too_large: "This hook package exceeds the import limits.",
      file_not_found: "This file no longer exists.",
      not_pending: "This steering message already reached the model and can no longer be recalled.",
      follow_up_started: "This follow-up already started and can no longer be recalled.",
      file_too_large: "The file is too large.",
      too_many_files: "Too many files attached to one message.",
      payload_too_large: "The request is too large.",
      image_too_large: "The image is too large to send inline.",
      asr_not_configured:
        "No speech recognition model is configured — set one under Settings › Speech & translation.",
      asr_unreachable:
        "The speech service could not be reached; check the service address and the network.",
      asr_credential_refused:
        "The speech service refused this key: check the API key under Speech recognition on Settings › Speech & translation, then run Test connection.",
      asr_timeout: "The speech service did not answer in time; please try again.",
      asr_empty_audio: "Nothing was recorded; please try again.",
      asr_too_long: "The recording is too long; please say less.",
      asr_bad_audio: "The recording is incomplete; please try again.",
      asr_bad_sample_rate: "The recording's sample rate is not supported.",
      invalid_asr_base_url: "The service address must be a full http(s) URL.",
      invalid_asr_model: "The model id cannot be empty.",
      invalid_asr_api_key: "The API key cannot be empty.",
      invalid_translation_base_url: "The service address must be a full http(s) URL.",
      invalid_translation_model: "The translation model id cannot be empty.",
      invalid_translation_api_key: "The API key cannot be empty.",
      translation_not_configured:
        "No translation model is configured — set an API key under Settings › Speech & translation.",
      translation_unreachable:
        "The translation service could not be reached; check the service address and the network.",
      translation_credential_refused:
        "The translation service refused this key: check the API key under Translation on Settings › Speech & translation, then run Test connection.",
      translation_timeout: "The translation service did not answer in time; please try again.",
      realtime_not_configured:
        "No real-time voice model is configured — set one under Settings › Speech & translation.",
      realtime_unreachable:
        "The speech service could not be reached; check the service address and the network.",
      realtime_credential_refused:
        "The speech service refused this key: check the API key under Real-time voice on Settings › Speech & translation, then run Test connection.",
      realtime_timeout: "The speech service did not answer in time; please try again.",
      invalid_realtime_base_url: "The service address must be a full http(s) URL.",
      invalid_realtime_model: "The realtime model cannot be empty.",
      invalid_realtime_voice: "The voice cannot be empty.",
      invalid_realtime_api_key: "The API key cannot be empty.",
      dir_not_absolute: "The directory must be an absolute path.",
      dir_not_found: "That directory does not exist or is inaccessible.",
      dir_permission_denied: "The server is not allowed to access that directory.",
      dir_name_empty: "Enter a folder name.",
      dir_name_invalid:
        "A folder name cannot be a path, `.` or `..`, nor contain characters the system refuses.",
      dir_exists: "That name is already taken.",
      dir_create_failed: "Could not create that folder.",
      dir_not_empty: "That folder is not empty — only an empty folder can be deleted.",
      dir_root_protected: "The root directory cannot be deleted.",
      dir_project_protected:
        "The Project's own directory, or a directory that contains it, cannot be deleted.",
      dir_delete_failed: "Could not delete that folder.",
      not_a_dir: "That path is not a directory.",
      path_not_found: "That path does not exist.",
      reveal_failed: "Could not open the folder.",
      workspace_missing: "This Session's Workspace no longer exists.",
      workspace_not_found: "That Workspace does not exist, or is not a directory.",
      session_not_found: "This Session no longer exists, or you do not have access.",
      session_deleting: "This Session is being deleted.",
      approval_not_found: "This approval request was already answered, or is no longer valid.",
      process_not_found: "This background process already exited, or was removed.",
      process_running: "This background process is still running — stop it before removing it.",
      terminal_not_found: "This terminal no longer exists, or it has been closed.",
      terminal_limit_reached:
        "You have reached the limit of terminals open at once. Close one and try again.",
      terminal_exited: "This terminal's shell has exited.",
      terminal_spawn_failed:
        "The server could not start a shell. If this keeps happening, check that the server's terminal dependencies (node-pty and its spawn-helper) are intact and executable.",
      cwd_not_absolute: "The working directory must be an absolute path.",
      cwd_not_found: "That working directory does not exist.",
      cwd_not_a_dir: "That path is not a directory.",
      memory_file_not_found: "This memory file no longer exists.",
      memory_scope_not_found: "This memory scope no longer exists.",
      task_in_progress: "This Session already has a task running.",
      compacting: "This Session is compacting its context and is not accepting new input.",
      shutting_down: "The server is shutting down. Please try again shortly.",
      platform_rate_limited:
        "Too many platform authorization requests. Try again when the countdown ends.",
      // The three "cannot compact" reasons each have their own server code, so each keeps its
      // own explanation here — collapsing them into one sentence would tell a user who just
      // compacted that they have never spoken.
      compaction_not_configured: "This agent does not have context compaction configured.",
      same_model: "This conversation is already on that model.",
      model_not_configured: "That model is not in this Project's model configuration.",
      model_unavailable:
        "That model cannot be used yet (it may have no API key) — configure it on the Models page first.",
      nothing_to_compact:
        "There is nothing to compact in the current context yet (no completed conversation turn).",
      already_compacted:
        "The context was just compacted and nothing has been said since — no need to compact again.",
      version_conflict: "The snapshot's version is not newer than the current one.",
      invalid_title: "The title is invalid.",
      invalid_proxy_url:
        "Invalid proxy address — use an http(s):// or socks5:// proxy URL, or host[:port].",
      invalid_attachment_limit:
        "Invalid upload limit — use a whole number of MB inside the allowed range, with the total no lower than the per-file limit.",
      trace_not_found: "This Trace file no longer exists.",
      trace_session_exists:
        "This agent already has a Session with that id; a duplicate Trace cannot be imported.",
      feishu_secret_required: "App Secret is required.",
      feishu_not_bound: "This Session has no Feishu binding yet.",
      feishu_no_chat: "No Feishu message received yet — message the bot once in Feishu first.",
      feishu_send_failed: "Sending the Feishu message failed.",
      telegram_token_required: "Bot Token is required.",
      telegram_token_invalid: "The Bot Token is malformed: it looks like <digits>:<secret>.",
      telegram_not_bound: "This Session has no Telegram binding yet.",
      telegram_no_chat:
        "No Telegram message received yet — message the bot once in Telegram first.",
      telegram_send_failed: "Sending the Telegram message failed.",
      // The QQ / WeChat / email channels answer the same codes (`registerChannelRoutes` mints
      // `<channel>_not_bound` / `_no_chat` / `_send_failed` for every channel, and
      // `http/routes/messaging.ts` adds the credential and scan codes); the dictionary had words
      // only for Feishu and Telegram. Each refusal goes through `refusalText` / `apiErrorText`.
      qq_not_bound: "This Session has no QQ binding yet.",
      qq_no_chat: "No QQ message received yet — message the bot once in QQ first.",
      qq_send_failed: "Sending the QQ message failed.",
      qq_secret_required: "The QQ bot's App Secret is required.",
      qq_scan_failed:
        "This scan did not complete: the QQ platform did not answer or gave an unusable answer — start a new scan in a moment.",
      qq_scan_task_unknown: "That QQ scan is no longer in progress: start a new one.",
      wechat_not_bound: "This Session has no WeChat binding yet.",
      wechat_no_chat: "No WeChat message received yet — message the bot once in WeChat first.",
      wechat_send_failed: "Sending the WeChat message failed.",
      wechat_token_required: "WeChat is not bound yet: bind it by scanning a QR code first.",
      wechat_scan_failed:
        "This scan did not complete: the WeChat platform did not answer or gave an unusable answer — start a new scan in a moment.",
      wechat_scan_task_unknown: "That WeChat scan is no longer in progress: start a new one.",
      email_not_bound: "This Session has no email binding yet.",
      email_no_chat:
        "This conversation has no recipient mailbox yet: save the mailbox, authorization code and recipient first.",
      email_send_failed: "Sending the email failed.",
      email_auth_code_required: "An email authorization code is required.",
      another_channel_enabled:
        "Another channel's connection is enabled on this conversation: disable it first.",
      // Deliberately names nothing about the other conversation: it may live in a Project
      // this user cannot see, and the remedy does not depend on knowing which one it is.
      account_enabled_elsewhere:
        "This bot's connection is enabled on another conversation: turn it off there first.",
      messaging_disable_before_clear:
        "Disable this channel's connection before clearing its credential.",
      messaging_disable_before_scan:
        "Disable this channel's connection before rebinding it by scan.",
      company_mode_off: "Company mode is turned off on this server.",
      org_not_found: "This organization no longer exists.",
      org_exists: "That organization id is already taken.",
      org_invalid:
        "This organization's configuration needs repair; it accepts no changes until then.",
      invalid_org_id:
        "Invalid organization id: 2–64 characters, a lowercase letter first, then lowercase letters, digits or underscores.",
      employee_not_found: "That Agent is not an employee of this organization.",
      employee_exists: "That Agent is already an employee of this organization.",
      calendar_event_exists: "A calendar event with that name already exists.",
      calendar_event_not_found: "That calendar event no longer exists.",
      desk_unavailable: "The desk session could not be opened.",
      agent_folder_busy:
        "Another program has a file in this agent's folder open, so the folder could not be moved and nothing was deleted. Close that program and try again.",
      ticket_not_found: "That ticket no longer exists.",
      ticket_invalid: "This ticket file needs repair; it accepts no changes until then.",
      ticket_session_failed: "The ticket session could not be started.",
      handbook_file_not_found: "That document no longer exists.",
      handbook_index_required: "The handbook index (README.md) cannot be deleted.",
      browser_unavailable:
        "The built-in browser is unavailable: it needs the Adelie desktop app to be open.",
      source_not_found: "That browser profile was not found.",
      shell_unreachable: "The desktop app could not be reached.",
      timeout: "That took too long. Try again.",
      // The device subsystem's own codes (DeviceErrorCode in packages/device/src/protocol.ts, plus
      // the two the bridge hub mints). Server sentences are English-only; the device page shows a
      // failed command or pairing through apiErrorText, so each code needs its own sentence.
      // bad_request / not_found stay out on purpose: the former carries the server's own account of
      // the bad argument, the latter already has a generic sentence.
      capability_denied:
        "This phone has not been granted that capability. Turn it on under Permissions… on the device card, then retry.",
      approval_required: "This action changes the phone and needs its own approval.",
      device_offline:
        "The phone is offline right now. Plug it in or allow debugging on the phone, and retry once it is online.",
      device_unauthorized:
        "The phone has not authorized this computer yet. Tap Allow USB debugging on the phone.",
      bridge_offline:
        "No device bridge is connected. The desktop app must be open; when the server runs elsewhere, run penguin device-bridge on the machine the phone is plugged into.",
      bridge_mismatch:
        "The pairing the bridge reports does not match this server's record. Pair the phone again.",
      bridge_replaced:
        "A newer connection with the same bridge id took over. Retry; if it keeps happening, restart the device bridge.",
      bridge_gone: "The server restarted and closed this connection. Try again shortly.",
      command_failed: "The phone failed to run this action.",
      command_timeout: "The phone did not answer in time. Try again.",
      bad_frame:
        "The device bridge sent data this server version cannot read. Update the bridge to a matching version and reconnect.",
      adb_missing:
        "The machine running the device bridge has no adb. Install the Android platform tools.",
      adapter_missing:
        "This device needs a third-party adapter that this server does not have installed.",
      unsupported: "This device or its bridge does not support that action.",
      // The machine family (packages/server/src/http/routes/machines.ts and machines/proxy.ts):
      // the Machines page's use / connect / restart controls and the ssh host form all show these
      // through apiErrorText, so each code needs a sentence. ssh_host_invalid stays out on purpose:
      // it names the offending field and why ("alias: required"), and a summary would throw that away
      // — the ssh host dialog splits it into field and rule itself (`features/machines/ssh-host-refusal.ts`)
      // and puts the sentence under that field; anywhere else that hands it to apiErrorText still
      // keeps the server's own words.
      ssh_host_exists:
        "That alias is already in the ssh config — pick another name, or configure the block that exists.",
      ssh_host_not_found:
        "No Host block for that alias in the ssh config — it may live in an included file, or have been deleted; edit that one.",
      ssh_host_foreign:
        "That block was not written by Adelie and may carry options this form does not know; edit ~/.ssh/config itself.",
      // The password bootstrap (POST /ssh-hosts/password/probe and /password, see
      // password-bootstrap-dialog.tsx / password-bootstrap-refusal.ts) answers these five codes.
      // Their server sentences carry ssh's stderr, the known_hosts reason or the filesystem's
      // words, so these leads say the situation and the next step while the dialog keeps the
      // concrete line as a note (`bootstrap.detailNote`); ssh_target_invalid's parentheses hold
      // an internal token (shape / port and the like), so it gets no note.
      ssh_target_invalid:
        "That is not an ssh command this page can use: write it as ssh user@host -p port (user@host is enough), with a port from 1 to 65535.",
      ssh_login_failed:
        "Could not sign in to that machine with this password: check the user, host and port in the ssh command, and the password itself, then try again.",
      ssh_host_key_changed:
        "The machine's host key differs from the one checked a moment ago (or known_hosts already holds a different key for this host): confirm the fingerprint on the server and whether it had its keys replaced, then start again from the first step.",
      ssh_key_install_failed:
        "Adelie's key could not be installed on that machine: check that this account can sign in with the password and that its home directory is writable, then try again.",
      ssh_host_write_failed:
        "The host block could not be written to this server's ~/.ssh/config: check that file's permissions and free disk space, then try again.",
      install_running:
        "An install is already running on that machine — wait for it to finish, or watch its progress on the page.",
      self_install:
        "That is the machine this server runs on — install onto another machine; this one does not need to push to itself.",
      no_install_image:
        "This server has no install image to push: a packaged or tarball install carries one, a source checkout gets one from its first hot push.",
      connect_running: "A connect is already running on that machine — wait for it to finish.",
      self_connect:
        "That is the machine this server runs on — it is already in use here, nothing to connect.",
      not_installed: "Nothing is installed on that machine yet — install it first, then connect.",
      connect_unsupported:
        "That is a Windows machine: its sshd hands commands to cmd.exe and there is no shell to hold a session on, so connecting is not supported yet.",
      connect_refused:
        "The connection to that machine did not go through — open the card's details to see which step failed, then retry.",
      job_running: "A job is already running on that machine — wait for it to finish, then retry.",
      self_restart:
        "That is the machine this server runs on — restart the server here through its own service manager (systemd and the like).",
      unknown_machine:
        "That machine is no longer in this server's ssh config (deleted or renamed) — refresh the list, or add it again.",
      // Requests forwarded to a machine: shown wherever the request was made from (the Workspace
      // picker, the built-in browser, …), not just on the Machines page.
      machine_not_answering:
        "That machine did not answer in time — it may be stuck or unreachable; try again shortly, or refresh its state on the Machines page.",
      server_unreachable:
        "The server on that machine could not be reached: the connection dropped mid-way — check that it is running and the network is up.",
      not_connected:
        "That machine is not connected (or the connection has dropped) — connect it on the Machines page first.",
      // The Models page's three authorization chains (Penguin Go, ModelScope, and the PKCE one)
      // all show their failures through apiErrorText, so each code needs a sentence. They are
      // not the same thing — unreachable, refused, unreadable answer, already used — and each
      // says what to do next rather than collapsing into one "authorization failed".
      platform_unreachable:
        "Penguin Go could not be reached: this server's network cannot get through (a proxy may be needed). Authorize again once it can.",
      platform_start_failed:
        "Penguin Go did not hand back a usable authorization — it refused, or answered in a form this server cannot read. Retry shortly; if it keeps happening, the platform side is at fault.",
      platform_sync_failed:
        "Penguin Go refused the model sync (or answered in a form this server cannot read). The saved model table is untouched; retry shortly.",
      platform_reauthorization_required:
        "The Penguin Go authorization is no longer valid. Authorize it again on the Models page.",
      platform_auth_not_retryable:
        "This authorization's result can no longer be written. Authorize again.",
      platform_auth_flow_used:
        "This authorization is already being written or has completed; it cannot be cancelled.",
      platform_auth_flow_not_found:
        "This authorization has expired or does not exist. Authorize again.",
      modelscope_unreachable:
        "The ModelScope authorization bridge could not be reached: this server's network cannot get through (a proxy may be needed). Authorize again once it can.",
      modelscope_rate_limited:
        "The ModelScope authorization bridge is receiving too many authorization requests. Wait a moment and authorize again.",
      modelscope_start_failed:
        "The ModelScope authorization bridge did not hand back a usable authorization — it refused, or answered in a form this server cannot read. Retry shortly; if it keeps happening, the bridge side is at fault.",
      modelscope_auth_not_retryable:
        "This ModelScope authorization's key can no longer be written. Authorize again.",
      modelscope_auth_flow_used:
        "This ModelScope authorization is already being written or has completed; it cannot be cancelled.",
      modelscope_auth_flow_not_found:
        "This ModelScope authorization has expired or does not exist. Authorize again.",
      model_oauth_flow_not_found: "This authorization has expired or does not exist. Start again.",
      model_oauth_flow_used: "This authorization's code has already been used. Start again.",
      // The Storage page (features/settings/storage-section.tsx) shows the refusals from
      // cleanup mode, scan, apply, pin and trash through refusalText / apiErrorText; server
      // sentences are English-only. Each says the situation and the next step, and
      // `path_not_allowed` also arrives as a failed entry's `reason`.
      storage_mode_off:
        "Cleanup mode is off: turn it on under Settings → Storage; scanning, pinning, moving and purging only happen while it is on.",
      storage_busy: "Another storage operation is running — wait for it to finish, then retry.",
      plan_not_found: "That plan is gone (cleaned up or removed) — scan again for a new bill.",
      plan_used:
        "This plan has already been applied; a plan is valid for one run — scan again for a new bill.",
      plan_expired:
        "This plan is more than 24 hours old — scan again so the bill describes the disk as it is now.",
      plan_stale:
        "The bill and the disk no longer match (files changed, went away, or the fingerprint differs) — scan again before reviewing.",
      nothing_selected: "Nothing is selected yet — tick at least one entry to move.",
      trash_not_found: "That trash entry is no longer there — refresh the list.",
      trash_unavailable:
        "A new trash entry could not be created inside the data root — check disk space and directory permissions, then retry.",
      invalid_trash_id: "That is not a valid trash entry id.",
      invalid_trash_ttl: "Trash retention must be a whole number of days within the allowed range.",
      unknown_path:
        "The chosen entry is not on this bill — read the bill again and pick from the rows it lists.",
      class_not_executable:
        "This version does not clean entries of that class; it only reports them — untick it.",
      path_not_allowed:
        "That path is no longer something this class may touch (outside the data root, or gone) — scan again and review.",
      pinned_path: "That path is pinned and will never be cleaned — unpin it first.",
      entry_still_live:
        "A Session started using these entries after the scan, so they are no longer candidates — untick them or scan again.",
      invalid_pin:
        'A pin must be a path relative to the data root, with no empty or ".." segments, and inside the data root.',
      // The organization service and its channel / ticket / handbook routes
      // (runtime/organization/service.ts, http/routes/organizations.ts) answer with these codes,
      // and the channel dialogs, composer and employee / ticket / handbook pages show them
      // through refusalText / apiErrorText; without a sentence a Chinese page prints the
      // server's English sentence. The generic org/employee/ticket/calendar codes above already
      // have sentences.
      channel_not_found:
        "That channel no longer exists (removed, or not in this organization) — refresh the list and look again.",
      channel_exists: "That channel id is already taken — pick another id and create it again.",
      channel_archived:
        "This channel is archived — unarchive it first, then send or change things in it.",
      not_a_member:
        "You are not a member of this channel — join it first, or ask someone in the channel to invite you.",
      mention_not_member:
        "The message @-mentions someone who is not in this channel yet — invite them first, or mention only members.",
      invalid_principal:
        "That is not a valid principal — it must be an employee of this organization (agent:<id>) or a member of this Project (user:<id>).",
      not_employee_session:
        "That Session belongs to an Agent that is not an employee of this organization, so it cannot be attached to the ticket.",
      not_ticket_owner:
        "Only the ticket's owner can start its sessions — assign the ticket to the right employee first.",
      all_hands_immutable:
        "The all-hands channel already holds everyone — it cannot be archived, invited to, or left.",
      slug_required: "Give the ticket a slug (lowercase English words joined by hyphens).",
      invalid_workspace:
        "The workspace must be an existing directory inside the shared workspace — pick one there.",
      invalid_path:
        "That is not a valid handbook path — plain path segments only, no hidden files and no .. traversal.",
      // The remaining Files panel and attachment upload codes (dirs.ts, workspace-files-service.ts,
      // upload-staging.ts, multipart-uploads.ts, sessions.ts): their refusals are shown through
      // apiErrorText, whose fallback is the server's English line. The three preview codes
      // (doc_legacy / preview_unavailable / docx_unreadable) already have the panel's own copy.
      dir_read_failed: "The filesystem returned an error — try again later.",
      cross_device:
        "The folder and its destination are on different filesystems, so nothing was moved — copy it there, then remove the original.",
      too_many_uploads:
        "Too many attachments are waiting to be sent — send or remove some first, then add more.",
      upload_missing:
        "That attachment is no longer on the server (it expired or was removed) — attach it again.",
      too_many_images: "Too many images in one message — remove a few before sending.",
      upload_not_found: "That upload no longer exists or has expired — attach the file again.",
      upload_incomplete:
        "The upload is missing some chunks and did not finish — send the file again.",
      video_too_large:
        "The inline video is too large for a message — shrink it or use a video link instead.",
      // The remaining three refusals in the plugin settings card, proxy reachability block and
      // subagent panel (admin-plugin-config.ts, admin-settings.ts, sessions.ts): all shown
      // through `refusalText`. `plugin_config_invalid` is deliberately left out — the save dialog
      // reads the field name out of the server's message and a dictionary line would hide it.
      plugin_config_unknown:
        "That plugin settings group or action no longer exists (the plugin may have been removed or upgraded) — refresh and try again.",
      probe_target_not_found:
        "There is no such reachability target (it may no longer be on the list) — refresh and test again.",
      subagent_busy:
        "This subagent is busy and cannot take a message right now — wait for its turn to finish, then send again.",
      // The Session's follow-up queue is full (runtime/session-manager.ts exports
      // FOLLOW_UP_QUEUE_LIMIT). Both the composer and the subagent panel show it through
      // sendRefusalLine → apiErrorText; without this line a Chinese screen prints the server's
      // English sentence with the Session id and count in it.
      queue_full:
        "This Session's follow-up queue is full — wait for the current run to finish and the queue to drain, or recall a queued message.",
      // Saving the command policy (PUT in `http/routes/command-policy.ts`): the security-policy
      // page PUTs the whole `[command_policy]` block at once, and a refusal goes through
      // `commandPolicySaveRefused` → `refusalText`. The rule editor already validates the regex
      // locally and mirrors the route's count and length ceilings (`command-policy-rule-limit.ts`),
      // so these three server lines are a backstop and carry no detail the page does not show.
      invalid_rules:
        "The command policy's rule list is not valid: each rule needs a non-empty name and a compilable regular expression, within the length limits, and the list has a maximum size.",
      invalid_rule_pattern:
        "One rule's regular expression cannot be compiled — check each rule's pattern and save again.",
      invalid_enabled:
        "The command-blocking switch's value is not valid (it must be on or off) — refresh and try again.",
      // Saving the account's keyboard shortcuts or the draft screen's shortcuts (PUT /api/me/prefs
      // validates through services/keybindings.ts and services/draft-shortcuts.ts): the shortcuts
      // page shows the refusal through refusalText, the shortcut editor through apiErrorText. Both
      // editors already check the same rules locally and mirror the count and length ceilings, so
      // these two lines are a backstop; the server's own sentences name internal fields
      // (`keybindings.linux.…` and the like) rather than labels on the page.
      invalid_keybindings:
        "The keyboard shortcut settings are not valid: each binding must be a valid chord (or unset), command ids must be dotted lower-case segments, and the number of entries is capped — reload and try again; if it keeps happening, use Reset all.",
      invalid_draft_shortcuts:
        "The saved shortcuts are not valid: at most 3 are kept, each needs a non-empty title and prompt within the length limits, and ids must be unique — reload and try again.",
      // A Session's sandbox permission (validated by services/session-service.ts when a Session
      // is created and when PATCH /api/sessions/:id writes the permission pick): a non-admin
      // loosening filesystem or network access past the server's sandbox settings answers 403
      // `sandbox_forbidden`, and a server with no backend that can limit the network to
      // localhost answers 400 `sandbox_unsupported`. The permission menu and the draft's first
      // send show them through `refusalText` / `apiErrorText`, so a missing line prints the
      // server's English sentence (with values like `danger-full-access`) in a Chinese UI.
      sandbox_forbidden:
        "Only an administrator can give a Session more filesystem or network access than this server's sandbox settings — pick a stricter permission and try again.",
      sandbox_unsupported:
        "No sandbox backend on this server can limit the network to localhost — pick another network option and try again.",
      // Deleting an Agent API key (`DELETE …/api/keys/:keyId` in `http/routes/agent-api.ts`):
      // when this Agent has no key with that id the route answers 404 `key_not_found`. The API
      // tab's delete confirmation shows it through `apiErrorText`; without a line a Chinese UI
      // prints the server's English sentence.
      key_not_found:
        "This Agent no longer has that key (it may have been deleted elsewhere) — close this dialog and reload the page to see the current keys.",
      // A Project's plugin deployment and install state (`http/routes/plugins-installed.ts`):
      // asking for a plugin that does not ship with this build answers 400 `plugin_not_shipped`,
      // and a Project config whose plugin table cannot be read answers 400
      // `invalid_plugins_file`. The Plugins page's install confirmation and the sandbox card's
      // install prompt show both through `apiErrorText` / `refusalText`; the server's sentences
      // carry the package name or the parse error, so these lines state the situation and step.
      plugin_not_shipped:
        "That plugin does not ship with this build — only built-in plugins can be installed; reload the page to see the current ones.",
      invalid_plugins_file:
        "This Project's plugin list could not be read (its `.project_config.toml` may be damaged) — check the plugin table in the Project config and try again.",
      // Notices (`http/routes/notifications.ts`): marking one read or an admin withdrawing one
      // answers 404 `notification_not_found` when that notice is already gone (handled in another
      // window, or just withdrawn). The inbox's failed mark (`state/notifications.tsx`) and the
      // admin delete confirmation (`admin-notifications-section.tsx`) show it through
      // `apiErrorText`; without a line a Chinese UI prints the server's English sentence.
      notification_not_found:
        "This notice is no longer there (an admin may have withdrawn it, or it was already handled elsewhere) — close this dialog and reload the page to see the current notices.",
      // Creating and recovering a Session (`createSession` in services/session-service.ts and
      // `toUnrecoverableError` in runtime/session-manager.ts): core's errors (a Model missing
      // from the Project config, a Workspace that is gone or not a directory, a Trace without
      // session_meta, a damaged history) are collapsed into these two codes, and the concrete
      // cause lives only in the server's message. The draft's first send, `/model` switches,
      // `/agent` handoffs and Session recovery all show it through `apiErrorText` — the lead
      // says the situation and next step, and `apiErrorText` appends the cause with
      // `errors.detailNote` (`DETAIL_CODES` in api-error.ts).
      session_create_failed:
        "Could not create this Session — check that the picked model is still in the Project config and that the Workspace exists and is a directory, fix what the server's note names, then try again.",
      session_unrecoverable:
        "This Session cannot be recovered — its Trace or the configuration it refers to is no longer usable; fix what the server's note names and open it again, or start a new chat.",
      // Forking from one reply (`forkSessionTrace` in services/trace-service.ts): when the picked
      // position is no longer a completed Task boundary it answers 400 `invalid_fork_position`;
      // nine concrete causes (the reply is gone, is not the final assistant reply, sits in a
      // compaction summary, has not finished, the Trace has no metadata) share this one code and
      // live in the server's message. The reply footer's fork dialog shows it through
      // `refusalText` — the lead says the situation and next step, and `apiErrorText` appends the
      // cause with `errors.detailNote` (`DETAIL_CODES` in api-error.ts).
      invalid_fork_position:
        "Could not fork the chat from this reply — it is no longer a usable fork point (it may have changed, may still be generating, or is not the final reply of its Task); check what the server's note says, or pick a completed reply and try again.",
      // Importing a Trace (`parseTraceShard` / `parseTraceBundle` / `importTraceBundle` in
      // services/trace-service.ts): the file is not valid JSONL, has no records, does not open
      // with `session_meta`, carries an invalid session id, names a bad shard version / count /
      // order, has a shard from another Session, and so on — a dozen concrete causes share 400
      // `invalid_trace` and live in the server's message (naming "Shard 3 of 7" or the expected
      // and actual shard numbers). The settings row shows it through `refusalText` — the lead
      // says the situation and next step, and `apiErrorText` appends the cause with
      // `errors.detailNote` (`DETAIL_CODES` in api-error.ts).
      invalid_trace:
        "Could not import this Trace file — its content is incomplete or malformed, or its session id / shards do not match; fix what the server's note names and import it again.",
    },
  },
  devices: {
    title: "Devices",
    description:
      "Phones on USB or Wi-Fi. Reading is on by default; every write is off until granted and approved each time.",
    info: "A device is an instance-level peripheral, not a Project's. An admin can grant one to a Project. Writes (install, input, shell, file write) need a fresh approval each time and every action is audited.",
    add: "Add a device",
    refreshList: "Refresh",
    empty: "No phone is connected yet",
    emptyHint:
      "USB: enable developer options → USB debugging, plug in, tap Allow on the phone. Wireless: QR pairing from Android 11 up.",
    // The bridge's own sentence is English and may name the path it tried — it rides as a
    // separate note (`adbMissingDetail`), so the lead says what to do on its own.
    adbMissing:
      "The machine running the device bridge has no adb: install Android platform-tools (or Android Studio), put adb on PATH, or point ADELIE_ADB_PATH at it, then restart the bridge.",
    adbMissingDetail: (message: string) => `The bridge said: ${message}`,
    /** A toast raised wherever the reader is when a phone (re)connects. */
    onlineNotice: (name: string) => `${name} is online`,
    bridgeOffline:
      "No device bridge is connected. The desktop app must be open; when the server runs elsewhere, run penguin device-bridge on the machine the phone is plugged into.",
    noSnapshot: "No readings yet; the bridge samples within 15 seconds of connecting.",
    state: {
      online: "online",
      offline: "offline",
      unauthorized: "unauthorized",
      pairing: "pairing",
      connecting: "connecting",
    },
    transport: { usb: "USB", wifi: "Wi-Fi", companion: "Companion", browser: "Browser" },
    sections: {
      overview: "Overview",
      power: "Power",
      storage: "Storage",
      memory: "Memory",
      screen: "Screen",
      network: "Network",
      apps: "Apps",
      permissions: "Permissions",
      audit: "Audit",
    },
    fields: {
      serial: "Serial",
      platform: "System",
      model: "Model",
      build: "Build",
      firstSeen: "First seen",
      lastSeen: "Last seen",
      foreground: "Foreground",
      level: "Level",
      charging: "Charging",
      temperature: "Temperature",
      health: "Health",
      total: "Total",
      used: "Used",
      available: "Available",
      resolution: "Resolution",
      density: "Density",
      refresh: "Refresh",
      orientation: "Orientation",
      locked: "Locked",
      brightness: "Brightness",
      ssid: "Wi-Fi",
      signal: "Signal",
      ip: "IP",
      projects: "Projects",
    },
    capabilities: {
      "info:read": "Read basic info",
      "apps:read": "List apps",
      "apps:write": "Install and uninstall apps",
      "files:read": "Read files",
      "files:write": "Write files",
      "screen:view": "Screenshots",
      "input:control": "Tap, swipe and type",
      "shell:exec": "Run shell commands",
      "notifications:read": "Read notification titles",
      "clipboard:read": "Read the clipboard",
      "clipboard:write": "Write the clipboard",
    },
    buttons: {
      screenshot: "Screenshot",
      sampling: "Sampling…",
      sample: "Sample now",
      notifications: "Notifications",
      permissions: "Permissions…",
      forget: "Forget device",
    },
    screenshot: {
      title: "Screenshot",
      loading: "Taking a screenshot…",
      failed: "Screenshot failed: ",
      download: "Download PNG",
    },
    notifications: {
      title: "Notifications",
      empty: "No readable notifications (restricted since Android 12).",
    },
    permissions: {
      title: "What this phone allows",
      hint: "Reading identity and apps is on by default; each write still needs an approval every time.",
      failed: "Changing the permission failed: ",
    },
    pair: {
      title: "Add a phone over Wi-Fi",
      intro:
        "The phone needs Android 11+: Developer options → Wireless debugging → Pair device with QR code.",
      waiting: "Waiting for the phone to scan…",
      failed: "Could not create the pairing QR: ",
      code: (code: string) => `Pairing code ${code}`,
      expires: (at: string) => `valid until ${at}`,
      bridge: "Which bridge starts it",
      done: "Once paired, the phone appears in this list by itself.",
    },
    confirmForget: (name: string) => `Forget ${name}? The record goes; the audit trail stays.`,
    /**
     * In the forget confirmation when the DELETE was refused: the phone is still listed and the
     * card's own button is the retry (see devices/forget-refusal.ts).
     */
    forgetRefused: (reason: string) =>
      `Could not forget this device — it is still listed: ${reason}`,
    loadFailed: "Reading devices failed: ",
    /** The folded card's badge for a phone whose bridge is not connected. */
    bridgeBadge: "Bridge offline",
    audit: {
      title: "Recent actions",
      empty: "No actions recorded yet.",
      /** The writer's identifiers, named; see features/devices/audit-label.ts for the fallback. */
      actions: {
        paired: "Reported",
        grant: "Permission granted",
        revoke: "Permission revoked",
        grant_project: "Granted to a Project",
        revoke_project: "Ungranted from a Project",
        forget: "Forgotten",
        pair: "Pairing started",
        screenshot: "Took a screenshot",
        ls: "Listed files",
        pull: "Downloaded a file",
        push: "Wrote a file",
        apps: "Listed apps",
        install: "Installed an app",
        uninstall: "Uninstalled an app",
        shell: "Ran a shell command",
        input: "Tapped or typed",
        notify: "Read notifications",
        refresh: "Refreshed readings",
        bridge_lost: "Bridge disconnected",
      },
      denied: (label: string) => `${label} (denied)`,
      needsApproval: (label: string) => `${label} (awaiting approval)`,
      bySystem: "system",
    },
    noDevicesForMember:
      "No phone is granted to this Project yet; an admin grants one on the Devices page.",
  },
};
