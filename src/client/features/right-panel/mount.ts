import type { Context } from '@deepseek-ai/cordis';
import type { FeatureEnvironment } from '../../contracts/feature.ts';
import type { CleanupScope } from '../../core/cleanup.ts';
import { iconMarkup } from '../../compat/icons.ts';
import { mountFilesPane } from '../../compat/files-pane.ts';
import { mountSingleRightPane } from '../../compat/right-single-pane.ts';
import frameCss from './frame.css';
import rightPanelCss from './right-panel.css';

/** Styles, injected controls and single-card tabbed layout share the right-sidebar switch. */
export function mountRightPanel(ctx: Context, environment: FeatureEnvironment, scope: CleanupScope): void {
  if (!environment.config.features['right-panel']) return;
  scope.add(environment.dom.mountStyles(frameCss));
  const masks = (['List', 'SidebarClose', 'Expand', 'Collapse'] as const)
    .map(name => `--ccd-panel-${name}: url("data:image/svg+xml,${encodeURIComponent(iconMarkup(name))}");`)
    .join('');
  scope.add(environment.dom.mountStyles(`html[data-dsh-ccd-style="true"] { ${masks} }
${rightPanelCss}`));
  scope.add(mountFilesPane(
    document,
    error => environment.logger.error('files pane: observer failed', error),
  ));
  scope.add(mountSingleRightPane(
    ctx,
    document,
    error => environment.logger.error('right panel: single-pane sync failed', error),
  ));
}
