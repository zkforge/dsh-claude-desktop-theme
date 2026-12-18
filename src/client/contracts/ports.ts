import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client';
import type { ThemePreference, ThemeRuntime } from '@deepseek-ai/dsh-client-ui-theme/client';
import type { UiWorkspace } from '@deepseek-ai/dsh-client-ui-workspace/client';
import type {
  ContextBreakdown, ContextBreakdownView, ContextEntry,
} from '../../shared/context.ts';

export type { ThemePreference };

export type Disposer = () => void;

/**
 * One settings-path operation, the shape `remote.settings.mutate` accepts on
 * the wire. A nested field is addressed by its path segments — `set()` only
 * ever sends a one-segment path — and `unset` removes the profile override so
 * the schema default takes over again.
 * Source: packages/client/ui-settings/src/client/config-forms.ts and
 * packages/api/settings-controller (`SettingsPathOp`).
 */
export type SettingsPathOp =
  | { readonly op: 'set'; readonly path: readonly string[]; readonly value: unknown }
  | { readonly op: 'unset'; readonly path: readonly string[] };

/** Read side of one namespace's form; only the members this plugin uses. */
export interface ConfigFormSnapshot {
  /** `loading` until the describe view arrives, `ready` once a valid value is served, `unavailable` without one. */
  readonly status: string;
  /** The effective section, projected to the volatile fields; undefined until `ready`. */
  readonly value: unknown;
  /**
   * Host revision of this namespace, the fence every write carries.
   *
   * 0.3 ships the field as `number | undefined` on every snapshot (undefined
   * before the first describe view), so it stays present-and-possibly-undefined
   * rather than optional: `exactOptionalPropertyTypes` would reject a snapshot
   * that carries the key explicitly.
   */
  readonly revision: number | undefined;
  /** Whether the Host will persist a write from this page. */
  readonly writable: boolean | undefined;
}

/**
 * One namespace's configuration form, structurally matching
 * `@deepseek-ai/dsh-client-ui-settings`' `ConfigForm` — the service every
 * settings-backed client plugin reads its own section through. Only the
 * members this plugin uses are declared, and the real service object is passed
 * through unchanged, so no second definition of its behaviour lives here.
 * Source: packages/client/ui-settings/src/client/config-forms.ts.
 */
export interface ConfigFormPort {
  /** Current section snapshot; `value` is the effective section until it is served. */
  getSnapshot(): ConfigFormSnapshot;
  /** Observe snapshot replacements. */
  subscribe(listener: () => void): Disposer;
  /** Queue one scalar write into the section; resolves with the Host's verdict. */
  set(field: string, value: unknown): Promise<boolean>;
  /** Queue one field clear, restoring the inherited or default value. */
  unset(field: string): Promise<boolean>;
  /** Queue one atomic namespace mutation, fenced by the revision it was read at. */
  mutate(ops: readonly SettingsPathOp[], expectedRevision?: number): Promise<boolean>;
}

/** Namespace-addressed access to the settings transport. */
export interface ConfigFormsPort {
  /** @param namespace - the loader entry id whose section is wanted. */
  get(namespace: string): ConfigFormPort;
}

/**
 * One right-Sidebar tab as the cross-plugin face reports it: membership only,
 * independent of visible panes.
 * Source: packages/client/ui-sidebar-right/src/client/persistence.ts.
 */
export interface SidebarTabRecord {
  readonly sessionId: string;
  readonly tabId: string;
  readonly kind: string;
  readonly contentId?: string;
}

/**
 * The cross-plugin right-Sidebar face the official panel plugins publish as
 * `ctx.sidebarRight`, a reflect-provided service
 * (`dsh-client-ui-sidebar-right`, "Cross-plugin right-Sidebar face"). That
 * package is not part of this plugin's type baseline, so only the members the
 * header uses are declared here and the real object is passed through
 * unchanged; a partial service means no header views rather than a dead button.
 */
