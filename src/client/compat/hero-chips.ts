import type { Disposer } from '../contracts/ports.ts';
import { hostSelectors } from './host-dom.ts';
import { recordsInTranscript } from './mutation-scope.ts';

/** Measured hero row width, also reserved in the Composer tools group. */
export const HERO_CHIP_WIDTH_PROPERTY = '--ccd-workspace-seat';

/** Set on the hero composer stack when narrow columns move hero chips to a second row. */
export const HERO_STACKED_ATTRIBUTE = 'data-ccd-hero-stacked';

/** Minimum readable width reserved for the model/effort control before stacking. */
const MIN_MODEL_WIDTH = 96;
/** Hysteresis band preventing inline/stacked oscillation around the threshold. */
const STACK_HYSTERESIS = 16;
/** Inline margin-inline-start applied to the permission chip after the hero row. */
const INLINE_PERMISSION_GAP = 6;

/** Collect the visible flex items inside the hero workspace row, unwrapping display:contents slots. */
function heroFlexItems(container: Element): HTMLElement[] {
  const items: HTMLElement[] = [];
  const collect = (parent: Element): void => {
    for (const child of Array.from(parent.children)) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.hasAttribute('data-slot') || getComputedStyle(child).display === 'contents') collect(child);
      else items.push(child);
    }
  };
  collect(container);
  return items;
}

/**
 * Measure the complete workspace/preset row, whose chips size to their content.
 * Reserve that width plus one gap in the tools group to separate the permission
 * button. When a narrow column cannot fit the hero row beside permission, model
 * and context controls without collision, stack the hero row onto its own line.
 * Observe label, font and viewport-driven size changes.
 */
