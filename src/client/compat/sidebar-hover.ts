import type { Disposer } from '../contracts/ports.ts';
import { hostSelectors } from './host-dom.ts';

/** Use the live host sidebar while keeping its grid track at the collapsed width. */
export function mountSidebarHover(document: Document, toggleSidebar: () => void): Disposer {
  const preview = 'data-ccd-sidebar-hover';
  const collapsed = 'data-sidebar-collapsed';
  const host = hostSelectors(document);
  const toggle = `[data-sidebar-opener], [data-sidebar-toggle], ${host.sidebarToggle}`;
  const frameSelector = host.frame;
  let frame: HTMLElement | undefined;
  let trigger: Element | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let collapsedTrack = '0px';
  let motion: Animation | undefined;

  const cancel = () => {
    clearTimeout(timer);
    trigger = undefined;
  };
  const clear = () => {
    observer.disconnect();
    motion?.cancel();
    motion = undefined;
    frame?.removeAttribute('data-ccd-sidebar-leaving');
    frame?.removeAttribute(preview);
    frame?.style.removeProperty('--ccd-sidebar-hover-columns');
    frame?.style.removeProperty('--ccd-sidebar-hover-width');
    frame = undefined;
  };
  const close = () => {
    cancel();
    const opened = frame?.isConnected && !frame.hasAttribute(collapsed);
    clear();
    if (opened) toggleSidebar();
  };
  const sync = () => {
    if (!frame) return;
    if (!frame.isConnected || frame.hasAttribute(collapsed)) {
      clear();
      return;
    }
    const columns = frame.style.gridTemplateColumns;
    const track = columns.split(' ', 1)[0]!;
    const preservedColumns = collapsedTrack + columns.slice(track.length);
    if (frame.style.getPropertyValue('--ccd-sidebar-hover-columns') !== preservedColumns) {
      frame.style.setProperty('--ccd-sidebar-hover-columns', preservedColumns);
    }
    if (frame.style.getPropertyValue('--ccd-sidebar-hover-width') !== track) {
      frame.style.setProperty('--ccd-sidebar-hover-width', track);
    }
    if (!motion && document.documentElement.hasAttribute('data-ccd-interface-motion')) {
      const column = frame.querySelector<HTMLElement>(host.sidebarColumn);
      if (column) {
        motion = column.animate([{ translate: '-12px', opacity: .15 }, { translate: '0px', opacity: 1 }],
          { duration: 175, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'both' });
        motion.onfinish = () => {
          if (frame?.hasAttribute('data-ccd-sidebar-leaving')) close();
        };
      }
    }
  };
  const observer = new MutationObserver(sync);
  const onOver = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || frame) return;
    const button = event.composedPath().find((node): node is Element => node instanceof Element && node.matches(toggle));
    const target = button?.closest<HTMLElement>(frameSelector);
    if (!button || !target?.hasAttribute(collapsed) || trigger === button) return;
    cancel();
    trigger = button;
    timer = setTimeout(() => {
      cancel();
      if (!button.isConnected || !target.hasAttribute(collapsed)) return;
      collapsedTrack = target.style.gridTemplateColumns.split(' ', 1)[0] || '0px';
      frame = target;
      frame.setAttribute(preview, '');
      observer.observe(target, { attributes: true, attributeFilter: [collapsed, 'style'] });
      toggleSidebar();
    }, 180);
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !frame || frame.hasAttribute(collapsed)) return;
    const bounds = frame.querySelector(host.sidebarColumn)?.getBoundingClientRect();
    if (!bounds) return;
    // Hit testing uses the resting edge even while the painted column moves.
    const left = frame.getBoundingClientRect().left;
    const outside = event.clientX < left || event.clientX >= left + bounds.width
      || event.clientY < bounds.top || event.clientY >= bounds.bottom;
    if (!motion) {
      if (outside) close();
    } else if (outside && !frame.hasAttribute('data-ccd-sidebar-leaving')) {
      frame.setAttribute('data-ccd-sidebar-leaving', '');
      motion.updatePlaybackRate(-1.5);
      motion.play();
    } else if (!outside && frame.hasAttribute('data-ccd-sidebar-leaving')) {
      frame.removeAttribute('data-ccd-sidebar-leaving');
      motion.updatePlaybackRate(1);
      motion.play();
    }
  };
  const onOut = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    if (trigger && (!(event.relatedTarget instanceof Node) || !trigger.contains(event.relatedTarget))) cancel();
    // Native titlebar regions may have no related target even inside the drawer.
    if (!event.relatedTarget) onMove(event);
  };
  const onClick = (event: MouseEvent) => {
    cancel();
    if (frame && !frame.hasAttribute(collapsed)
      && event.composedPath().some(node => node instanceof Element && node.matches(toggle))) {
      event.stopPropagation();
      clear();
    }
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };
  document.addEventListener('pointerover', onOver);
  document.addEventListener('pointerout', onOut);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey);
  document.defaultView?.addEventListener('blur', close);
  return () => {
    close();
    observer.disconnect();
    document.removeEventListener('pointerover', onOver);
    document.removeEventListener('pointerout', onOut);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey);
    document.defaultView?.removeEventListener('blur', close);
  };
}
