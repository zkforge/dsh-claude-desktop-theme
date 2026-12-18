// Optional declarations from ui-session-panel. The pinned SDK predates these slots.
declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotMap {
    'conversation.session.panel.section': { kind: 'list'; scope: 'session' };
    'conversation.session.panel.environment.row': { kind: 'list'; scope: 'session' };
  }
}

/** Verified names; ownership and props must be read from the SDK before registration. */
export const DSH_SLOTS = Object.freeze({
  sidebar: 'sidebar',
  workspaces: 'sidebar.workspaces',
  settings: 'sidebar.settings',
  main: 'main',
  conversation: 'main.conversation',
  header: 'conversation.header',
  sessionHeader: 'conversation.session.header',
  /** Native subagent-catalog and agent-team entries occupy this list. */
  sessionHeaderActions: 'conversation.session.header.actions',
  /** Trailing header seats: `utilities` is a list the native actions occupy too. */
  sessionHeaderUtilities: 'conversation.session.header.utilities',
  sessionPanelSection: 'conversation.session.panel.section',
  sessionEnvironmentRow: 'conversation.session.panel.environment.row',
  sessionHeaderCorner: 'conversation.session.header.corner',
  composerBar: 'conversation.composer.bar',
  inputDock: 'conversation.input.dock',
  composerDock: 'conversation.composer.dock',
  toolView: 'tool.call.toolview',
  leading: 'shell.leading',
  /** Frame-wide floating layer, click-through until an entry opts back in. */
  shellOverlay: 'shell.overlay',
} as const);

export const OVERRIDE_PRIORITY = -10;
