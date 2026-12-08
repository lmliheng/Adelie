/**
 * Machines: the fleet as cards, and two verbs.
 *
 * Enable is the whole of what a person wants from a machine — install or update the program
 * there, start its server, connect, hand over the Model config — as one job the server
 * queues per machine, so a batch is one tap. Disable lets a machine go.
 *
 * One card per machine, one per row, this server first. A card at rest is two lines: the
 * machine's name in mono, and beneath it the state in a word with the single detail that
 * matters beside it — when it was last checked, the build it carries when that is behind
 * this server's, the far side's words when it failed. State is said once: the dot at the
 * card's edge is blue for a live link — this server, and a held connection — amber and red
 * for what needs a person, grey for settled. Everything else — the build, the install
 * date, the server, the machine id, the job's output, the forced install — lives inside
 * the card and unfolds on the chevron, so the fleet at rest is names and dots.
 *
 * Selection is the card: clicking one toggles it and a selected card darkens its border;
 * nothing is selected until someone clicks. Select all, select none, plug and unplug are icon
 * buttons in a bar that keeps a fixed slot between the title and the cards, so the cards
 * never move when a selection appears or goes. A queued or working card grows a stepper under its name, one
 * segment per step of the pipeline, fed by the step the server says it is on.
 *
 * The page polls while a job is queued or running, and re-probes the servers on a widening
 * schedule (probe-schedule.ts) so a machine that went quiet is noticed without a tap.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MachineInfo, MachineJob, MachinesResponse } from "@adelie/server/api";
import {
  Button,
  ChevronDown,
  Dropdown,
  GlyphIcon,
  ICONS,
  ICON_SIZE,
  Input,
  Modal,
  NoticeStrip,
  PageFrame,
  PageHeader,
  SearchInput,
  Skeleton,
  toastSuccess,
} from "@adelie/ui";
import * as api from "../../api/endpoints";
import { useProject } from "../../state/project";
import { useLocale } from "../../state/locale";
import { S } from "../../lib/strings";
import { apiErrorText, refusalText } from "../../lib/api-error";
import { useDocumentTitle } from "../../lib/use-document-title";
import { formatDateTime, formatMessageTime } from "../../lib/format";
import { toneDot, toneInk } from "../../lib/tone";
import { NAV_ICONS } from "../../lib/nav-icons";
import {
  MACHINE_PHASES,
  anyJobPending,
  behindMachines,
  cardMachines,
  installedMachines,
  jobFor,
  localMachine,
  readMachine,
  readingTone,
  wantsUse,
} from "./machines-view";
import type { MachineReading } from "./machines-view";
import { MAX_VISIBLE_MACHINES, highlightSegments, matchMachines } from "./machines-match";
import { probeDelayMs, probeFingerprint } from "./probe-schedule";
import { PasswordBootstrapDialog } from "./password-bootstrap-dialog";
import { SshHostDialog } from "./ssh-host-dialog";
import type { HostFormMode } from "./ssh-host-dialog";
import { refusalMentionsImage, useRefusalLines } from "./use-refusal";

/** How often the page re-reads the list while a job is queued or running. */
const POLL_MS = 1500;

/**
 * Enable: a plug seated in its socket, cord trailing. Disable: the plug lifted clear of the
 * socket — prongs in the air, a gap, and the empty socket cup below. The two must differ in
 * silhouette, not in detail: at icon size a detail is invisible.
 */
const PLUG_PATH = "M9 2v4M15 2v4M6 6h12v4a6 6 0 0 1-12 0V6zM12 16v6";
const UNPLUG_PATH = "M9 2v3M15 2v3M6 5h12v3a6 6 0 0 1-12 0V5zM7 22h10M7 22v-4M17 22v-4";

/** The expand verb's glyph, on the 24-grid like the others; turned over when unfolded. */
const CHEVRON_PATH = "M6 9l6 6 6-6";
/** Select all: a box with a check. Select none: the empty box. */
const SELECT_ALL_PATH = "M4 5h16v14H4zM8 12l3 3 5-6";
const SELECT_NONE_PATH = "M4 5h16v14H4z";

const MONO = "font-mono text-xs tabular-nums";

/** The reason a card gives under its name, when it has one: the far side's own words. */
function reasonText(reading: MachineReading): string | null {
  switch (reading.kind) {
    case "failed":
      return `${S.machines.failedAt(reading.step)} ${reading.message}`;
    case "unreachable":
      return reading.detail;
    case "working":
      return reading.step;
    default:
      return null;
  }
}

/** The one line under a machine's name: its state, and the one detail that matters beside it. */
function stateLine(reading: MachineReading, machine: MachineInfo, locale: "zh" | "en"): string {
  const m = S.machines;
  const word = m.state[reading.kind];
  const checked =
    machine.connection !== null
      ? m.now
      : machine.status !== null
        ? formatMessageTime(new Date(machine.status.checkedAt).getTime(), locale)
        : null;
  switch (reading.kind) {
    case "behind":
      return `${word} · ${reading.version}`;
    case "failed":
      return `${word} · ${reading.message}`;
    case "queued":
    case "working":
      return word;
    default:
      return checked === null ? word : `${word} · ${checked}`;
  }
}

