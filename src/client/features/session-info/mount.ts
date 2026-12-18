import type { Context } from '@deepseek-ai/cordis';
import type { FeatureEnvironment } from '../../contracts/feature.ts';
import type { CleanupScope } from '../../core/cleanup.ts';
import { createSessionInfoPort } from '../../compat/session-info.ts';
import { DSH_SLOTS } from '../../compat/slots.ts';
import { NativeSessionSection, SessionCards } from './SessionCards.tsx';
import { SessionInfoButton } from './SessionInfoButton.tsx';
import css from './session-info.css';

export function mountSessionCards(ctx: Context, environment: FeatureEnvironment, scope: CleanupScope): void {
  if (!environment.config.features['right-panel'] || !environment.config.features.conversation) return;
  scope.add(environment.dom.mountStyles(css));
  const port = createSessionInfoPort(ctx, document, environment.host.contextProjections);
  scope.add(port.dispose);
  const contextEnabled = environment.config.features['context-panel'];
  const registration = ctx.inject(['slots'], function* ({ slots }) {
    yield slots.inject(DSH_SLOTS.sessionPanelSection, function* () {
      port.setNativePanel(true);
      yield () => port.setNativePanel(false);
      for (const id of ['context', 'usage'] as const) {
        if (id === 'context' && !contextEnabled) continue;
        yield slots.register({
          name: DSH_SLOTS.sessionPanelSection, id: `ccd-${id}`, order: id === 'context' ? 50 : 60,
          label: () => id === 'context' ? (port.getSnapshot().zh ? '上下文' : 'Context')
            : (port.getSnapshot().zh ? '会话用量' : 'Session usage'),
          inject: ownerSession => ({ port, ownerSession, id }),
        }, NativeSessionSection);
      }
      yield slots.inject(DSH_SLOTS.sessionEnvironmentRow, () => slots.register({
        name: DSH_SLOTS.sessionEnvironmentRow, id: 'ccd-workspace', order: 5,
        inject: ownerSession => ({ port, ownerSession, id: 'environment' as const }),
      }, NativeSessionSection));
    });
    yield slots.inject(DSH_SLOTS.shellOverlay, () => slots.register({
      name: DSH_SLOTS.shellOverlay, id: 'ccd-session-cards', order: 35,
      inject: () => ({ port, contextEnabled }),
    }, SessionCards));
    yield slots.inject(DSH_SLOTS.sessionHeaderUtilities, () => slots.register({
      name: DSH_SLOTS.sessionHeaderUtilities, id: 'ccd-session-info-toggle', order: -20,
      inject: () => ({ port }),
    }, SessionInfoButton));
  });
  scope.add(() => { void registration.dispose(); });
}
