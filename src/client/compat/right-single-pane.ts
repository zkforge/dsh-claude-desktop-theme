import type { Context } from '@deepseek-ai/cordis';
import type { Disposer, SidebarRightPort, SidebarRightTabsPort } from '../contracts/ports.ts';
import { recordsIntroduce } from './mutation-scope.ts';
import { hostSelectors } from './host-dom.ts';

interface GuideEntry {
  readonly id?: string;
  readonly kind: string;
  readonly title: () => string;
}

interface SidebarTabsWithGuide extends SidebarRightTabsPort {
  guide?(): readonly GuideEntry[];
}

const MENU_ATTRIBUTE = 'data-ccd-right-add-menu';

const ICON_SVG: Record<string, string> = {
  files: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.6l1.4 1.5h5A1.5 1.5 0 0 1 14 6v5.5A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5z"/></svg>',
  terminal: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.2 4.8 3.2 3.2-3.2 3.2M8.2 11.4h4.6"/></svg>',
  browser: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M2.2 8h11.6M8 2a9 9 0 0 1 0 12M8 2a9 9 0 0 0 0 12"/></svg>',
  changes: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.4"/><path d="M8 5.1v3.2M6.4 6.7h3.2M6.4 10.6h3.2"/></svg>',
  review: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.4"/><path d="M8 5.1v3.2M6.4 6.7h3.2M6.4 10.6h3.2"/></svg>',
  forge: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="4.2" r="1.6"/><circle cx="11" cy="4.2" r="1.6"/><circle cx="5" cy="11.8" r="1.6"/><path d="M5 5.8v4.4M11 5.8c0 2.6-2 3.2-6 3.2"/></svg>',
};
const DEFAULT_ICON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 13 5v6l-5 2.8L3 11V5z"/><path d="m3 5 5 2.8L13 5M8 7.8v6"/></svg>';

function iconFor(kind: string): string {
  const key = kind.toLowerCase();
  if (ICON_SVG[key] !== undefined) return ICON_SVG[key];
  if (key.includes('file')) return ICON_SVG.files!;
  if (key.includes('term')) return ICON_SVG.terminal!;
  if (key.includes('browser') || key.includes('web')) return ICON_SVG.browser!;
  if (key.includes('change') || key.includes('diff') || key.includes('review')) return ICON_SVG.changes!;
  if (key.includes('forge') || key.includes('git')) return ICON_SVG.forge!;
  return DEFAULT_ICON;
}

/**
 * Keep the right sidebar as a single docked, tabbed card and turn the strip's
 * `+` button into a popover picker for registered right-panel views.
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

    const closeMenu = () => {
      if (menu === null) return;
      anchorButton?.removeAttribute('aria-expanded');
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
      card.setAttribute('popover', 'manual');
      for (const entry of entries) {
        const item = document.createElement('button');
        item.type = 'button';
        item.setAttribute('role', 'menuitem');
        item.setAttribute('data-ccd-right-add-kind', entry.kind);
        const glyph = document.createElement('span');
        glyph.setAttribute('data-ccd-right-add-icon', '');
        glyph.innerHTML = iconFor(entry.kind);
        const label = document.createElement('span');
        label.setAttribute('data-ccd-right-add-label', '');
        label.textContent = entry.title();
        item.append(glyph, label);
        item.addEventListener('click', event => {
          event.stopPropagation();
          closeMenu();
          try {
            sidebar.openTab(entry.kind);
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
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const button = anchorButton;
        closeMenu();
        button?.focus();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
      const items = [...menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
      if (items.length === 0) return;
      event.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0
        : event.key === 'End' ? items.length - 1
          : event.key === 'ArrowDown' ? (index + 1) % items.length
            : (index <= 0 ? items.length - 1 : index - 1);
      items[next]?.focus();
    };

    const dockFloats = () => {
      if (disposed) return;
      try {
        const panel = [...document.querySelectorAll<HTMLElement>(host.rightbarPanel)]
          .find(node => node.closest('[hidden]') === null);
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
      if (records.some(record => record.type === 'attributes' && (record.target as Element).closest(host.rightbarSession))
        || recordsIntroduce(records, '[data-dockkit-tab], [data-dockkit-float]')) dockFloats();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['hidden', 'data-dockkit-tab', 'data-dockkit-float', 'data-sidebar-right-session'] });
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