/** Where the stepper stands: how many steps are done, and whether one is under way. */
function stepIndex(job: MachineJob | null): number {
  if (job === null || job.phase === null) return -1;
  return MACHINE_PHASES.indexOf(job.phase);
}

function toggled(set: Set<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function MachinesPage() {
  useDocumentTitle(S.machines.pageTitle);
  const { locale } = useLocale();
  // Machines belong to the Project, like every other row in this nav group: switching
  // Projects switches which machines are listed, and enabling one here gives the machine to
  // THIS Project — the same one whose Model credentials it will be handed.
  const { currentProject } = useProject();
  const projectId = currentProject?.projectId ?? null;
  const [state, setState] = useState<MachinesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  /**
   * The batch "use" refusals, one sentence per machine the server would not take. Kept apart from
   * `error`: they answer a request that READ the list successfully (202), and each sentence is
   * about one machine of a batch, so the strip draws them one per line once there are several.
   *
   * `mentionsImage` travels with the sentences instead of being asked again at render time: those
   * reasons are what the server said about THIS batch, and a later list refresh must not make the
   * page re-read them.
   */
  const [refusal, setRefusal] = useState<{
    lines: readonly string[];
    mentionsImage: boolean;
  } | null>(null);
  /** True while a POST has not come back yet. */
  const [posting, setPosting] = useState(false);
  /** The batch selection: nothing until someone clicks a card. */
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  /** Cards unfolded to show their details. */
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  /** The form that adds a host to the ssh config, or configures one; null while closed. */
  const [hostForm, setHostForm] = useState<HostFormMode | null>(null);
  /** The password sign-in for a machine that has no key of ours yet. */
  const [bootstrapOpen, setBootstrapOpen] = useState(false);
  /** The machine being renamed, while its dialog is open. */
  const [renameTarget, setRenameTarget] = useState<MachineInfo | null>(null);
  /**
   * The card whose ssh record could not be read, with the server's words. The button that
   * asked is still on that card, so the reason belongs there rather than in a toast that
   * dismisses itself (7.19) — the retry is the same button.
   */
  const [configureRefusal, setConfigureRefusal] = useState<{
    alias: string;
    text: string;
  } | null>(null);

  /** The picker panel; closing it always clears the query and its picks, so it reopens fresh. */
  const [pickerOpen, setPickerOpenState] = useState(false);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState<Set<string>>(() => new Set());
  /** Whether the picker shows every match, or the first few with a chevron for the rest. */
  const [showAll, setShowAll] = useState(false);
  const setPickerOpen = (next: boolean) => {
    setPickerOpenState(next);
    if (!next) {
      setQuery("");
      setAdding(new Set());
      setShowAll(false);
    }
  };

  const load = useCallback(async () => {
    if (projectId === null) return; // No Project chosen yet: there is nothing to list machines for.
    try {
      setState(await api.getMachines(projectId));
      setError(null);
    } catch (err) {
      setError(apiErrorText(err));
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Switching Projects switches the cards: a sentence about a card that is gone has no place.
  useEffect(() => {
    setConfigureRefusal(null);
  }, [projectId]);

  // Poll only while a job is queued or running. Chained timeouts rather than an interval: a
  // slow response must not stack requests behind itself.
  const pending = state !== null && anyJobPending(state);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      timer = setTimeout(() => {
        void loadRef.current().finally(() => {
          if (!cancelled) tick();
        });
      }, POLL_MS);
    };
    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pending]);

  const machines = useMemo(() => state?.machines ?? [], [state]);
  const inUse = useMemo(() => (state === null ? [] : installedMachines(state)), [state]);
  /**
   * What the list draws: the machines in use, plus any machine a job is about but that is
   * not a member yet — a "use" installs before ownership is written, so without this row the
   * click that started it has nothing on screen to show for itself.
   */
  const cards = useMemo(() => (state === null ? [] : cardMachines(state)), [state]);
  const local = useMemo(() => (state === null ? null : localMachine(state)), [state]);
  const jobs = useMemo(() => state?.jobs ?? [], [state]);
  const imageVersion = state?.imageVersion ?? null;
  const selection = picked;
  const inUseIds = useMemo(() => new Set(inUse.map((machine) => machine.id)), [inUse]);
  const selectedIds = useMemo(
    () => [...selection].filter((id) => inUseIds.has(id)),
    [selection, inUseIds],
  );
  /** Machines in use that carry another build: what one tap brings to this server's version. */
  const behind = useMemo(() => (state === null ? [] : behindMachines(state)), [state]);

  /** Hosts the picker offers: in the config, not this machine, not already in use here. */
  const addable = useMemo(
    () => machines.filter((machine) => !machine.local && !inUseIds.has(machine.id)),
    [machines, inUseIds],
  );
  const matched = useMemo(() => matchMachines(addable, query), [addable, query]);
  const visible = showAll ? matched : matched.slice(0, MAX_VISIBLE_MACHINES);
  const hiddenCount = matched.length - visible.length;

  /**
   * Re-probe the servers in use on a widening schedule. Separate from the job poll above:
   * that one follows a job and stops when the queue drains, this one watches machines
   * nobody is touching and has to stay cheap for hours.
   */
  const settledRounds = useRef(0);
  const lastPrint = useRef<string | null>(null);
  const probe = useCallback(async () => {
    if (projectId === null) return;
    try {
      const next = await api.probeMachines(projectId);
      const print = probeFingerprint(next.machines);
      // A round that changed nothing widens the interval; anything moving resets it.
      settledRounds.current = print === lastPrint.current ? settledRounds.current + 1 : 0;
      lastPrint.current = print;
      setState(next);
      setError(null);
    } catch (err) {
      setError(apiErrorText(err));
    }
  }, [projectId]);

  const probeRef = useRef(probe);
  probeRef.current = probe;
  /** Nothing in use anywhere: there is no server to ask about, so no timer runs at all. */
  const hasInUse = inUse.length > 0;
  useEffect(() => {
    if (!hasInUse) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const arm = (delay: number) => {
      timer = setTimeout(() => {
        void probeRef.current().finally(() => {
          if (!cancelled) arm(probeDelayMs(settledRounds.current));
        });
      }, delay);
    };
    // The first probe is immediate: opening the page is itself a reason to look.
    arm(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasInUse]);

  const post = async (run: (projectId: string) => Promise<MachinesResponse>) => {
    if (projectId === null) return;
    setPosting(true);
    // A new request is a new question: the previous batch's refusals do not answer it.
    setRefusal(null);
    try {
      setState(await run(projectId));
      setError(null);
    } catch (err) {
      setError(apiErrorText(err));
    } finally {
      setPosting(false);
    }
  };

  /**
   * A batch answered 202 with refusals in it: the jobs are the queue, and the refusals are the
   * newest word about what will not run — one line per machine. They are set AFTER `post` returns,
   * because `post`'s own success path clears the previous answer — a microtask queued from inside
   * the run was cleared by that very reset, so the sentence never reached the page.
   */
  const use = async (ids: string[], replaceProgram = false) => {
    // A machine not in use yet gets its card only when the job's first poll lands; unfold it
    // then, so the install's own log — the one thing that says what is happening — is open
    // without a second click. Machines already on the page keep whatever state they had.
    const arriving = ids.filter((id) => !inUseIds.has(id));
    if (arriving.length > 0) {
      setExpanded((prev) => new Set([...prev, ...arriving]));
    }
    let refusals: { lines: string[]; mentionsImage: boolean } | null = null;
    await post(async (project) => {
      const answer = await api.useMachines(project, ids, replaceProgram);
      const byId = new Map(machines.map((machine) => [machine.id, machine.alias]));
      const lines = useRefusalLines(
        answer.refused,
        (machineId) => byId.get(machineId) ?? machineId,
      );
      refusals =
        lines === null ? null : { lines, mentionsImage: refusalMentionsImage(answer.refused) };
      return answer;
    });
    if (refusals !== null) setRefusal(refusals);
  };
  const stopUsing = (ids: string[]) => post((project) => api.stopUsingMachines(project, ids));
  /** Forget a finished job: a failure's card leaves the page, the machine stays. */
  const dismissJob = (id: string) => post((project) => api.dismissMachineJob(project, id));
  const configure = async (alias: string) => {
    if (projectId === null) return;
    // A new question, not the last one: the previous refusal is not its answer.
    setConfigureRefusal(null);
    try {
      setHostForm({ kind: "edit", host: await api.getSshHost(projectId, alias) });
    } catch (err) {
      // The card is still on the page and the button is still on the card: say it there.
      setConfigureRefusal({ alias, text: refusalText(err) });
    }
  };

  const togglePicked = (id: string) => setPicked((prev) => toggled(prev, id));
  const pickAll = () => setPicked(new Set(inUse.map((machine) => machine.id)));
  const pickNone = () => setPicked(new Set());
  const toggleExpanded = (id: string) => setExpanded((prev) => toggled(prev, id));
  const toggleAdding = (id: string) => setAdding((prev) => toggled(prev, id));

  /**
   * No image to push: the notice says so, and it is a fact about INSTALLING. Choosing hosts and
   * writing their ssh blocks send no files, and "use" of a machine already carrying the program
   * only connects it (the server refuses the ones that would need an install, by id, in
   * `refused`) — so the page keeps both reachable and lets the server answer what it cannot do.
   */
  const noImage = state !== null && imageVersion === null;

  return (
    <PageFrame width="sm">
      {/* The notices belong to the header: they sit under the title, and the selection bar
          keeps one gap below whichever block ends the header. */}
      <PageHeader
        title={S.machines.pageTitle}
        actions={
          <>
            {behind.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                disabled={posting || pending}
                onClick={() => void use(behind.map((machine) => machine.id))}
              >
                {S.machines.updateAll(behind.length)}
              </Button>
            )}
            <Dropdown
              open={pickerOpen}
              setOpen={setPickerOpen}
              button={
                <Button
                  size="sm"
                  variant="secondary"
                  /* Only "not loaded yet" closes the button. An empty list must not: the one
                     place that writes a new ssh block is this panel's footer, so disabling it
                     on "nothing addable" would hide the form exactly when it is the only way
                     to get a host at all. */
                  disabled={state === null}
                  onClick={() => setPickerOpen(!pickerOpen)}
                  aria-haspopup="listbox"
                  aria-expanded={pickerOpen}
                >
                  <GlyphIcon d={NAV_ICONS.machines} size={ICON_SIZE.inlineGlyph} />
                  {S.machines.add}
                </Button>
              }
              menuClass="top-full right-0 mt-1 w-80 max-w-[calc(100vw-2rem)] origin-top-right"
            >
              {/* The two ways in, said before either control: this list is the public-key path,
                  and the block at the panel's foot is the one-time password bootstrap. They used
                  to be two equal buttons in the header, which left "which one?" unanswered. */}
              <div className="px-2 pt-2 pb-1">
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  {S.machines.pickerTitle}
                </p>
                <p className="mt-0.5 mb-2 text-xs text-gray-500 dark:text-gray-400">
                  {S.machines.pickerHint}
                </p>
                <SearchInput
                  variant="panel"
                  autoFocus
                  value={query}
                  onChange={setQuery}
                  placeholder={S.machines.search}
                  aria-label={S.machines.search}
                />
              </div>
              <ul
                role="listbox"
                aria-multiselectable="true"
                className="max-h-64 overflow-y-auto py-1"
              >
                {visible.map(({ machine, positions }) => {
                  const on = adding.has(machine.id);
                  return (
                    <li key={machine.id} role="option" aria-selected={on}>
                      <button
                        type="button"
                        onClick={() => toggleAdding(machine.id)}
                        className={`flex w-full min-w-0 items-center gap-2 px-3.5 py-2 text-left text-sm transition-colors duration-150 hover:bg-gray-100 dark:hover:bg-gray-800 ${
                          on ? "bg-gray-100 dark:bg-gray-800/60" : ""
                        }`}
                      >
                        <span
                          className={`min-w-0 flex-1 truncate ${MONO} ${positions.length > 0 ? "text-gray-400 dark:text-gray-500" : ""}`}
                        >
                          {positions.length === 0
                            ? machine.alias
                            : highlightSegments(machine.alias, positions).map((segment, i) => (
                                <span
                                  key={i}
                                  className={
                                    segment.hit
                                      ? "font-semibold text-gray-900 dark:text-white"
                                      : undefined
                                  }
                                >
                                  {segment.text}
                                </span>
                              ))}
                        </span>
                        {/* Installed by this server for another Project: adding it costs no
                            transfer, and the version says whether it is current. */}
                        {machine.elsewhere !== undefined && (
                          <span className={`shrink-0 text-xs ${toneInk.success}`}>
                            {machine.elsewhere.version}
                          </span>
                        )}
                        {/* The picked mark: a row's tint alone is easy to miss, and the
                            confirm row below the list is where the click has to lead. */}
                        {on && (
                          <GlyphIcon
                            d={ICONS.check}
                            size={ICON_SIZE.inlineGlyph}
                            className="shrink-0 text-gray-900 dark:text-gray-100"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
                {matched.length === 0 && (
                  <li className="px-3.5 py-2 text-sm text-gray-400 dark:text-gray-500">
                    {addable.length === 0 ? S.machines.empty : S.machines.noMatch}
                  </li>
                )}
              </ul>
              {/* The foot: the rest of the config folded behind a chevron — for when a search
                  is the wrong tool and a person wants to see the list — and, at the right, a
                  new host for the config. */}
              <div className="flex items-center justify-between gap-2 border-t border-gray-200 px-2 py-1.5 dark:border-gray-800">
                {hiddenCount > 0 || (showAll && matched.length > MAX_VISIBLE_MACHINES) ? (
                  <Verb
                    label={showAll ? S.machines.fewer : S.machines.expand}
                    title={showAll ? S.machines.fewer : S.machines.allHosts(hiddenCount)}
                    titleExtra={!showAll}
                    d={CHEVRON_PATH}
                    glyphClass={showAll ? "rotate-180" : ""}
                    ariaExpanded={showAll}
                    onClick={() => setShowAll((open) => !open)}
                  />
                ) : (
                  <span />
                )}
                <Verb
                  label={S.machines.host.newVerb}
                  title={S.machines.host.addTitle}
                  d={ICONS.plus}
                  onClick={() => {
                    setPickerOpen(false);
                    setHostForm({ kind: "add" });
                  }}
                />
              </div>
              {/* The confirm appears once something is picked; an empty footer says nothing. */}
              {adding.size > 0 && (
                <div className="flex justify-end border-t border-gray-200 px-3 py-2 dark:border-gray-800">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={posting}
                    onClick={() => {
                      const ids = [...adding];
                      setPickerOpen(false);
                      void use(ids);
                    }}
                  >
                    <GlyphIcon d={PLUG_PATH} size={ICON_SIZE.inlineGlyph} />
                    {S.machines.addSelected(adding.size)}
                  </Button>
                </div>
              )}
              {/* The other way in, under the list it is the exception to: a machine with no key
                  of ours yet. One sign-in with its password installs one, and from then on it is
                  an ordinary host in the list above. */}
              <div className="border-t border-gray-200 px-3.5 py-2.5 dark:border-gray-800">
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  {S.machines.bootstrap.sectionTitle}
                </p>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {S.machines.bootstrap.sectionHint}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  onClick={() => {
                    setPickerOpen(false);
                    setBootstrapOpen(true);
                  }}
                >
                  {S.machines.bootstrap.verb}
                </Button>
              </div>
            </Dropdown>
          </>
        }
      >
        {error !== null && (
          <NoticeStrip tone="danger" className="mt-4 rounded-md border px-3 py-2 text-sm">
            {error}
          </NoticeStrip>
        )}
        {/* One refusal is one sentence; several are one answer per machine, so each gets its own
            line rather than being run together into a paragraph about the batch. When one of them
            was refused for want of an image, the question that reason leads into — so how does an
            image ever appear — is answered in the same block, in a smaller line, instead of the
            header's full notice (which would also claim every other machine's refusal). */}
        {error === null && refusal !== null && (
          <NoticeStrip tone="danger" className="mt-4 rounded-md border px-3 py-2 text-sm">
            {refusal.lines.length === 1 ? (
              refusal.lines[0]
            ) : (
              <ul className="list-disc space-y-1 pl-5">
                {refusal.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
            {refusal.mentionsImage ? (
              <p className="mt-2 text-xs">{S.machines.imageSource}</p>
            ) : null}
          </NoticeStrip>
        )}
        {noImage && error === null && refusal === null && (
          <NoticeStrip tone="attention" className="mt-4 rounded-md border px-3 py-2 text-sm">
            {S.machines.noImage}
          </NoticeStrip>
        )}
      </PageHeader>
      {projectId !== null && bootstrapOpen && (
        <PasswordBootstrapDialog
          projectId={projectId}
          onClose={() => setBootstrapOpen(false)}
          onAdded={(alias, next) => {
            setState(next);
            setError(null);
            // The host exists and our key already works: hand it to this Project and install
            // at once — the pipeline's first question is the only thing left to ask.
            void use([`ssh:${alias}`]);
          }}
        />
      )}
      {projectId !== null && renameTarget !== null && (
        <RenameMachineDialog
          machine={renameTarget}
          projectId={projectId}
          onClose={() => setRenameTarget(null)}
          onSaved={(next) => {
            setState(next);
            setRenameTarget(null);
          }}
        />
      )}
      {projectId !== null && hostForm !== null && (
        <SshHostDialog
          key={hostForm.kind === "edit" ? hostForm.host.alias : "add"}
          mode={hostForm}
          projectId={projectId}
          onClose={() => setHostForm(null)}
          onSaved={(next) => {
            setState(next);
            setError(null);
          }}
        />
      )}

      {/* The selection bar: a fixed slot between the title and the cards, so the cards
          never move when a selection appears or goes. The count is the slot's label; on the
          right, select all and none, then the two verbs — bare glyphs here (see Verb), each
          dimmed when it would do nothing. */}
      <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2 px-1 text-xs text-gray-500">
        <span className="tabular-nums">{S.machines.selectedCount(selectedIds.length)}</span>
        <span className="ml-auto flex flex-wrap items-center gap-1">
          <Verb
            wordless
            label={S.machines.pickAll}
            d={SELECT_ALL_PATH}
            disabled={inUse.length === 0 || selectedIds.length === inUse.length}
            onClick={pickAll}
          />
          <Verb
            wordless
            label={S.machines.pickNone}
            d={SELECT_NONE_PATH}
            disabled={selectedIds.length === 0}
            onClick={pickNone}
          />
          <span className="mx-1 h-4 w-px bg-gray-200 dark:bg-gray-700" aria-hidden="true" />
          <Verb
            wordless
            label={S.machines.use}
            d={PLUG_PATH}
            disabled={selectedIds.length === 0 || posting}
            onClick={() => void use(selectedIds)}
          />
          <Verb
            wordless
            label={S.machines.stopUsing}
            d={UNPLUG_PATH}
            disabled={selectedIds.length === 0 || posting}
            onClick={() => void stopUsing(selectedIds)}
          />
        </span>
      </div>

      {state === null ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : (
        <ul className="space-y-2">
          {local !== null && (
            <LocalCard
              machine={local}
              locale={locale}
              open={expanded.has(local.id)}
              onToggleOpen={() => toggleExpanded(local.id)}
            />
          )}
          {cards.map((machine) => (
            <MachineCard
              key={machine.id}
              machine={machine}
              job={jobFor(jobs, machine.id)}
              imageVersion={imageVersion}
              locale={locale}
              member={inUseIds.has(machine.id)}
              selected={inUseIds.has(machine.id) && selection.has(machine.id)}
              onToggle={() => {
                if (inUseIds.has(machine.id)) togglePicked(machine.id);
              }}
              open={expanded.has(machine.id)}
              onToggleOpen={() => toggleExpanded(machine.id)}
              busy={posting}
              refusal={configureRefusal?.alias === machine.alias ? configureRefusal.text : null}
              onUse={(replaceProgram) => void use([machine.id], replaceProgram)}
              onStopUsing={() => void stopUsing([machine.id])}
              onDismiss={() => void dismissJob(machine.id)}
              onConfigure={() => void configure(machine.alias)}
              onRename={() => setRenameTarget(machine)}
            />
          ))}
          {cards.length === 0 && (
            <li className="rounded-xl border border-dashed border-gray-300 p-4 text-sm text-gray-500 dark:border-gray-700">
              <p>{S.machines.noneInUse}</p>
              <p className="mt-1 text-xs">{S.machines.sshHint}</p>
            </li>
          )}
        </ul>
      )}
    </PageFrame>
  );
}

/**
 * Every verb on the page in one shape: a small secondary button carrying one glyph, and the
 * word beside it — configure, new, force install. The glyph says which verb, the word
 * confirms it. The forced install alone keeps the danger variant, since it interrupts
 * whoever is on the machine.
 *
 * `wordless` is the SELECTION BAR alone, where four of these sit in a row over the cards.
 * There the words read as a sentence nobody wrote, and each glyph is already the plainest
 * thing about its button — the box, the empty box, the plug, the unplugged plug. The box
 * around it goes with the word: a bordered button with nothing but a glyph in it draws a
 * frame around something that was already legible, and four of those in a row are four
 * frames. What is left is the glyph, with a hover the pointer can find; the word survives as
 * the tooltip and as the accessible name, so nothing is lost to a screen reader or to a
 * pointer that waits. Same shape as the chevron below, for the same reason.
 */
function Verb({
  label,
  d,
  disabled = false,
  onClick,
  variant = "secondary",
  title,
  titleExtra = false,
  glyphClass = "",
  ariaExpanded,
  wordless = false,
}: {
  label: string;
  d: string;
  disabled?: boolean;
  onClick: () => void;
  variant?: "secondary" | "danger";
  title?: string;
  /** `title` says what the word does not (how many hosts the click shows): it shows over the word. */
  titleExtra?: boolean;
  glyphClass?: string;
  ariaExpanded?: boolean;
  wordless?: boolean;
}) {
  const click = (event: { stopPropagation(): void }) => {
    event.stopPropagation();
    onClick();
  };
  if (wordless) {
    return (
      <button
        type="button"
        disabled={disabled}
        data-tooltip={title ?? label}
        aria-label={label}
        aria-expanded={ariaExpanded}
        onClick={click}
        className={`rounded-md p-1.5 text-gray-500 transition-colors enabled:hover:bg-gray-100 enabled:hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-400 dark:enabled:hover:bg-gray-800 dark:enabled:hover:text-gray-200`}
      >
        <GlyphIcon d={d} size={ICON_SIZE.inlineGlyph} className={glyphClass} />
      </button>
    );
  }
  return (
    <Button
      size="sm"
      variant={variant}
      disabled={disabled}
      title={title ?? label}
      data-tooltip-extra={titleExtra}
      aria-expanded={ariaExpanded}
      className="whitespace-nowrap"
      onClick={click}
    >
      <GlyphIcon d={d} size={ICON_SIZE.inlineGlyph} className={glyphClass} />
      {label}
    </Button>
  );
}

/** The chevron that unfolds a card's details. */
function ExpandButton({
  alias,
  open,
  controls,
  onClick,
}: {
  alias: string;
  open: boolean;
  controls: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${S.machines.details}: ${alias}`}
      aria-expanded={open}
      aria-controls={controls}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
    >
      <ChevronDown size={ICON_SIZE.chevron} className={open ? "rotate-180" : ""} />
    </button>
  );
}

/** The six-segment stepper under a working card, and the step it is on. */
function Stepper({ step, caption }: { step: number; caption: string }) {
  return (
    <div className="mt-1.5 w-44 max-w-full">
      <div className="flex gap-px" aria-hidden="true">
        {MACHINE_PHASES.map((phase, index) => (
          <span
            key={phase}
            // The segment being worked on pulses as a live signal, so a theme can re-time it.
            data-live={index === step ? "dot" : undefined}
            className={`h-[3px] flex-1 rounded-sm ${
              index < step
                ? toneDot.busy
                : index === step
                  ? `${toneDot.busy} ui-live animate-pulse`
                  : "bg-gray-200 dark:bg-gray-700"
            }`}
          />
        ))}
      </div>
      <div className={`mt-1 truncate text-xs ${toneInk.busy}`}>{caption}</div>
    </div>
  );
}

const CARD = "rounded-xl border px-4 py-3 text-sm transition-colors";

const domId = (machineId: string) => `machine-details-${machineId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

/** This server's own card: not selectable — it is where the page is served from. */
function LocalCard({
  machine,
  locale,
  open,
  onToggleOpen,
}: {
  machine: MachineInfo;
  locale: "zh" | "en";
  open: boolean;
  onToggleOpen: () => void;
}) {
  const id = domId(machine.id);
  return (
    <li className={`${CARD} border-gray-200 dark:border-gray-800`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`${MONO} truncate font-medium`}>{machine.alias}</span>
            <span className="shrink-0 rounded border border-gray-200 px-1.5 py-px text-xs text-gray-500 dark:border-gray-700">
              {S.machines.localTitle}
            </span>
          </div>
          <div className="mt-0.5 truncate text-xs text-gray-500">{S.machines.state.serving}</div>
        </div>
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneDot.link}`} aria-hidden="true" />
        <ExpandButton alias={machine.alias} open={open} controls={id} onClick={onToggleOpen} />
      </div>
      <div id={id} hidden={!open}>
        <Record machine={machine} locale={locale} />
      </div>
    </li>
  );
}

function MachineCard({
  machine,
  job,
  imageVersion,
  locale,
  member,
  selected,
  onToggle,
  open,
  onToggleOpen,
  busy,
  refusal = null,
  onUse,
  onStopUsing,
  onDismiss,
  onConfigure,
  onRename,
}: {
  machine: MachineInfo;
  job: MachineJob | null;
  imageVersion: string | null;
  locale: "zh" | "en";
  /** In use by this Project. A card drawn only for its job (an install still landing) is not. */
  member: boolean;
  selected: boolean;
  onToggle: () => void;
  open: boolean;
  onToggleOpen: () => void;
  busy: boolean;
  /** Why reading this card's ssh record failed, in the server's words; drawn on the card. */
  refusal?: string | null;
  onUse: (replaceProgram: boolean) => void;
  onStopUsing: () => void;
  /** Forget a finished job; only offered for a failure that is not this Project's machine. */
  onDismiss: () => void;
  onConfigure: () => void;
  onRename: () => void;
}) {
  const reading = readMachine(machine, job, imageVersion);
  const tone = readingTone(reading);
  const moving = reading.kind === "working" || reading.kind === "queued";
  const step = moving ? stepIndex(job) : -1;
  const caption =
    reading.kind === "queued"
      ? S.machines.queued
      : step >= 0
        ? S.machines.phase[MACHINE_PHASES[step]!]
        : S.machines.working;
  // The line under the name is grey unless it names a problem: the dot carries the state.
  const lineInk =
    tone === "attention" || tone === "danger" ? toneInk[tone] : "text-gray-500 dark:text-gray-400";
  const id = domId(machine.id);
  return (
    <li
      aria-selected={selected}
      onClick={onToggle}
      className={`${CARD} cursor-pointer ${
        selected
          ? "border-gray-900 bg-gray-100/70 dark:border-gray-200 dark:bg-gray-800/40"
          : "border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {/* What the person called it, with the alias ssh is handed beside it: the alias is
              the machine's address, the name is how it is talked about. */}
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-medium">{machine.name ?? machine.alias}</span>
            {machine.name != null && (
              <span className={`${MONO} truncate text-xs text-gray-500`}>{machine.alias}</span>
            )}
          </div>
          {moving ? (
            <Stepper step={step} caption={caption} />
          ) : (
            <div
              className={`mt-0.5 truncate text-xs ${lineInk}`}
              data-tooltip={reasonText(reading) ?? undefined}
              data-tooltip-content="text"
            >
              {stateLine(reading, machine, locale)}
            </div>
          )}
        </div>
        {wantsUse(reading) && (
          <Verb label={S.machines.use} d={PLUG_PATH} disabled={busy} onClick={() => onUse(false)} />
        )}
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneDot[tone]} ${moving ? "ui-live animate-pulse" : ""}`}
          data-live={moving ? "dot" : undefined}
          aria-hidden="true"
        />
        <ExpandButton alias={machine.alias} open={open} controls={id} onClick={onToggleOpen} />
      </div>
      {/* On the card itself rather than inside the unfolded block: the button that asked is in
          there, but folding the card on the way out must not take the reason with it. Two lines
          with the whole of it on hover — a server's reason runs long. */}
      {refusal !== null && (
        <p
          role="alert"
          data-tooltip={S.common.refused(refusal)}
          data-tooltip-content="text"
          className={`mt-1.5 line-clamp-2 text-xs leading-4 break-words ${toneInk.danger}`}
        >
          {S.common.refused(refusal)}
        </p>
      )}
      <div id={id} hidden={!open} onClick={(event) => event.stopPropagation()}>
        <Record machine={machine} locale={locale} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {reading.kind === "failed" && reading.canReplaceProgram && (
            <Verb
              label={S.machines.replaceProgram}
              title={S.machines.replaceProgramWhy}
              d={PLUG_PATH}
              variant="danger"
              disabled={busy}
              onClick={() => onUse(true)}
            />
          )}
          {wantsUse(reading) && (
            <Verb
              label={S.machines.use}
              d={PLUG_PATH}
              disabled={busy}
              onClick={() => onUse(false)}
            />
          )}
          {!member && reading.kind === "failed" && (
            <Verb
              label={S.machines.dismiss}
              title={S.machines.dismissTitle}
              d={ICONS.trash}
              disabled={busy}
              onClick={onDismiss}
            />
          )}
          <Verb
            label={S.machines.stopUsing}
            d={UNPLUG_PATH}
            disabled={busy || !member}
            onClick={onStopUsing}
          />
          <Verb
            label={S.machines.host.configureVerb}
            title={S.machines.host.configure}
            d={ICONS.gear}
            disabled={busy}
            onClick={onConfigure}
          />
          <Verb label={S.machines.rename} d={ICONS.pencil} disabled={busy} onClick={onRename} />
        </div>
        <Output job={job} />
      </div>
    </li>
  );
}

/** Renaming: a label for this list. ssh keeps being handed the alias, untouched. */
function RenameMachineDialog({
  machine,
  projectId,
  onClose,
  onSaved,
}: {
  machine: MachineInfo;
  projectId: string;
  onClose: () => void;
  onSaved: (next: MachinesResponse) => void;
}) {
  const m = S.machines;
  const [name, setName] = useState(machine.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.renameMachine(projectId, machine.id, name);
      toastSuccess(name.trim() === "" ? m.renameCleared : m.renameDone);
      onSaved(next);
    } catch (err) {
      setError(apiErrorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      title={m.renameTitle}
      onClose={onClose}
      footer={
        <>
          <Button size="sm" onClick={onClose} disabled={busy}>
            {S.common.cancel}
          </Button>
          <Button size="sm" variant="primary" disabled={busy} onClick={() => void save()}>
            {m.renameSave}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error !== null && (
          <NoticeStrip tone="danger" className="rounded-md border px-2.5 py-2 text-xs">
            {error}
          </NoticeStrip>
        )}
        <p className="text-sm text-gray-600 dark:text-gray-400">{m.renameIntro(machine.alias)}</p>
        <Input
          size="sm"
          label={m.renameLabel}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void save()}
          placeholder={m.renamePlaceholder}
          maxLength={40}
          autoFocus
        />
      </div>
    </Modal>
  );
}

/** The record, unfolded inside a card. */
function Record({ machine, locale }: { machine: MachineInfo; locale: "zh" | "en" }) {
  const m = S.machines;
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-gray-200 pt-3 text-xs dark:border-gray-800">
      {machine.ssh != null && (
        <>
          <dt className="text-gray-500">{m.detailHost}</dt>
          <dd className={`${MONO} break-all`}>
            {machine.ssh.user === null ? "" : `${machine.ssh.user}@`}
            {machine.ssh.host}
            {machine.ssh.port === null ? "" : `:${machine.ssh.port}`}
          </dd>
        </>
      )}
      {machine.name != null && (
        <>
          <dt className="text-gray-500">{m.detailAlias}</dt>
          <dd className={MONO}>{machine.alias}</dd>
        </>
      )}
      {machine.addedAt != null && (
        <>
          <dt className="text-gray-500">{m.detailAdded}</dt>
          <dd>{formatDateTime(machine.addedAt)}</dd>
        </>
      )}
      {machine.firstConnectedAt != null && (
        <>
          <dt className="text-gray-500">{m.detailFirstConnect}</dt>
          <dd>{formatDateTime(machine.firstConnectedAt)}</dd>
        </>
      )}
      {machine.lastConnectedAt != null && (
        <>
          <dt className="text-gray-500">{m.detailLastConnect}</dt>
          <dd>{formatDateTime(machine.lastConnectedAt)}</dd>
        </>
      )}
      {machine.installed !== null && (
        <>
          <dt className="text-gray-500">{machine.local ? m.detailVersion : m.detailInstalled}</dt>
          <dd className={MONO}>{machine.installed.version}</dd>
          <dt className="text-gray-500">{machine.local ? m.detailStarted : m.detailSince}</dt>
          <dd>{formatDateTime(machine.installed.at)}</dd>
        </>
      )}
      {machine.status !== null && (
        <>
          <dt className="text-gray-500">{m.detailServer}</dt>
          <dd>
            {machine.status.state === "running"
              ? m.serverUpOn(machine.status.port ?? 0)
              : machine.status.state === "stopped"
                ? m.state.stopped
                : (machine.status.detail ?? m.state.unreachable)}
          </dd>
          <dt className="text-gray-500">{m.detailChecked}</dt>
          <dd>{formatMessageTime(new Date(machine.status.checkedAt).getTime(), locale)}</dd>
        </>
      )}
      {machine.machineId !== null && (
        <>
          <dt className="text-gray-500">{m.detailMachineId}</dt>
          <dd className={`${MONO} truncate`}>{machine.machineId}</dd>
        </>
      )}
      {/* Which installation over there this row is about: a dev instance and a release one
          reach the same machine and mean different roots. */}
      <dt className="text-gray-500">{m.detailRoot}</dt>
      <dd className={`${MONO} break-all`}>{machine.root}</dd>
    </dl>
  );
}

/** The job's output, unfolded inside a card, with its latest line bright. */
function Output({ job }: { job: MachineJob | null }) {
  if (job === null || job.log.length === 0) return null;
  return (
    <div className="mt-3">
      <div className="mb-1 text-xs text-gray-500">{S.machines.output}</div>
      <pre className="max-h-64 overflow-auto rounded-md bg-gray-50 p-2 font-mono text-xs leading-relaxed whitespace-pre-wrap text-gray-500 dark:bg-gray-900">
        {job.log.slice(0, -1).join("\n")}
        {job.log.length > 1 ? "\n" : ""}
        <span className="text-gray-900 dark:text-gray-100">{job.log.at(-1)}</span>
      </pre>
    </div>
  );
}
