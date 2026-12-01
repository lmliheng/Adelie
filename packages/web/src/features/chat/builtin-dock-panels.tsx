/**
 * The built-in dock panels as registry definitions: the conversation's views (subagents,
 * Files, Memory, Trace, Network, messaging, schedules) and the built-in browser. A definition
 * names its panel once — the label and glyph every surface that lists panels reads — and
 * carries the tab's body. The conversation's bodies read the chat page's state through
 * useChatDock (the page provides it around both docks); the browser needs none of it.
 *
 * Importing the module registers the eight — chat-page.tsx does, so they are in the registry
 * before any dock renders.
 */
import { EmptyState, ICONS } from "@adelie/ui";
import { S } from "../../lib/strings";
import { NAV_ICONS } from "../../lib/nav-icons";
import { dockPanelDefinition, panelLabel, registerDockPanel } from "../dock/panel-registry";
import type { DockPanelBodyProps, DockPanelDefinition, PanelId } from "../dock/panel-registry";
import { useDockPanel } from "../dock/panel-context";
import { isBrowserOffered, subscribeBrowser } from "../builtin-browser/browser-store";
import { BuiltinBrowserPanel } from "../builtin-browser/browser-panel";
import { TracePanel } from "../traces/trace-panel";
import { NetworkPanel } from "../network/network-panel";
import { ScanLoginPanel } from "../browser-scan/scan-login-panel";
import { MessagingPanel } from "../messaging/messaging-panel";
import { SchedulePanel } from "../schedules/schedule-panel";
import { approvalModeChoices } from "./approval-mode";
import { useChatDock } from "./chat-dock-context";
import { ChatMemoryView } from "./memory-view";
import { SubagentsView } from "./subagents-view";
import { WorkspaceBrowser } from "./workspace-browser";

/**
 * What a conversation's tab shows on the draft page, before the first send creates the
 * Session it would show.
 */
function draftPlaceholder(id: PanelId) {
  return (
    <EmptyState
      title={panelLabel(id)}
      // The schedules tab says what the first message unlocks; the other tabs share one line.
      description={id === "schedules" ? S.schedule.panelDraftEmpty : S.dock.draftEmpty}
    />
  );
}

// The conversation's bodies. Keyed by Session where the view starts over per conversation
// (agents / memory / trace / messaging / schedules); the Workspace browser instead re-binds
// through its props — its own handled-once request guard is what the conversation-switch e2e
// covers.

function AgentsPanelBody() {
  const {
    selected,
    panelModel,
    stream,
    ctx,
    subagentFocus,
    subagentTaskScope,
    models,
    onChangePermission,
    modeSaving,
    parentThinkingLevel,
  } = useChatDock();
  if (!selected) return draftPlaceholder("agents");
  return (
    <SubagentsView
      key={selected.sessionId}
      session={selected}
      // The merged view (backfilled windows included): a chip on an older turn keeps
      // its historical graph and child conversation reachable after pagination.
      model={panelModel}
      version={stream.version}
      taskRunning={stream.taskState !== "idle"}
      ctx={ctx}
      focusRequest={subagentFocus}
      taskScope={subagentTaskScope}
      subagents={stream.subagents}
      models={models?.models ?? []}
      approvalMode={selected.approvalMode}
      approvalModes={approvalModeChoices(selected.client, selected.approvalMode)}
      onChangePermission={onChangePermission}
      modeSaving={modeSaving}
      parentThinkingLevel={parentThinkingLevel}
    />
  );
}

function WorkspacePanelBody({ active }: DockPanelBodyProps) {
  const {
    selected,
    draft,
    draftWorkspace,
    projectId,
    fileOpenRequest,
    settledTurnSignal,
    addComposerReference,
  } = useChatDock();
  // The surface this body is drawn on, which is what the panel keeps its place against: a layout
  // move lands the same tab on another one, and only then does the place come back (see
  // workspace-view-memory.ts — a Session switch comes back to the same surface and starts over).
  const { position, merged } = useDockPanel();
  const surface = merged ? "merged" : position;
  // The draft's Files panel browses the folder picked in the composer, addressed by the
  // directory itself; a temporary Workspace has none yet.
  if (!selected && draft && projectId) {
    return draftWorkspace !== null ? (
      <WorkspaceBrowser
        scope={{
          kind: "workspace",
          projectId,
          workspace: draftWorkspace.path,
          machineId: draftWorkspace.machineId,
        }}
        surface={surface}
        active={active}
        onAddReference={addComposerReference}
      />
    ) : (
      <EmptyState title={panelLabel("workspace")} description={S.files.draftTemporary} />
    );
  }
  if (!selected) return draftPlaceholder("workspace");
  return (
    <WorkspaceBrowser
      scope={{ kind: "session", sessionId: selected.sessionId }}
      surface={surface}
      openRequest={fileOpenRequest}
      active={active}
      reloadSignal={settledTurnSignal}
      onAddReference={addComposerReference}
    />
  );
}

function MemoryPanelBody({ active }: DockPanelBodyProps) {
  const { selected, sessionMemoryChanges, memoryListing, memoryRequest, openMemorySettings } =
    useChatDock();
  // The surface this body is drawn on — a layout move changes it and only then does the panel's own
  // place come back (memory-place.ts; a Session switch comes back to the same surface).
  const { position, merged } = useDockPanel();
  const surface = merged ? "merged" : position;
  if (!selected) return draftPlaceholder("memory");
  return (
    <ChatMemoryView
      key={selected.sessionId}
      session={selected}
      changes={sessionMemoryChanges}
      scopes={memoryListing.scopes}
      listingError={memoryListing.error}
      request={memoryRequest}
      active={active}
      surface={surface}
      // Management (add / edit / delete) lives on the agent-settings memory tab.
      onOpenSettings={() => openMemorySettings(selected.agentId)}
    />
  );
}

