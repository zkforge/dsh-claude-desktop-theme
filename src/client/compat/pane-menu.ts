import { iconMarkup, type IconName } from './icons.ts';

/** Shared keyboard navigation for pane actions, capture and the tab picker. */
export function navigatePaneMenu(menu: HTMLElement, event: KeyboardEvent): void {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const rows = [...menu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)')];
  if (!rows.length) return;
  const index = rows.indexOf(menu.ownerDocument.activeElement as HTMLButtonElement);
  const last = rows.length - 1;
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
    : event.key === 'ArrowDown' ? (index + 1) % rows.length : index <= 0 ? last : index - 1;
  event.preventDefault();
  rows[next]?.focus();
}

export function paneMenuItem(menu: HTMLElement, label: string, icon: IconName, action: () => void) {
  const row = menu.ownerDocument.createElement('button');
  row.type = 'button';
  row.setAttribute('role', 'menuitem');
  row.innerHTML = iconMarkup(icon);
  const text = menu.ownerDocument.createElement('span');
  text.textContent = label;
  row.append(text);
  row.addEventListener('click', action);
  menu.append(row);
  return row;
}
