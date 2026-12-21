import type { Disposer } from '../contracts/ports.ts';
import { hostSelectors } from './host-dom.ts';
import { recordsInTranscript } from './mutation-scope.ts';

export function mountComposerStatusOrder(
  document: Document, report: (error: unknown) => void,
): Disposer {
  const host = hostSelectors(document);
  const html = document.documentElement;
  const tooltips = new Set<Element>();
  let meter: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
    html.removeAttribute('data-ccd-context-hint-ready');
  };
  const delay = (event: Event) => {
    if (event.type === 'focus' && !meter?.matches(':focus-visible')) return;
    cancel();
    if (meter?.getAttribute('aria-expanded') === 'true') return;
    timer = setTimeout(() => html.setAttribute('data-ccd-context-hint-ready', ''), 500);
  };
  // Capture click before the custom panel stops React's delegated onClick.
  // A fresh pointer entry or keyboard focus is required to start another timer.
  const events = ['pointerenter', 'focus', 'pointerleave', 'blur', 'pointerdown', 'click'] as const;
  const changeMeter = (next: HTMLElement | null) => {
    cancel();
    for (const event of events) {
      const handle = event === 'pointerenter' || event === 'focus' ? delay : cancel;
      meter?.removeEventListener(event, handle, event === 'click');
      next?.addEventListener(event, handle, event === 'click');
    }
    meter = next;
  };

  const sync = () => {
    const next = document.querySelector<HTMLElement>(host.contextMeterTrigger);
    if (next !== meter) changeMeter(next);
    const label = meter?.getAttribute('aria-label');
    // DSH portals the bubble to body without an owner id. Its text is the
    // same localized string as the button label, also while a click is pending.
    for (const tooltip of tooltips) if (!tooltip.isConnected) tooltips.delete(tooltip);
    const voice = document.querySelector('[data-slot="conversation.input.activity"] button');
    for (const tooltip of document.querySelectorAll('[role="tooltip"]')) {
      const text = tooltip.textContent?.trim();
      const attribute = label && text === label ? 'data-ccd-context-tooltip'
        : voice && (text === '听写' || text === 'Dictate') ? 'data-ccd-dictation-tooltip'
        : voice && (text === '发信息' || text === '发送消息' || text === 'Send message') ? 'data-ccd-send-tooltip'
        : null;
      if (attribute === null) continue;
      if (!tooltip.hasAttribute(attribute)) tooltip.setAttribute(attribute, '');
      tooltips.add(tooltip);
    }
  };

  const observer = new MutationObserver(records => { if (!recordsInTranscript(records)) sync(); });
  const dispose = () => {
    observer.disconnect();
    changeMeter(null);
    for (const tooltip of tooltips) {
      tooltip.removeAttribute('data-ccd-context-tooltip');
      tooltip.removeAttribute('data-ccd-dictation-tooltip');
      tooltip.removeAttribute('data-ccd-send-tooltip');
    }
    tooltips.clear();
  };
  try {
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'],
    });
    sync();
  } catch (error) {
    dispose();
    report(error);
  }
  return dispose;
}
