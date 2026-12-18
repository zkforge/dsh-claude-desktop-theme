import { iconMarkup, type IconName } from './icons.ts';
import { navigatePaneMenu } from './pane-menu.ts';
import type { Context } from '@deepseek-ai/cordis';
import type { Disposer, SidebarRightPort, SidebarRightTabsPort } from '../contracts/ports.ts';
import { recordsIntroduce } from './mutation-scope.ts';
import { hostSelectors } from './host-dom.ts';

interface GuideShortcut {
  readonly id: string;
  readonly keys: readonly string[];
  readonly aria?: string;
}

interface GuideEntry {
  readonly commandId?: string;
  readonly id?: string;
  readonly kind: string;
  readonly title: () => string;
}

interface SidebarTabsWithGuide extends SidebarRightTabsPort {
  guide?(): readonly GuideEntry[];
}

const MENU_ATTRIBUTE = 'data-ccd-right-add-menu';

function iconFor(kind: string): IconName {
  const key = kind.toLowerCase();
  if (key.includes('file')) return 'Folder';
  if (key.includes('term')) return 'Terminal';
  if (key.includes('browser') || key.includes('web')) return 'Globe';
  if (key.includes('change') || key.includes('diff') || key.includes('review')) return 'Changes';
  if (key.includes('forge') || key.includes('git')) return 'Branch';
  return 'Worktree';
}

/**
 * Keep tools docked, support pane layout, and list registered views under `+`.
 */