export function mountHeroChips(document: Document, report: (error: unknown) => void): Disposer {
  const host = hostSelectors(document);
  /** Composer stack the measured width and stacked state are published on. */
  let stack: HTMLElement | null = null;
  /** The complete row, independent of the tools group's reserved padding. */
  let seat: HTMLElement | null = null;
  /** Control row whose available width decides whether the hero row fits inline. */
  let composerRow: HTMLElement | null = null;
  let sizes: ResizeObserver | undefined;
  let mutations: MutationObserver | undefined;

  /** Re-observe only when the seat or control row changes. */
  const observeTargets = (): void => {
    sizes?.disconnect();
    if (seat !== null) sizes?.observe(seat);
    if (composerRow !== null) sizes?.observe(composerRow);
  };

  /** Single-line width the hero row would occupy inline, invariant across stacked/inline states. */
  const inlineSeatWidth = (stacked: boolean, rowWidth: number): number => {
    if (seat === null) return 0;
    if (!stacked) return seat.getBoundingClientRect().width;
    const containerWidth = stack?.closest?.<HTMLElement>(host.conversationRoot)?.getBoundingClientRect().width ?? rowWidth;
    const workspaceCap = Math.max(100, Math.min(240, containerWidth * 0.24));
    const gap = parseFloat(getComputedStyle(seat).columnGap) || 2;
    let total = 0;
    let count = 0;
    for (const item of heroFlexItems(seat)) {
      const width = item.getBoundingClientRect().width;
      if (width <= 0) continue;
      total += item.matches(host.heroWorkspaceChip) ? Math.min(width, workspaceCap) : width;
      count += 1;
    }
    return count > 0 ? total + gap * (count - 1) : 0;
  };

  /** Decide whether the hero row must stack below the control row. */
  const syncStacked = (seatWidth: number): boolean => {
    if (stack === null || composerRow === null || !composerRow.isConnected
      || typeof stack.setAttribute !== 'function' || typeof getComputedStyle !== 'function') {
      return false;
    }
    const rowRect = composerRow.getBoundingClientRect();
    if (rowRect.width <= 0) return false;
    const rowStyle = getComputedStyle(composerRow);
    const available = rowRect.width - (parseFloat(rowStyle.paddingLeft) || 0) - (parseFloat(rowStyle.paddingRight) || 0);
    const stacked = stack.hasAttribute(HERO_STACKED_ATTRIBUTE);
    const inlineWidth = stacked ? inlineSeatWidth(true, rowRect.width) : seatWidth;
    if (inlineWidth <= 0) return stacked;
    const heroGap = parseFloat(getComputedStyle(stack).getPropertyValue('--ccd-hero-control-gap')) || 2;
    const tools = composerRow.querySelector<HTMLElement>(host.composerTools);
    let toolsContent = 0;
    if (tools !== null) {
      const toolsStyle = getComputedStyle(tools);
      toolsContent = Math.max(
        0,
        tools.getBoundingClientRect().width
          - (parseFloat(toolsStyle.paddingLeft) || 0)
          - (parseFloat(toolsStyle.paddingRight) || 0),
      );
      if (stacked && tools.querySelector(host.permissionSelectTrigger) !== null) {
        toolsContent += INLINE_PERMISSION_GAP;
      }
    }
    const trailing = composerRow.querySelector<HTMLElement>(host.composerTrailing);
    const hasModel = trailing !== null && trailing.querySelector(host.modelSelectTrigger) !== null;
    const dock = stack.querySelector<HTMLElement>(host.composerDock);
    const dockVisible = dock !== null && getComputedStyle(dock).display !== 'none';
    const rowGap = parseFloat(rowStyle.columnGap) || 6;
    const trailingMargin = trailing === null ? 0 : parseFloat(getComputedStyle(trailing).marginRight) || 0;
    const dockWidth = dockVisible ? dock.getBoundingClientRect().width : 0;
    const statsOn = document.documentElement?.getAttribute?.('data-ccd-composer-stats') === 'on';
    const dockReserve = dockVisible
      ? (statsOn && dockWidth > 32 ? dockWidth + rowGap + trailingMargin : Math.max(dockWidth + rowGap, trailingMargin))
      : trailingMargin;
    const needed = inlineWidth + heroGap + toolsContent
      + (hasModel ? rowGap + MIN_MODEL_WIDTH : 0)
      + dockReserve;
    const shouldStack = stacked ? available < needed + STACK_HYSTERESIS : available < needed;
    if (shouldStack !== stacked) {
      if (shouldStack) stack.setAttribute(HERO_STACKED_ATTRIBUTE, '');
      else stack.removeAttribute(HERO_STACKED_ATTRIBUTE);
    }
    return shouldStack;
  };

  /** Republish the seat's width, rounded to the px the stylesheet consumes. */
  const measure = (): void => {
    if (stack === null || seat === null || !seat.isConnected) return;
    const stacked = typeof stack.hasAttribute === 'function' && stack.hasAttribute(HERO_STACKED_ATTRIBUTE);
    const width = stacked ? 0 : seat.getBoundingClientRect().width;
    /* A seat the host has not laid out yet (a hidden row, a collapsing session)
       measures zero and would cap both chips to nothing. */
    if (!stacked && width <= 0) return;
    const nowStacked = syncStacked(width);
    const published = nowStacked ? 0 : seat.getBoundingClientRect().width;
    if (nowStacked || published <= 0) return;
    const value = `${Math.round(published)}px`;
    if (stack.style.getPropertyValue(HERO_CHIP_WIDTH_PROPERTY) !== value) {
      stack.style.setProperty(HERO_CHIP_WIDTH_PROPERTY, value);
    }
  };

  /** Re-bind the seat React owns and read its current width. */
  const sync = (): void => {
    const row = document.querySelector<HTMLElement>(host.heroWorkspaceRow);
    const nextStack = row?.closest<HTMLElement>(host.composerStack) ?? null;
    if (nextStack !== stack) {
      stack?.style.removeProperty(HERO_CHIP_WIDTH_PROPERTY);
      stack?.removeAttribute?.(HERO_STACKED_ATTRIBUTE);
      stack = nextStack;
    }
    const nextSeat = row;
    const nextComposerRow = stack?.querySelector?.<HTMLElement>(host.composerRow) ?? null;
    if (nextSeat !== seat || nextComposerRow !== composerRow) {
      seat = nextSeat;
      composerRow = nextComposerRow;
      observeTargets();
    }
    measure();
  };

  const release = (): void => {
    stack?.style.removeProperty(HERO_CHIP_WIDTH_PROPERTY);
    stack?.removeAttribute?.(HERO_STACKED_ATTRIBUTE);
  };

  try {
    sizes = new ResizeObserver(() => { measure(); });
    mutations = new MutationObserver(records => { if (!recordsInTranscript(records)) sync(); });
    mutations.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    sync();
  } catch (error) {
    sizes?.disconnect();
    mutations?.disconnect();
    release();
    report(error);
    return () => {};
  }

  return () => {
    sizes?.disconnect();
    mutations?.disconnect();
    release();
    stack = null;
    seat = null;
    composerRow = null;
  };
}
