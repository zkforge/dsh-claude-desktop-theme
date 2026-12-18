import { Icon } from '../../compat/Icon.tsx';
import { useSyncExternalStore } from 'react';
import type { SessionInfoPort } from '../../contracts/session-info.ts';

/** The Session rail uses the same header control geometry and selected fill as tools. */
export function SessionInfoButton({ port }: { port: SessionInfoPort }) {
  const { visible, zh, layout } = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot);
  if (layout === 'native') return null;
  const label = zh ? `${visible ? '隐藏' : '显示'}会话栏` : `${visible ? 'Hide' : 'Show'} session sidebar`;
  return <button type="button" className="ccd-header-action ccd-session-info-toggle"
    aria-label={label} aria-pressed={visible} onClick={() => port.toggle()}>
    <Icon name="List" />
  </button>;
}
