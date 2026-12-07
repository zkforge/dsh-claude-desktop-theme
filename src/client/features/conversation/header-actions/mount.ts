import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client';
import type { FeatureEnvironment } from '../../../contracts/feature.ts';
import type { CleanupScope } from '../../../core/cleanup.ts';
import css from './header-actions.css';
import menuCss from './header-menus.css';

/**
 * Keep the conversation header's right-panel chrome minimal: omit the legacy
 * separate view buttons and leave DSH's own single right-sidebar expand button
 * in the corner seat.
 */
export function mountHeaderActions(_ctx: Context, environment: FeatureEnvironment, cleanup: CleanupScope): void {
  cleanup.add(environment.dom.mountStyles(css));
  cleanup.add(environment.dom.mountStyles(menuCss));
}
