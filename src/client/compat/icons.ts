/** Single 16-unit outline family shared by React and DOM adapters. */
export const iconPaths = {
  List: 'M5.5 3h9M5.5 8h9M5.5 13h9M1.5 3H2M1.5 8H2M1.5 13H2',
  Check: 'M3 8.5l3.4 3.4L13 4.6',
  Add: 'M8 2v12M2 8h12',
  X: 'M3.5 3.5l9 9m0-9-9 9',
  DotsVertical: 'M8 3v.4M8 7.8v.4M8 12.6v.4',
  Palette: 'M14.5 7.5c0 2-1.3 2.8-3.4 2.4-2.3-.4-3 .7-2.1 2.5.6 1.3.1 2-1.5 2a6.4 6.4 0 1 1 7-6.9ZM5 6v.5M8 4.4v.5M11 6v.5M4.5 9v.5',
  Group: 'M2 3h4v4H2zM10 3h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z',
  Sort: 'M2 3h12M2 8h9M2 13h6',
  Filter: 'M1.5 3h13L9 9v4l-2 1V9Z',
  More: 'M2.8 8h.4M7.8 8h.4M12.8 8h.4',
  WindowNew: 'M9 2h5v5m0-5L7 9M6 3H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3',
  Expand: 'M9.5 2H14v4.5M14 2 9 7M2 9.5V14h4.5M2 14l5-5',
  Collapse: 'M14 6.5H9.5V2m0 4.5L14 2M2 9.5h4.5V14m0-4.5L2 14',
  Search: 'M11.5 6.75a4.75 4.75 0 1 1-9.5 0 4.75 4.75 0 0 1 9.5 0ZM10.2 10.2 14 14',
  Globe: 'M14.5 8a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM1.5 8h13M8 1.5c-3.3 3.5-3.3 9.5 0 13 3.3-3.5 3.3-9.5 0-13Z',
  CaretDown: 'm3.5 6 4.5 4.5L12.5 6',
  CaretLeft: 'M10 3 5 8l5 5',
  CaretRight: 'm6 3 5 5-5 5',
  ArrowLeft: 'M14 8H2m5-5L2 8l5 5',
  ArrowRight: 'M2 8h12M9 3l5 5-5 5',
  ArrowClockwise: 'M13.5 6a5.8 5.8 0 1 0-.4 5M14 2v4h-4',
  Folder: 'M1.5 4A1.5 1.5 0 0 1 3 2.5h3l1.5 2H13A1.5 1.5 0 0 1 14.5 6v6a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12Z',
  Files: 'M4.5 1.5H10L13 5v8a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13V3a1.5 1.5 0 0 1 1.5-1.5ZM9.5 2v3.5H13',
  SidebarClose: 'M3 2h10q2 0 2 2v8q0 2-2 2H3q-2 0-2-2V4q0-2 2-2ZM11.5 5.5v5',
  SidebarOpen: 'M3 2h10q2 0 2 2v8q0 2-2 2H3q-2 0-2-2V4q0-2 2-2ZM4.5 5.5v5',
  Camera: 'M1 5a1 1 0 0 1 1-1h3l1-2h4l1 2h3a1 1 0 0 1 1 1v8H1ZM10.5 8.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  Terminal: 'm2.5 3 5 5-5 5M8 13h5.5',
  Changes: 'M4 1.5h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM8 4v4M6 6h4m-4 5h4',
  Branch: 'M6 3.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0ZM6 12.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0ZM13 3.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0ZM4.5 5v6m7-6c0 4-7 1-7 5',
  Archive: 'M1.5 2.5h13v3h-13ZM2.5 5.5v8h11v-8M6.5 8h3',
  Unarchive: 'M2 8v5.5h12V8M8 10V2M5 5l3-3 3 3',
  Rename: 'M3 10.5 2.5 14l3.5-.5L14 5.5 10.5 2 3 10.5ZM9 3.5l3.5 3.5',
  Pin: 'M9.5 1.5l5 5-2 .5L10 10l-.5 3-6.5-6.5L6 6l3-2.5ZM6 10l-4 4',
  Unpin: 'M2 2l12 12M6 10l-4 4M9 4l.5-2 5 5-2 .5L11 9M5 6l-2 .5L9.5 13l.5-2',
  Copy: 'M3 5h6a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM5 2h8a1 1 0 0 1 1 1v7',
  Trash: 'M2 4h12M6 4V2h4v2M3.5 4l.75 10h7.5l.75-10M6.5 7v4.5M9.5 7v4.5',
  Laptop: 'M3 10.5V4q0-1.5 1.5-1.5h7Q13 2.5 13 4v6.5M1.5 11h13v1.5q0 1-1 1h-11q-1 0-1-1Z',
  Worktree: 'M8 2 14 5 8 8 2 5ZM2 8l6 3 6-3M2 11l6 3 6-3',
  Clock: 'M14.25 8a6.25 6.25 0 1 1-12.5 0 6.25 6.25 0 1 1 12.5 0ZM8 4.5V8l2.5 1.5',
  Info: 'M14.25 8a6.25 6.25 0 1 1-12.5 0 6.25 6.25 0 1 1 12.5 0ZM8 7.5V11M8 5v.1',
  Code: 'M5 4.5 1.5 8 5 11.5M11 4.5l3.5 3.5-3.5 3.5M9 3 7 13',
  ChatPlus: 'M8 13H2l1.4-2a5.8 5.8 0 1 1 10-3M12 9v6M9 12h6',
  Enter: 'M13 4v4q0 1-1 1H3m3-3L3 9l3 3',
  Attach: 'M14 7 8 13a3.5 3.5 0 0 1-5-5l6-6a2.5 2.5 0 0 1 3.5 3.5l-6 6a1.4 1.4 0 0 1-2-2L10 4',
  Slash: 'M4 2h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V4q0-2 2-2Zm5.5 3-3 6',
  Plugin: 'M8 4 5 7a3 3 0 0 0 4 4l3-3ZM6 11l-3 3M9 5l3-3m-1 5 3-3',
} as const;

export type IconName = keyof typeof iconPaths;
export const iconStroke = 1.25;

/** Trusted static paths only. Labels and user content stay outside the SVG. */
export function iconMarkup(name: IconName): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${iconStroke}" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`;
}