function TracePanelBody({ active }: DockPanelBodyProps) {
  const { selected, settledTurnSignal } = useChatDock();
  // The surface this body is drawn on — a layout move changes it and only then does the panel's own
  // place come back (trace-place.ts; a Session switch comes back to the same surface).
  const { position, merged } = useDockPanel();
  const surface = merged ? "merged" : position;
  if (!selected) return draftPlaceholder("trace");
  return (
    <TracePanel
      key={selected.sessionId}
      session={selected}
      active={active}
      reloadSignal={settledTurnSignal}
      surface={surface}
    />
  );
}

function NetworkPanelBody({ active }: DockPanelBodyProps) {
  // The surface this body is drawn on — a layout move changes it and only then does the panel's own
  // place come back (network-place.ts; a Session switch comes back to the same surface and starts
  // the reading controls over, as it always has).
  const { position, merged } = useDockPanel();
  const surface = merged ? "merged" : position;
  return <NetworkPanel active={active} surface={surface} />;
}

function MessagingPanelBody({ active }: DockPanelBodyProps) {
  const { selected } = useChatDock();
  // The surface this body is drawn on — a layout move changes it and only then does the form's
  // unsaved text come back (messaging-form-keep.ts; a Session switch comes back to the same one).
  const { position, merged } = useDockPanel();
  const surface = merged ? "merged" : position;
  if (!selected) return draftPlaceholder("messaging");
  return (
    <MessagingPanel
      key={selected.sessionId}
      sessionId={selected.sessionId}
      active={active}
      surface={surface}
    />
  );
}

function ScanLoginPanelBody({ active }: DockPanelBodyProps) {
  const { selected } = useChatDock();
  if (!selected) return draftPlaceholder("scan-login");
  return <ScanLoginPanel key={selected.sessionId} sessionId={selected.sessionId} active={active} />;
}

function SchedulesPanelBody({ active }: DockPanelBodyProps) {
  const { selected, prefillComposer } = useChatDock();
  if (!selected) return draftPlaceholder("schedules");
  return (
    <SchedulePanel
      key={selected.sessionId}
      session={selected}
      active={active}
      onPrefillComposer={prefillComposer}
    />
  );
}

const BUILTIN_DOCK_PANELS: readonly DockPanelDefinition[] = [
  {
    id: "agents",
    label: () => S.chat.openAgents,
    glyph: ICONS.robotPair,
    order: 10,
    Body: AgentsPanelBody,
  },
  {
    id: "workspace",
    label: () => S.chat.workspacePanel,
    glyph: ICONS.folder,
    order: 20,
    Body: WorkspacePanelBody,
  },
  {
    id: "memory",
    label: () => S.chat.memoryViewTitle,
    glyph: ICONS.brain,
    order: 30,
    Body: MemoryPanelBody,
  },
  {
    id: "trace",
    label: () => S.nav.traces,
    glyph: NAV_ICONS.traces,
    order: 40,
    Body: TracePanelBody,
  },
  // The conversation's own requests (features/network/network-panel.tsx), beside Trace: Trace
  // says what a run did, this says how it went out. Recording is always on and needs no Session
  // to mount (the draft shows the same empty state), so it is offered everywhere.
  {
    id: "network",
    label: () => S.network.panelTitle,
    glyph: ICONS.network,
    order: 45,
    Body: NetworkPanelBody,
  },
  {
    id: "messaging",
    label: () => S.messaging.panelTitle,
    glyph: ICONS.paperPlane,
    order: 50,
    Body: MessagingPanelBody,
  },
  // Signing into a third-party site by QR: the server's browser holds the page, this panel holds
  // the code. Offered wherever the server runs, which is what `available` in its answer reports.
  {
    id: "scan-login",
    label: () => S.browserScan.panelTitle,
    glyph: ICONS.qrCode,
    order: 55,
    Body: ScanLoginPanelBody,
  },
  {
    id: "schedules",
    label: () => S.schedule.panelTitle,
    glyph: ICONS.alarmClock,
    order: 60,
    Body: SchedulesPanelBody,
  },
  // The browser belongs to the conversation on screen — its own tabs, active tab and cookie
  // jar — and a window with no conversation (a draft) falls back to the default scope, so the
  // panel needs no Session to mount. It exists only where this window can host a page and the
  // server can drive it (the desktop app).
  {
    id: "builtin-browser",
    label: () => S.builtinBrowser.panelTitle,
    glyph: ICONS.globe,
    order: 70,
    offered: isBrowserOffered,
    subscribeOffered: subscribeBrowser,
    Body: BuiltinBrowserPanel,
  },
];

/**
 * Registers the built-in panels. Idempotent: a kind already registered with its very
 * definition is left alone, so a repeated call changes nothing and wakes no listener, while a
 * kind missing from the registry comes back.
 */
export function registerBuiltinDockPanels(): void {
  for (const definition of BUILTIN_DOCK_PANELS) {
    if (dockPanelDefinition(definition.id) !== definition) registerDockPanel(definition);
  }
}

registerBuiltinDockPanels();
