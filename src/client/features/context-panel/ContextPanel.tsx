import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement } from 'react';
import type { ContextPanelPort } from '../../contracts/ports.ts';
import { Icon } from '../../compat/Icon.tsx';
import {
  barSegments, contextByShare, formatPercent, formatTokens, shortenPath, toolLabel,
} from '../../../shared/context.ts';

const COPY = {
  zh: {
    title: '上下文', used: (percent: number) => `已使用 ${percent}%`,
    threshold: '自动压缩阈值',
    hint: '阈值越低，DSH 就会越早总结之前的消息，减少后续请求占用的上下文。',
    rows: {
      messages: '消息', mcp: 'MCP 工具', tools: '系统工具', system: '系统提示词',
      skills: 'Skills', memory: '记忆文件', autocompact: '自动压缩缓冲区', free: '可用空间',
    },
  },
  en: {
    title: 'Context', used: (percent: number) => `${percent}% used`,
    threshold: 'Auto-compact threshold',
    hint: 'A lower threshold reduces context usage per request. DSH summarizes earlier messages sooner.',
    rows: {
      messages: 'Messages', mcp: 'MCP tools', tools: 'System tools', system: 'System prompt',
      skills: 'Skills', memory: 'Memory files', autocompact: 'Auto-compact buffer', free: 'Available space',
    },
  },
} as const;

const GROUP_SOURCES = [
  { key: 'mcp', rows: 'mcp' },
  { key: 'tools', rows: 'tools' },
  { key: 'skills', rows: 'skills' },
  { key: 'memory', rows: 'files' },
] as const;

const chineseCount = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const tenThousands = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });

function chineseTokens(value: number): string {
  return value >= 10_000 ? `${tenThousands.format(value / 10_000)}万` : chineseCount.format(value);
}

export interface ContextPanelProps {
  readonly port: ContextPanelPort;
}

/**
 * The panel, in whichever of its two states the port says.
 *
 * @param props - the driver's port.
 * @returns the card, or null while it is closed.
 */
