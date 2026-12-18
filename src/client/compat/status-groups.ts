import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-api-session-controller/client';
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client';
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client';
import type { Disposer } from '../contracts/ports.ts';
import { hostSelectors } from './host-dom.ts';
import { recordsIntroduce, recordsTouch } from './mutation-scope.ts';
import { peek } from './service-lookup.ts';

export type SessionGroup = 'input' | 'working' | 'ended';
export interface SessionStatus {
  readonly running?: boolean;
  readonly pendingInteraction?: { readonly kind: string };
}
interface StatusStore {
  getSnapshot(): ReadonlyMap<string, SessionStatus>;
  subscribe(listener: () => void): Disposer;
}
/** Pending interaction takes precedence over live work, as in DSH's own rows. */
export function sessionGroup(status: SessionStatus | undefined, running: boolean): SessionGroup {
  if (status?.pendingInteraction) return 'input';
  return (status?.running ?? running) ? 'working' : 'ended';
}
type SidebarGroup = 'pinned' | SessionGroup;
const GROUPS = ['pinned', 'input', 'working', 'ended'] as const;
const COLLAPSED_KEY = 'ccd-status-collapsed';

/** Collapsed sections are a per-window view preference; storage may be absent. */
function readCollapsed(storage: Storage | undefined): Set<SidebarGroup> {
  try {
    const value: unknown = JSON.parse(storage?.getItem(COLLAPSED_KEY) ?? '[]');
    return new Set(Array.isArray(value)
      ? GROUPS.filter(group => value.includes(group)) : []);
  } catch { return new Set(); }
}

/**
 * Present the host's flat rows in status sections. React-owned rows never leave
 * their parents: flex order and reading-flow supply visual and accessible order.
 * Native selection, hover cards, menus and rename handlers remain on those rows.
 * uiSession.sessionStatus is the root observable provided by ui-session in the
 * pinned app.asar; it does not acquire or activate any listed Session.
 */