export interface SidebarRightPort {
  /** Open a `dsh-resource://` address and expand the column; an unclaimed address throws. */
  openResource(address: string): void;
  /** Open one page kind for the on-screen Session; an unregistered kind throws. */
  openTab(kind: string, options?: { readonly paneId?: string; readonly params?: Record<string, string>; readonly revealIfOpened?: boolean }): void;
  /** Focus a tab and the pane holding it; a missing tab is left alone. */
  focus(tabId: string): void;
  /** Close a tab in the on-screen Session through the host's cleanup path. */
  close?(tabId: string): void;
  /**
   * Open tab metadata across adopted Sessions — and, in the shipped face, the
   * snapshot store behind it: the plugin's pane layer re-reads the layout
   * whenever that list changes, which covers every way a tab opens, closes or
   * changes pane. A build whose source cannot be observed is read once per
   * mutation instead.
   */
  readonly openTabs: {
    getSnapshot(): readonly SidebarTabRecord[];
    subscribe?(listener: () => void): Disposer;
  };
  /**
   * Collapse the column, or expand it and focus its active dock pane.
   *
   * The header's shipped re-entry control (`ExpandButton`) is shadowed by this
   * plugin's corner entry, so the Session menu's own row is what reveals a
   * collapsed column again; a build whose face does not carry this member
   * keeps that row out rather than offering one that cannot act.
   */
  toggleExpanded?(): void;
  /** Whether the column is expanded; a tab focus alone does not expand it. */
  isExpanded?(): boolean;
  /**
   * Take one docked tab out into a floating pane, and put one back.
   *
   * The panel's own renderer draws at most one pane or two horizontal panes —
   * its layout component throws on anything else — so a vertical split or a
   * third pane cannot be asked of it. A floating pane has no such limit (the
   * layout stores a rectangle per float and the package allows any number), so
   * `compat/right-panes.ts` builds the panel's panes out of these two calls and
   * draws their boxes itself. A missing `float` means a build that cannot host
   * panes at all: the panel keeps its tabs, exactly as it does today.
   * Source: packages/client/ui-sidebar-right/src/client/controller.ts
   * (`float(tabId, rect)`, `dock(paneId)`).
   */
  float?(tabId: string, rect?: { x: number; y: number; width: number; height: number }): void;
  /** Return one floating pane's tab to the panel's docked column. */
  dock?(paneId: string): void;
}

/**
 * The tab-type registry that face publishes as `ctx.sidebarRightTabs`. A header
 * view is only offered while its kind is registered, so a build without the
 * terminal or browser plugin keeps no dead button. Membership is read by
 * presence and observed through the registry's own low-frequency signal.
 * Source: packages/client/ui-sidebar-right/src/client/tab-registry.ts.
 */
export interface SidebarRightTabsPort {
  /** @param kind - page type the panel can place; undefined when unregistered. */
  get(kind: string): unknown;
  /** @param listener - synchronous invalidation callback. */
  subscribe(listener: () => void): Disposer;
}

/**
 * The host's provisional New Sessions, as the sidebar column reads them.
 *
 * DSH creates the Session the moment its New Session entry is used and keeps
 * the row in the list while `SessionSummary.blank` is true — the host's own
 * fact for "created, no message yet". The Workspace browser shows the selected
 * blank entry; the CCD column keeps every blank row out of the list, so the
 * entry arrives with the first sent message. Filtering is presentation: the
 * plugin writes no session state and hides nothing the host would call durable.
 */
export interface BlankSessionsPort {
  /** Session ids the host still presents as a provisional New Session. */
  ids(): ReadonlySet<string>;
  /** Observe list replacements and row-state changes; returns the releaser. */
  subscribe(listener: () => void): Disposer;
}

