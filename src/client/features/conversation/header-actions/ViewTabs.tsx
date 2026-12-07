import { useLayoutEffect, useSyncExternalStore } from 'react';
import type {
  ConversationSessionHeaderInjected, ConversationSessionHeaderSlotProps, ConversationStore,
} from '@deepseek-ai/dsh-client-ui-conversation/client';
import type { ViewConfig } from '../../../../shared/config.ts';
import type { HostServices } from '../../../contracts/ports.ts';
import { DSH_SLOTS } from '../../../compat/slots.ts';

type Header = ConversationSessionHeaderSlotProps;
type TabsProps = Pick<Header, 'useStore'> & Pick<ConversationSessionHeaderInjected, 'selectView'> & {
  roster: ConversationSessionHeaderInjected['hooks']['conversationViews'];
  view: ViewConfig;
};

function ViewTabs({ useStore, roster, selectView, view }: TabsProps) {
  const available = useSyncExternalStore(roster.subscribe, roster.getSnapshot);
  const selected = useStore(state => state.view) ?? 'chat';
  const tabs = available.filter(tab => tab.id === 'chat'
    || (tab.id === 'trajectory' && view.showTrajectoryView)
    || (tab.id === 'stats' && view.showStatsView));
  const reset = selected !== 'chat' && tabs.some(tab => tab.id === 'chat') && !tabs.some(tab => tab.id === selected);
  useLayoutEffect(() => {
    if (reset) selectView('chat');
  }, [reset, selectView]);
  return <div className="ccd-conversation-views">
    {tabs.length > 1 && tabs.map(tab => <button type="button" key={tab.id}
      aria-pressed={tab.id === selected} onClick={() => selectView(tab.id)}>{tab.label}</button>)}
  </div>;
}

export function mountViewTabs(slots: HostServices['slots'], view: ViewConfig) {
  return slots.inject(DSH_SLOTS.sessionHeaderUtilities, () => {
    const header = slots.entries(DSH_SLOTS.sessionHeader)[0];
    if (!header?.store || !header.inject) return () => {};
    // Share the native session's view selection and its developer-tools-aware roster.
    const bind = header.inject as unknown as (session: string, actions: Header['actions']) => ConversationSessionHeaderInjected;
    return slots.register({
      name: DSH_SLOTS.sessionHeaderUtilities, id: 'ccd-conversation-views', order: -100,
      store: header.store as ConversationStore,
      inject: (session, actions) => {
        const native = bind(session, actions);
        return { roster: native.hooks.conversationViews, selectView: native.selectView, view };
      },
    }, ViewTabs);
  });
}