export function mountStatusGroups(document: Document, ctx: Context,
  report: (error: unknown) => void): Disposer {
  // 0.3 dropped `uiSession.sessionStatus`; the lookup stays optional so a host
  // without that observable keeps the rows ungrouped instead of throwing.
  const status = peek<{ readonly sessionStatus?: StatusStore }>(ctx, 'uiSession')?.sessionStatus;
  if (!ctx.sessions?.list) return () => {};
  const workspaces = ctx.workspaces?.list;
  const host = hostSelectors(document);
  const win = document.defaultView!;
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const owned = new Set<HTMLElement>();
  const saved = new Map<HTMLElement, Map<string, string | null>>();
  const animations = new Map<HTMLElement, Animation>();
  const orders = new Map<HTMLElement, { value: string; priority: string }>();
  const storage = (() => { try { return win.localStorage; } catch { return undefined; } })();
  const collapsed = readCollapsed(storage);
  let list: HTMLElement | null = null;
  let queued = false;
  let disposed = false;
  const stopAnimations = () => {
    for (const animation of animations.values()) animation.cancel();
    animations.clear();
  };
  const restoreNode = (node: HTMLElement, values: Map<string, string | null>) => {
    for (const [key, value] of values) {
      if (value === null) node.removeAttribute(key); else node.setAttribute(key, value);
    }
    const original = orders.get(node);
    if (original?.value) node.style.setProperty('--ccd-status-order', original.value, original.priority);
    else if (original) node.style.removeProperty('--ccd-status-order');
    orders.delete(node);
  };
  const remember = (node: HTMLElement, key: string, value: string | null) => {
    let values = saved.get(node);
    if (!values) { values = new Map(); saved.set(node, values); }
    if (!values.has(key)) values.set(key, node.getAttribute(key));
    if (value === null) node.removeAttribute(key);
    else if (node.getAttribute(key) !== value) node.setAttribute(key, value);
  };
  const restore = () => {
    stopAnimations();
    for (const node of owned) node.remove();
    owned.clear();
    for (const [node, values] of saved) restoreNode(node, values);
    saved.clear();
    list = null;
  };
  const observer = new MutationObserver(records => {
    /* The reordered rows all live in the flat list. A streaming transcript, a
       right-pane drag or the account menu cannot change a status or an order,
       so those batches end here rather than in a document-wide walk. */
    if (list !== null && list.isConnected && !recordsTouch(records, list) && !recordsIntroduce(records, host.browserFlatList)) return;
    schedule();
  });
  const observe = () => observer.observe(document.documentElement, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['class', 'lang', 'data-row-key', 'data-state', 'data-ccd-blank-session'],
  });
  /**
   * The subagent index, rebuilt only when the catalog publishes.
   *
   * `Object.values(catalog.byId)` over every Session is the widest walk in this
   * module, and it is a fact about the catalog: a native row changing state
   * cannot move a child to another parent.
   */
  let childrenDirty = true;
  type Catalog = ReturnType<typeof ctx.sessions.list.getSnapshot>;
  type Child = Catalog['byId'][keyof Catalog['byId']];
  let childrenByParent = new Map<string, Child[]>();
  const readChildren = (catalog: Catalog) => {
    if (!childrenDirty) return childrenByParent;
    childrenByParent = new Map();
    for (const child of Object.values(catalog.byId)) {
      if (child.origin !== 'subagent' || !child.parentId) continue;
      const children = childrenByParent.get(child.parentId) ?? [];
      children.push(child); childrenByParent.set(child.parentId, children);
    }
    childrenDirty = false;
    return childrenByParent;
  };
  const sync = () => {
    queued = false;
    if (disposed) return;
    observer.disconnect();
    try {
      // Search has its own result list; group only the verified flat view.
      const next = document.querySelector<HTMLElement>(host.browserFlatList);
      if (next !== list) restore();
      if (!next) return;
      list = next;
      // Cleanup must also run when the plan below is unchanged. React can
      // replace a wrapper or remove plugin decorations without changing rows.
      for (const [node, values] of saved) if (!node.isConnected || !list.contains(node)) {
        restoreNode(node, values); saved.delete(node);
      }
      for (const [node, animation] of animations) if (!node.isConnected || !list.contains(node)) {
        animation.cancel(); animations.delete(node);
      }
      for (const node of owned) if (!node.isConnected || !list.contains(node)) {
        node.remove(); owned.delete(node);
      }
      const catalog = ctx.sessions.list.getSnapshot();
      const statuses = status?.getSnapshot();
      const pinned = new Set<string>(workspaces?.getSnapshot().pinnedSessionIds);
      const childrenOf = readChildren(catalog);
      const zh = document.documentElement.lang.toLowerCase().startsWith('zh');
      const labels = zh ? ['已置顶', '需要输入', '处理中', '空闲'] : ['Pinned', 'Needs input', 'Working', 'Idle'];
      const rows = [...list.querySelectorAll<HTMLElement>('[data-row-key^="session:"]')]
        .filter(row => !row.hasAttribute('data-ccd-blank-session'));
      /* Plan every row before touching the document. The plan is a pure
         function of the catalogs and the rows, so a pass that changes nothing
         can stop here: no inline style, no layout read, no animation — which
         is what a native row's own status flip or a wrapper's class change
         costs on a long list. */
      const plan = rows.map(row => {
        const id = row.dataset.rowKey!.slice(8);
        const summary = catalog.byId[id as keyof typeof catalog.byId];
        const children = childrenOf.get(id) ?? [];
        const runningChild = children.some(child => statuses?.get(child.id)?.running ?? child.running);
        // Builds without the root sessionStatus source still render StateDot.
        // Read the native row's StateDot in that case; it already combines
        // pending input and running subagents without activating a Session.
        const ownStatus = statuses ? statuses.get(id) : {
          ...(row.querySelector(host.sessionNeedsInput)
            ? { pendingInteraction: { kind: 'native' } } : {}),
          running: !!row.querySelector(host.sessionWorking) || summary?.running,
        };
        const activity = sessionGroup({ ...ownStatus,
          running: (ownStatus?.running ?? summary?.running ?? false) || runningChild,
        }, false);
        const group: SidebarGroup = pinned.has(id) ? 'pinned' : activity;
        // A folded section still shows the Session the main panel is on.
        const hidden = collapsed.has(group) && !row.matches(host.sessionRowSelected);
        return { row, id, group, activity, children, hidden };
      });
      const counts = [0, 0, 0, 0];
      const stride = (rows.length + 1) * 2;
      const orderedRows = plan.map(entry => {
        const index = GROUPS.indexOf(entry.group);
        return { ...entry, order: index * stride + (++counts[index]!) * 2 };
      });
      const hiddenHeadings = counts.map(count => count === 0);
      const boxes = new Map<string, HTMLElement>();
      for (const node of owned) {
        const key = node.dataset.ccdStatusOwned;
        if (key !== undefined) boxes.set(key, node);
      }
      /* What this pass wants the document to say, compared with what it says
         now. The comparison itself is free of layout and of writes. */
      const signatures = new Map<string, string>();
      for (const { id, activity, children } of plan) {
        if (activity === 'working' && children.length > 0) {
          signatures.set(`children:${id}`, JSON.stringify(children.map(child => [child.id, child.displayTitle, child.running])));
        }
      }
      let changed = false;
      for (const { row, group, order, hidden } of orderedRows) {
        if (row.dataset.ccdStatusOrder !== String(order)
          || row.dataset.ccdStatusGroup !== group
          || row.style.getPropertyValue('--ccd-status-order') !== String(order)
          || row.getAttribute('tabindex') !== '0'
          || row.hasAttribute('data-ccd-status-hidden') !== hidden) { changed = true; break; }
        for (let parent = row.parentElement; parent && parent !== list; parent = parent.parentElement) {
          if (!parent.hasAttribute('data-ccd-status-wrapper')) { changed = true; break; }
        }
        if (changed) break;
      }
      if (!changed) {
        for (const [key, signature] of signatures) {
          if (boxes.get(key)?.dataset.signature !== signature) { changed = true; break; }
        }
      }
      if (!changed) {
        for (const [index, group] of GROUPS.entries()) {
          const heading = boxes.get(group);
          if (heading === undefined || heading.textContent !== labels[index]
            || heading.hasAttribute('hidden') !== hiddenHeadings[index]
            || heading.getAttribute('aria-expanded') !== String(!collapsed.has(group))) { changed = true; break; }
        }
      }
      if (!changed) {
        const live = new Set([...signatures.keys()]);
        for (const key of boxes.keys()) if (key.startsWith('children:') && !live.has(key)) { changed = true; break; }
      }
      if (!changed) return;
      /* A row that moved is the only reason to read layout. The previous rects
         are taken now, after the decision, so an unchanged pass never asks the
         engine to flush. */
      const animateLayout = !motion.matches && !document.hidden;
      const before = animateLayout ? new Map(rows.map(row => [row, row.getBoundingClientRect()])) : null;
      let layoutChanged = false;
      remember(list, 'data-ccd-status-list', '');
      const ordered: HTMLElement[] = [];
      for (const { row, id, group, activity, order, children, hidden } of orderedRows) {
        if (row.dataset.ccdStatusOrder !== String(order)) layoutChanged = true;
        remember(row, 'data-ccd-status-order', String(order));
        remember(row, 'data-ccd-status-group', group);
        // The HoverCard wrapper may be display:contents already. Mark only the
        // ancestor chain of this row, never a menu portal or React's root.
        for (let parent = row.parentElement; parent && parent !== list; parent = parent.parentElement) {
          remember(parent, 'data-ccd-status-wrapper', '');
        }
        if (!orders.has(row)) orders.set(row, {
          value: row.style.getPropertyValue('--ccd-status-order'),
          priority: row.style.getPropertyPriority('--ccd-status-order'),
        });
        if (row.style.getPropertyValue('--ccd-status-order') !== String(order)) {
          row.style.setProperty('--ccd-status-order', String(order));
        }
        remember(row, 'tabindex', '0');
        if (row.hasAttribute('data-ccd-status-hidden') !== hidden) layoutChanged = true;
        remember(row, 'data-ccd-status-hidden', hidden ? '' : null);
        ordered.push(row);
        const childKey = `children:${id}`;
        let childBox = boxes.get(childKey);
        if (activity === 'working' && children.length) {
          if (!childBox) {
            layoutChanged = true;
            childBox = document.createElement('div');
            childBox.className = 'ccd-status-children';
            childBox.dataset.ccdStatusOwned = childKey;
            childBox.setAttribute('role', 'group');
            owned.add(childBox); list.append(childBox);
          }
          if (childBox.style.order !== String(order + 1)) childBox.style.order = String(order + 1);
          if (childBox.hasAttribute('hidden') !== hidden) {
            if (hidden) childBox.setAttribute('hidden', ''); else childBox.removeAttribute('hidden');
          }
          const childLabel = zh ? '子任务' : 'Subagents';
          if (childBox.getAttribute('aria-label') !== childLabel) childBox.setAttribute('aria-label', childLabel);
          const signature = signatures.get(childKey)!;
          if (childBox.dataset.signature !== signature) {
            layoutChanged = true;
            childBox.dataset.signature = signature;
            childBox.replaceChildren(...children.map(child => {
              const button = document.createElement('button');
              button.type = 'button'; button.textContent = child.displayTitle;
              button.title = child.displayTitle;
              button.addEventListener('click', () => ctx.uiWorkspace.openSession(child.id));
              return button;
            }));
          }
        } else if (childBox) { layoutChanged = true; owned.delete(childBox); childBox.remove(); }
      }
      for (const [index, group] of GROUPS.entries()) {
        let heading = boxes.get(group);
        if (!heading) {
          layoutChanged = true;
          heading = document.createElement('button');
          heading.className = 'ccd-status-heading'; heading.dataset.ccdStatusOwned = group;
          heading.setAttribute('type', 'button');
          owned.add(heading); list.append(heading);
        }
        if (heading.style.order !== String(index * stride)) heading.style.order = String(index * stride);
        if (heading.textContent !== labels[index]) heading.textContent = labels[index]!;
        if (heading.hasAttribute('hidden') !== hiddenHeadings[index]) {
          layoutChanged = true;
          if (hiddenHeadings[index]) heading.setAttribute('hidden', ''); else heading.removeAttribute('hidden');
        }
        const expanded = String(!collapsed.has(group));
        if (heading.getAttribute('aria-expanded') !== expanded) heading.setAttribute('aria-expanded', expanded);
      }
      const liveIds = new Set(rows.map(row => `children:${row.dataset.rowKey!.slice(8)}`));
      for (const node of owned) if (node.dataset.ccdStatusOwned?.startsWith('children:')
        && !liveIds.has(node.dataset.ccdStatusOwned)) { layoutChanged = true; node.remove(); owned.delete(node); }
      if (layoutChanged) {
        stopAnimations();
      }
      if (layoutChanged && before !== null) for (const row of ordered) {
        const previous = before.get(row)!;
        const rect = row.getBoundingClientRect();
        const dy = previous.top - rect.top;
        if (!dy || !previous.height || typeof row.animate !== 'function') continue;
        const animation = row.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }],
          { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
        animations.set(row, animation);
        animation.onfinish = () => { if (animations.get(row) === animation) animations.delete(row); };
      }
    } catch (error) { restore(); report(error); }
    finally { if (!disposed) observe(); }
  };
  function schedule() {
    if (queued || disposed) return;
    queued = true; queueMicrotask(sync);
  }
  // Status order must also be the keyboard order on Chromium versions without
  // reading-flow. Enter/Space forward the native row's own click.
  const keydown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (!list?.contains(target) || !target.matches('[data-ccd-status-order]')) return;
    const rows = [...list.querySelectorAll<HTMLElement>('[data-ccd-status-order]')]
      .filter(row => !row.hasAttribute('data-ccd-status-hidden'))
      .sort((a, b) => Number(a.dataset.ccdStatusOrder) - Number(b.dataset.ccdStatusOrder));
    const index = rows.indexOf(target);
    let next: HTMLElement | undefined;
    if (event.key === 'ArrowDown') next = rows[(index + 1) % rows.length];
    if (event.key === 'ArrowUp') next = rows[(index - 1 + rows.length) % rows.length];
    if (event.key === 'Home') next = rows[0];
    if (event.key === 'End') next = rows.at(-1);
    if (next) { event.preventDefault(); next.focus(); }
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); target.click(); }
  };
  // Headings are plugin-owned buttons; one delegated listener survives their
  // re-creation and leaves nothing on the nodes when the view is restored.
  const toggle = (event: MouseEvent) => {
    const heading = (event.target as Element | null)?.closest?.<HTMLElement>('.ccd-status-heading');
    const group = heading?.dataset.ccdStatusOwned as SidebarGroup | undefined;
    if (!heading || !owned.has(heading) || !group || !GROUPS.includes(group)) return;
    if (!collapsed.delete(group)) collapsed.add(group);
    try { storage?.setItem(COLLAPSED_KEY, JSON.stringify([...collapsed])); } catch { /* view-only */ }
    schedule();
  };
  const offStatus = status?.subscribe(schedule);
  const offPins = workspaces?.subscribe(schedule);
  /* The catalog is what the subagent index is built from, so its publish is
     what invalidates it. */
  const offList = ctx.sessions.list.subscribe(() => { childrenDirty = true; schedule(); });
  document.addEventListener('keydown', keydown);
  document.addEventListener('click', toggle);
  document.addEventListener('visibilitychange', stopAnimations);
  motion.addEventListener?.('change', stopAnimations);
  observe(); sync();
  return () => {
    disposed = true; observer.disconnect(); offList(); offStatus?.(); offPins?.();
    document.removeEventListener('keydown', keydown);
    document.removeEventListener('click', toggle);
    document.removeEventListener('visibilitychange', stopAnimations);
    motion.removeEventListener?.('change', stopAnimations);
    restore();
  };
}