/** One group of the host's view-options menu, as the host drew it. */
export interface ViewOptionsGroupRead {
  /** The heading the host drew above this group, in the document's language. */
  readonly label: string;
  /** Every row's own label, in the host's order. */
  readonly labels: readonly string[];
  /** Index of the row the host marks as current, or −1 when none is marked. */
  readonly selected: number;
}

/** The host's view-options menu, read out of its own card. */
export interface ViewOptionsRead {
  /** The three groups in the host's own order: group by, order by, archived filter. */
  readonly groups: readonly ViewOptionsGroupRead[];
}

/** Which of the host's three groups a choice belongs to. */
export type ViewOptionsGroup = 0 | 1 | 2;

/** What the card is drawn from: whether it is up, what it hangs from, and the
    host's three values as they were read when it opened. */
export interface ViewOptionsSnapshot {
  readonly open: boolean;
  readonly anchor: Element | null;
  /** Null before the first open, and after the host's card could not be read. */
  readonly values: ViewOptionsRead | null;
}

/**
 * The sidebar's view-options menu, as this plugin's card needs it.
 *
 * DSH keeps the three view settings in the browser and publishes no way to read
 * or write them, so the only handle is the host's own menu: opening this card
 * reads it, and `choose` clicks one of its rows. `getSnapshot`/`subscribe`
 * carry the whole of what the DOM side owns — the trigger, whether the card is
 * up, and the values read for it.
 */
export interface ViewOptionsPort {
  /** The current state; the object identity changes only when the state does. */
  getSnapshot(): ViewOptionsSnapshot;
  /** Observe opening, closing, and the trigger being replaced. */
  subscribe(listener: () => void): Disposer;
  /** Put the card away; the trigger's own state follows. */
  close(): void;
  /** Choose one option by driving the host's own row; false when it could not be reached. */
  choose(group: ViewOptionsGroup, index: number): Promise<boolean>;
}

/** Native view preferences also used by the sidebar's empty-group policy. */
export interface ViewOptionsSettingsPort {
  getSnapshot(): ViewOptionsRead | null;
  subscribe(listener: () => void): Disposer;
}

/** Authoritative membership, including sessions omitted from collapsed DOM. */
export interface SidebarSessionsPort {
  /** Durable history across all groups and filters; null while loading. */
  hasHistory(): boolean | null;
  /** Null while either catalog is still arriving; null filter keeps all history. */
  populatedGroups(filter: number | null, nested: boolean): ReadonlySet<string> | null;
  subscribe(listener: () => void): Disposer;
}

/**
 * One session's context readings, as the client session list holds them.
 *
 * The host computes all of this itself: `contextPressure` is the ring's own
 * occupancy and `contextBreakdown` its three-way composition, and both travel
 * to the browser as wire projections on the session list. The panel reads them
 * rather than recomputing them, so its header can never disagree with the ring
 * beside it.
 */
export interface ContextProjectionRead {
  /** `contextPressure.contextWindow`. */
  readonly window: number;
  /** Occupancy: `projectedTokens ?? pressureTokens`. */
  readonly used: number;
  /** `contextBreakdown.systemTokens`. */
  readonly systemTokens: number;
  /** `contextBreakdown.toolsTokens`. */
  readonly toolsTokens: number;
  /** `contextBreakdown.messageTokens`. */
  readonly messageTokens: number;
  /** This plugin's own `ccdContext` value, or null while it is not there. */
  readonly breakdown: ContextBreakdownView | null;
}

/**
 * The host's context projections, read off the client session list.
 *
 * `ctx.sessions.list` publishes every registered wire value per session
 * (`SessionListState.projectionsBySession`) and carries rows for sessions that
 * were never opened, so this is a plain snapshot read with no I/O. A build that
 * does not publish the list yields null and the ring keeps DSH's own panel.
 */
export interface ContextProjectionPort {
  /** One session's readings, or null when the list has nothing for it yet. */
  read(sessionId: string): ContextProjectionRead | null;
  /** Observe list replacements and live projection frames. */
  subscribe(listener: () => void): Disposer;
}