export function ContextPanel({ port }: ContextPanelProps): ReactElement | null {
  const state = useSyncExternalStore(port.subscribe, port.getSnapshot);
  const panel = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [barWidth, setBarWidth] = useState(328);
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [showHint, setShowHint] = useState(true);
  const zh = (document.documentElement.lang || navigator.language).toLowerCase().startsWith('zh');
  const copy = zh ? COPY.zh : COPY.en;
  const tokens = zh ? chineseTokens : formatTokens;
  const { open, anchor, breakdown, expanded } = state;

  /* Group disclosure lasts only for this opening. Reset before paint when
     the popup opens again, including when the overlay component stays mounted. */
  useLayoutEffect(() => {
    setExpandedGroups(new Set(['mcp']));
    setShowHint(true);
  }, [open]);

  /* Keep the card above the meter. Short windows scroll inside the card. */
  useLayoutEffect(() => {
    const surface = panel.current;
    if (!open || surface === null) return;
    surface.setAttribute('popover', 'manual');
    surface.showPopover();
    const place = () => {
      const node = anchor;
      if (node === null) return;
      const a = node.getBoundingClientRect();
      const limit = `${Math.max(0, Math.min(640, a.top - 22))}px`;
      if (surface.style.getPropertyValue('--ccd-context-height') !== limit) surface.style.setProperty('--ccd-context-height', limit);
      const p = surface.getBoundingClientRect();
      const left = Math.max(12, Math.min(a.right - p.width - 4, window.innerWidth - p.width - 12));
      const top = Math.max(12, Math.min(a.top - p.height - 8, window.innerHeight - p.height - 12));
      // The observer below sees our own inline style too. Once placement has
      // settled, stop writing so its notifications can drain.
      const nextLeft = `${left}px`;
      const nextTop = `${top}px`;
      if (surface.style.left !== nextLeft) surface.style.left = nextLeft;
      if (surface.style.top !== nextTop) surface.style.top = nextTop;
    };
    place();
    const observer = new MutationObserver(place);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] });
    /* The card's own box is the signal for every content change — the rows, the
       drill-down groups and the reading all resize it — so the effect is bound
       to the opening rather than to every frame that republishes the numbers.
       Rebuilding the observer on each frame would also drop any notification
       the previous one had queued. */
    const resize = new ResizeObserver(place);
    resize.observe(surface);
    if (anchor) resize.observe(anchor);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('resize', place);
      if (surface.matches(':popover-open')) surface.hidePopover();
    };
  }, [open, anchor]);

  /* The bar's own width decides which slivers the reference would drop, so it
     is measured rather than assumed: the panel has a preferred width, but a narrow
     window is allowed to shrink it. The bar keeps its width across the card's
     own state changes, and the observer reports the ones that do move it. */
  useLayoutEffect(() => {
    const surface = bar.current;
    if (!open || surface === null) return;
    const measure = () => {
      const width = Math.round(surface.getBoundingClientRect().width);
      if (width > 0) setBarWidth(current => (current === width ? current : width));
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(surface);
    return () => { resize.disconnect(); };
  }, [open]);

  /* Dismissal, in the family's own terms: a pointer outside, focus leaving, or
     Escape. The trigger is exempt because a second click on it closes the panel
     through the driver's own toggle. */
  useEffect(() => {
    if (!open) return;
    const outside = (target: Node): boolean =>
      panel.current?.contains(target) !== true && anchor?.contains(target) !== true;
    const onPointer = (event: PointerEvent) => {
      if (outside(event.target as Node)) port.close();
    };
    const onFocus = (event: FocusEvent) => {
      if (outside(event.target as Node)) port.close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (anchor instanceof HTMLElement) anchor.focus();
      port.close();
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, anchor, port]);

  if (!open) return null;

  /** The card's rows in DOM order — what the keyboard walks. */
  const focusables = (): HTMLElement[] => {
    const surface = panel.current;
    if (surface === null) return [];
    return [...surface.querySelectorAll<HTMLElement>('[data-ccd-context-focus]')];
  };

  const onCardKey = (event: ReactKeyboardEvent) => {
    if (event.key !== 'Tab') return;
    /* A popover has no natural next stop inside the page, and the family's own
       card traps the walk rather than letting Tab leave it. */
    const list = focusables();
    if (list.length === 0) return;
    event.preventDefault();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const step = event.shiftKey ? -1 : 1;
    const next = index === -1 ? 0 : (index + step + list.length) % list.length;
    list[next]?.focus();
  };

  const segments = breakdown ? barSegments(breakdown, barWidth) : { drawn: [], free: 0 };
  const rows = breakdown ? contextByShare(breakdown.slices) : [];

  return (
    <div className="ccd-context-panel" data-ccd-context-panel="" data-menu-material=""
      data-ccd-context-empty={breakdown === null ? 'true' : undefined}
      role="dialog" aria-label={copy.title} ref={panel} onKeyDown={onCardKey}>
      <div className="ccd-context-scroll">
        <button type="button" className="ccd-context-head" data-ccd-context-focus="" data-ccd-context-head=""
          aria-expanded={breakdown ? expanded : undefined} disabled={!breakdown}
          onClick={() => port.toggleExpanded()}>
          <span className="ccd-context-title">{copy.title}</span>
          <span>{copy.used(breakdown?.percent ?? 0)}</span>
          <span className="ccd-context-figures" data-ccd-context-figures={breakdown ? 'ready' : 'waiting'}>
            {breakdown ? `${tokens(breakdown.used)} / ${tokens(breakdown.window)}` : '0'}
          </span>
        </button>
        <div className="ccd-context-bar" data-ccd-context-bar="" ref={bar} aria-hidden="true">
          {contextByShare(segments.drawn).map(entry => (
            <span key={entry.key} data-ccd-context-seg={entry.key} style={{ flexGrow: entry.tokens }} />
          ))}
          <span data-ccd-context-track="" style={{ flexGrow: segments.free }} />
        </div>
        {expanded && breakdown && <>
          {breakdown.compaction != null && <>
            <button type="button" className="ccd-context-threshold" data-ccd-context-focus=""
              aria-expanded={showHint} onClick={() => setShowHint(!showHint)}>
              <span>{copy.threshold}</span>
              <span>{tokens(breakdown.compaction)}</span>
              <Icon name={showHint ? 'CaretDown' : 'CaretRight'} />
            </button>
            {showHint && <p className="ccd-context-hint">{copy.hint}</p>}
          </>}
          <div className="ccd-context-rows">
            {rows.map(entry => {
              const group = GROUP_SOURCES.find(source => source.key === entry.key && state[source.rows].length);
              const linked = group && (entry.key === 'skills' || entry.key === 'memory');
              return (
                <div className="ccd-context-row" data-ccd-context-row={entry.key} key={entry.key}>
                  <i data-ccd-context-seg={entry.key} aria-hidden="true" />
                  {linked ? (
                    <button type="button" className="ccd-context-link" data-ccd-context-focus=""
                      onClick={() => {
                        setExpandedGroups(current => new Set(current).add(entry.key));
                        panel.current?.querySelector<HTMLElement>(`[data-ccd-context-group="${entry.key}"] button`)?.focus();
                      }}>{copy.rows[entry.key]}</button>
                  ) : <span className="ccd-context-label">{copy.rows[entry.key]}</span>}
                  <span className="ccd-context-tokens">{tokens(entry.tokens)}</span>
                  <span className="ccd-context-percent">{formatPercent(entry.tokens, breakdown.window)}</span>
                </div>
              );
            })}
          </div>
          {GROUP_SOURCES.map(({ key, rows: source }) => {
            const entries = state[source];
            if (!entries.length) return null;
            const groupOpen = expandedGroups.has(key);
            return (
              <section className="ccd-context-group" data-ccd-context-group={key} key={key}>
                <button type="button" className="ccd-context-group-head" data-ccd-context-focus=""
                  aria-expanded={groupOpen} onClick={() => setExpandedGroups(current => {
                    const next = new Set(current);
                    if (next.has(key)) next.delete(key);
                    else next.add(key);
                    return next;
                  })}>
                  <Icon name={groupOpen ? 'CaretDown' : 'CaretRight'} />
                  <span>{copy.rows[key]}</span><span>{entries.length}</span>
                </button>
                {groupOpen && <div className="ccd-context-detail">
                  {entries.map(([name, amount]) => (
                    <div className="ccd-context-row ccd-context-detail-row" key={name}>
                      <span className="ccd-context-label" title={name}>{shortenPath(toolLabel(name))}</span>
                      <span className="ccd-context-tokens">{tokens(amount)}</span>
                    </div>
                  ))}
                </div>}
              </section>
            );
          })}
        </>}
      </div>
    </div>
  );
}