export function mountSingleRightPane(
  ctx: Context,
  document: Document,
  report: (error: unknown) => void,
): Disposer {
  const registration = ctx.inject(['sidebarRight', 'sidebarRightTabs'], scope => {
    const sidebar = (scope as Context & { sidebarRight?: SidebarRightPort }).sidebarRight;
    const tabs = (scope as Context & { sidebarRightTabs?: SidebarTabsWithGuide }).sidebarRightTabs;
    if (typeof sidebar?.dock !== 'function' || typeof sidebar.openTabs?.getSnapshot !== 'function') {
      return () => {};
    }
    const host = hostSelectors(document);
    let disposed = false;
    let menu: HTMLDivElement | null = null;
    let anchorButton: HTMLElement | null = null;

    let previousExpanded: string | null = null;
    const closeMenu = () => {
      if (menu === null) return;
      if (previousExpanded === null) anchorButton?.removeAttribute('aria-expanded');
      else anchorButton?.setAttribute('aria-expanded', previousExpanded);
      if (typeof menu.hidePopover === 'function') {
        try { menu.hidePopover(); } catch { /* Already hidden. */ }
      }
      menu.remove();
      menu = null;
      anchorButton = null;
    };

    const listEntries = (): GuideEntry[] => {
      const seen = new Set<string>();
      const out: GuideEntry[] = [];
      for (const entry of tabs?.guide?.() ?? []) {
        if (!entry.kind || seen.has(entry.kind)) continue;
        seen.add(entry.kind);
        out.push(entry);
      }
      return out;
    };

    const openMenu = (button: HTMLElement) => {
      const entries = listEntries();
      if (entries.length === 0) return false;
      if (menu !== null && anchorButton === button) {
        closeMenu();
        return true;
      }
      closeMenu();
      const card = document.createElement('div');
      card.setAttribute(MENU_ATTRIBUTE, '');
      card.setAttribute('role', 'menu');
      card.setAttribute('aria-label', button.getAttribute('aria-label') ?? '+');
      card.setAttribute('popover', 'manual');
      const shortcuts = ctx.get?.('shortcuts' as never) as { catalog?: { getSnapshot(): readonly GuideShortcut[] } } | undefined;
      const bindings = shortcuts?.catalog?.getSnapshot() ?? [];
      for (const entry of entries) {
        const item = document.createElement('button');
        item.type = 'button';
        item.setAttribute('role', 'menuitem');
        item.setAttribute('data-ccd-right-add-kind', entry.kind);
        const glyph = document.createElement('span');
        glyph.setAttribute('data-ccd-right-add-icon', '');
        glyph.setAttribute('aria-hidden', 'true');
        glyph.innerHTML = iconMarkup(iconFor(entry.kind));
        const label = document.createElement('span');
        label.setAttribute('data-ccd-right-add-label', '');
        label.textContent = entry.title();
        item.append(glyph, label);
        const shortcut = bindings.find(binding => binding.id === entry.commandId);
        if (shortcut?.keys.length) {
          const hint = document.createElement('kbd');
          hint.textContent = shortcut.keys.join(' ');
          hint.setAttribute('aria-hidden', 'true');
          if (shortcut.aria) item.setAttribute('aria-keyshortcuts', shortcut.aria);
          item.append(hint);
        }
        item.addEventListener('click', event => {
          event.stopPropagation();
          closeMenu();
          try {
            const paneId = button.dataset.dockkitAddTab || button.closest<HTMLElement>('[data-dockkit-pane]')?.dataset.dockkitPane;
            sidebar.openTab(entry.kind, paneId ? { paneId } : undefined);
          } catch (error) {
            report(error);
          }
        });
        card.append(item);
      }
      document.body.append(card);
      if (typeof card.showPopover === 'function') {
        try { card.showPopover(); } catch { /* Fall back to fixed stacking. */ }
      }
      const rect = button.getBoundingClientRect();
      const width = card.offsetWidth || 200;
      const height = card.offsetHeight || 200;
      const vw = document.defaultView?.innerWidth ?? 1280;
      const vh = document.defaultView?.innerHeight ?? 800;
      const left = Math.max(8, Math.min(rect.left, vw - width - 8));
      const top = rect.bottom + 6 + height <= vh - 8
        ? rect.bottom + 6
        : Math.max(8, rect.top - height - 6);
      card.style.left = `${Math.round(left)}px`;
      card.style.top = `${Math.round(top)}px`;
      previousExpanded = button.getAttribute('aria-expanded');
      button.setAttribute('aria-expanded', 'true');
      menu = card;
      anchorButton = button;
      card.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
      return true;
    };

    const onClick = (event: MouseEvent) => {
      if (disposed) return;
      const target = event.target as Element | null;
      const addButton = target?.closest<HTMLElement>('[data-sidebar-right-panel] [data-dockkit-add-tab]');
      if (!addButton) return;
      if (openMenu(addButton)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (menu === null) return;
      const target = event.target as Node | null;
      if (target !== null && (menu.contains(target) || anchorButton?.contains(target))) return;
      closeMenu();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (menu === null) return;
      if (event.key === 'Tab') {
        const button = anchorButton;
        closeMenu();
        button?.focus();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const button = anchorButton;
        closeMenu();
        button?.focus();
        return;
      }
      navigatePaneMenu(menu, event);
    };

    const dockFloats = () => {
      if (disposed) return;
      try {
        const panel = [...document.querySelectorAll<HTMLElement>(host.rightbarPanel)]
          .find(node => node.closest('[hidden], [aria-hidden="true"]') === null);
        const session = panel?.closest(host.rightbarSession)?.getAttribute('data-sidebar-right-session');
        if (!panel || !session) return;
        const records = sidebar.openTabs.getSnapshot().filter(tab => tab.sessionId === session);
        const files = new Set(records.filter(tab => tab.kind === 'files').map(tab => tab.tabId));
        for (const node of panel.querySelectorAll<HTMLElement>('[data-dockkit-tab]')) {
          node.toggleAttribute('data-ccd-files-tab-kind', files.has(node.dataset.dockkitTab ?? ''));
        }
        const tabIds = new Set(records.map(tab => tab.tabId));
        for (const node of panel.querySelectorAll<HTMLElement>('[data-dockkit-float]')) {
          const paneId = node.dataset.dockkitFloat;
          if (paneId && tabIds.has(node.dataset.dockkitContent ?? '')) sidebar.dock?.(paneId);
        }
      } catch (error) {
        report(error);
      }
    };

    const observer = new MutationObserver(records => {
      if (anchorButton && (!anchorButton.isConnected || anchorButton.closest('[hidden], [aria-hidden="true"]')
        || !anchorButton.closest('[data-sidebar-right-open]'))) closeMenu();
      if (records.some(record => record.type === 'attributes' && (record.target as Element).closest(host.rightbarSession))
        || recordsIntroduce(records, '[data-dockkit-tab], [data-dockkit-float]')) dockFloats();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'data-sidebar-right-open', 'data-dockkit-tab', 'data-dockkit-float', 'data-sidebar-right-session'] });
    const unsubscribe = sidebar.openTabs.subscribe?.(dockFloats) ?? (() => {});
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', closeMenu);
    window.addEventListener('resize', closeMenu);
    dockFloats();
    return () => {
      disposed = true;
      closeMenu();
      unsubscribe();
      observer.disconnect();
      document.querySelectorAll('[data-ccd-files-tab-kind]').forEach(node => node.removeAttribute('data-ccd-files-tab-kind'));
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', closeMenu);
      window.removeEventListener('resize', closeMenu);
    };
  });
  return () => { void registration.dispose(); };
}