/** One entry of a drill-down group, as the panel draws it. */
export interface ContextDetailGroup {
  /** The group's own name, in the document's language. */
  readonly label: string;
  /** The group's total, which is the authoritative number above it. */
  readonly tokens: number;
  /** The rows, largest first. */
  readonly rows: readonly ContextEntry[];
}

/** What the context panel is drawn from. */
export interface ContextPanelSnapshot {
  readonly open: boolean;
  /** The ring trigger the panel hangs from; null before the shell renders it. */
  readonly anchor: Element | null;
  /** The whole reading, or null while the ring has no numbers for this session. */
  readonly breakdown: ContextBreakdown | null;
  /** `mcp__` tools, largest first. */
  readonly mcp: readonly ContextEntry[];
  /** Built-in tools, largest first. */
  readonly tools: readonly ContextEntry[];
  /** Retained instruction files, largest first. */
  readonly files: readonly ContextEntry[];
  /** Retained skill-catalog entries, largest first. */
  readonly skills: readonly ContextEntry[];
  /** The panel's own expansion; it lives only while the panel is open. */
  readonly expanded: boolean;
}

/**
 * The context ring's breakdown panel, as this plugin's card needs it.
 *
 * DSH opens its own 264px panel from the ring's click, and that panel is the
 * whole of its own affordance — no public face reads or drives it. So this port
 * owns the interaction instead: the driver intercepts the trigger's click
 * (DSH's handler is React-delegated at the root, so stopping the event on the
 * button keeps the host's panel from ever opening), holds the open and expanded
 * state, and publishes the host's own numbers beside this plugin's rows.
 */
export interface ContextPanelPort {
  /** The current state; the object identity changes only when the state does. */
  getSnapshot(): ContextPanelSnapshot;
  /** Observe opening, closing, expanding, and the trigger being replaced. */
  subscribe(listener: () => void): Disposer;
  /** Put the panel away; the trigger's own state follows. */
  close(): void;
  /** Flip the panel between its collapsed and expanded states. */
  toggleExpanded(): void;
}

/** One Session as the search palette lists it. */
export interface PaletteSession {
  readonly id: string;
  readonly title: string;
  /** Title of the Workspace the Session is accounted to; null when ungrouped. */
  readonly workspace: string | null;
  /** Durable activity time, milliseconds since the epoch. */
  readonly updatedAt: number;
  readonly running: boolean;
  readonly archived: boolean;
  readonly pinned: boolean;
}

/** One Workspace as the search palette lists it. */
export interface PaletteProject {
  readonly id: string;
  readonly title: string;
  readonly path: string;
  /** Sessions accounted to it, archived ones included. */
  readonly sessions: number;
}

/** A schedule's stored rule, reduced to what its label needs. */
export type PaletteScheduleRule =
  | { readonly kind: 'once'; readonly at: string }
  | { readonly kind: 'every'; readonly seconds: number }
  | { readonly kind: 'daily'; readonly time: string }
  | { readonly kind: 'weekly'; readonly time: string; readonly weekdays: readonly number[] }
  | { readonly kind: 'cron'; readonly expression: string };

/** One scheduled task from the host catalog. */
export interface PaletteSchedule {
  readonly id: string;
  readonly sessionId: string;
  readonly title: string;
  readonly prompt: string;
  readonly rule: PaletteScheduleRule;
  readonly active: boolean;
  /** Last durably delivered run, milliseconds since the epoch; null before the first. */
  readonly lastRunAt: number | null;
}

/** Everything the palette lists, as one immutable value. */
export interface SearchPaletteSnapshot {
  /** Listed Sessions: no provisional blanks and no subagent children. */
  readonly sessions: readonly PaletteSession[];
  /** Workspaces in the host's own order. */
  readonly projects: readonly PaletteProject[];
  /** Null on a build without the schedule interface, or while it cannot be read. */
  readonly schedules: readonly PaletteSchedule[] | null;
}

/** Run count read from a task's delivery history; `more` when the page was full. */
export interface PaletteScheduleRuns {
  readonly count: number;
  readonly more: boolean;
}

/**
 * The host data and navigation the search palette is drawn from.
 *
 * Every list is read from the host's own catalogs (`sessions.list`,
 * `workspaces.list`, `schedule/catalog()`) and every action goes through the
 * host's own navigation or mutation, so the palette keeps no copy of state.
 */
export interface SearchPalettePort {
  /** The current lists; the object identity changes only when a list does. */
  getSnapshot(): SearchPaletteSnapshot;
  subscribe(listener: () => void): Disposer;
  /** Re-read the schedule catalog; the palette asks on every open. */
  refreshSchedules(): void;
  scheduleRuns(id: string): Promise<PaletteScheduleRuns>;
  /** The host's message-content search; at most its own result bound. */
  searchContent(query: string, signal: AbortSignal): Promise<readonly { readonly sessionId: string; readonly snippet: string }[]>;
  openSession(id: string): void;
  /** Open the New Session page, in a Workspace and with a draft when given. */
  startSession(options?: { readonly workspaceId?: string; readonly prompt?: string }): void;
  /** Show the Scheduled tasks page and the task's own detail. */
  openSchedule(id: string): void;
  setPinned(id: string, pinned: boolean): Promise<void>;
  setArchived(id: string, archived: boolean): Promise<void>;
  /** Fork a Session and open the child. */
  fork(id: string): Promise<void>;
  copy(text: string): Promise<void>;
}

/** Opens the search palette; the sidebar row mirrors its open state. */
export interface SearchPaletteOpener {
  open(): void;
  isOpen(): boolean;
  subscribe(listener: () => void): Disposer;
}

/** Actual SDK types, never a second definition of DSH component props. */
export interface HostServices {
  readonly slots: Context['slots'];
  readonly theme: Pick<ThemeRuntime, 'overrideTokens'>;
  /**
   * The native light／dark／system preference as the configuration page sees it,
   * or null on a build whose theme service does not publish it. DSH owns the
   * value (the user-settings document owns the durable preference and
   * `prefers-color-scheme` answers for `system`), so the page reads and writes
   * it instead of holding a copy.
   */
  readonly themePreference: ThemePreferencePort | null;
  readonly workspace: Pick<UiWorkspace, 'openSession' | 'openWorkspace' | 'startSession'>;
  /**
   * Provisional New Sessions, or null on a build that does not publish the
   * session list; a null port leaves the native rows exactly as they are.
   */
  readonly blankSessions: BlankSessionsPort | null;
  readonly sidebarSessions: SidebarSessionsPort | null;
  /**
   * The host's context projections, or null on a build that does not publish
   * the session list; a null port leaves the ring's own panel in charge.
   */
  readonly contextProjections: ContextProjectionPort | null;
  /** The settings transport carrying this plugin's own configuration section. */
  readonly configForms: ConfigFormsPort;
}

/**
 * Read／write face of the theme service's preference: the same members the
 * official Appearance row uses (`getTheme`／`setTheme`／`theme/change`), so a
 * second control cannot disagree with the first one.
 */
export interface ThemePreferencePort {
  /** The persisted preference — never the resolved active theme. */
  preference(): ThemePreference;
  /** Switch the preference through the theme service's only write entry. */
  set(preference: ThemePreference): void;
  /** Observe preference, registry and OS-scheme changes; returns the releaser. */
  subscribe(listener: () => void): Disposer;
}

export interface DomPort {
  activate(): Disposer;
  mountStyles(css: string): Disposer;
}

export interface Logger {
  debug(message: string): void;
  /** `error` carries a cause when there is one; a report without one is fine. */
  error(message: string, error?: unknown): void;
}
