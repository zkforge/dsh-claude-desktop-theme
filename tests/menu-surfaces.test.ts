import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

interface Rule {
  readonly selector: string;
  readonly body: string;
}

/** Flat `selector { body }` pairs; nested at-rule wrappers are skipped. */
function rules(sheet: string): Rule[] {
  const source = sheet.replace(/\/\*[\s\S]*?\*\//gu, '');
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].map(([, selector, body]) => ({
    selector: (selector ?? '').trim().replace(/\s+/gu, ' '),
    body: body ?? '',
  }));
}

const MARKER = 'html[data-dsh-ccd-style="true"]';
/** The account card, tagged by `compat/account-menu.ts` on the portalled menu. */
const ACCOUNT = ':not([data-ccd-account-menu])';

const menus = rules(read('../src/client/theme/menus.css'));
const composer = rules(read('../src/client/theme/composer.css'));
const tokens = read('../src/client/theme/tokens.css');

test('one shared surface draws the host, standalone actions and pickers', () => {
  const cards = menus.filter(rule => rule.body.includes('box-shadow: var(--ccd-view-menu-shadow)'));
  assert.equal(cards.length, 1);
  const {selector, body} = cards[0]!;
  for (const target of ['[data-menu-material]', '[role="menu"]', '.ccd-model-panel', '.ccd-settings-menu']) {
    assert.ok(selector.includes(target), target);
  }
  for (const token of ['--ccd-border', '--ccd-menu-radius', '--ccd-card']) assert.ok(body.includes(token));
  assert.ok(body.includes('--dsw-menu-backdrop-filter: none'));
  assert.equal(composer.filter(rule => rule.selector.includes('[data-menu-material]')).length, 0);
});

test('host rows and plugin pickers share dimensions and interaction states', () => {
  const rows = menus.filter(rule => rule.body.includes('min-height: var(--ccd-menu-row-height)'));
  assert.equal(rows.length, 1);
  const states = menus.filter(rule => rule.body.includes('background: var(--ccd-tool-hover)'));
  assert.equal(states.length, 1);
  for (const rule of [rows[0]!, states[0]!]) {
    for (const role of ['menuitem', 'menuitemradio', 'menuitemcheckbox', 'option']) {
      assert.ok(rule.selector.includes('[role="' + role + '"]'), role);
    }
    assert.ok(rule.selector.includes('.ccd-model-options'));
    assert.ok(rule.selector.includes('.ccd-model-pin'));
  }
  for (const state of [':hover', ':focus-visible', ':disabled', 'aria-selected', 'aria-expanded']) {
    assert.ok(states[0]!.selector.includes(state), state);
  }
  assert.match(states[0]!.body, /outline: none/u);
});

test('leading icons stay visible and only empty seats collapse', () => {
  const icons = menus.filter(rule => rule.selector.includes('._itemIcon_4ub78_148'));
  assert.ok(icons.some(rule => rule.body.includes('var(--ccd-menu-icon-size)')));
  for (const rule of icons.filter(rule => rule.body.includes('display: none'))) {
    assert.ok(rule.selector.includes(':empty'));
  }
});

test('the card’s non-option rows keep the same 24px rhythm', () => {
  /* The heading cell is told apart by what it draws — the `role="presentation"`
     children of a row group — rather than by its ink: the permission card's
     badge wears the same secondary ink for a different job (below). */
  const headings = menus.filter(rule => rule.selector.includes('._viewport_4ub78_19 > [role="presentation"]'));
  assert.equal(headings.length, 1, 'menus.css should draw exactly one heading cell');
  const rule = headings[0] as Rule;
  /* Both containers: the `Menu` list's `.viewport`, and the command palette's
     own `[role="listbox"]` viewport. */
  assert.ok(rule.selector.includes(`${MARKER} [data-menu-material]${ACCOUNT} ._viewport_4ub78_19 > [role="presentation"]`), rule.selector);
  assert.ok(rule.selector.includes(`${MARKER} [data-menu-material]${ACCOUNT} [role="listbox"] > [role="presentation"]`), rule.selector);
  /* One 20px line with 2px above and below, in the control-label step. */
  assert.match(rule.body, /padding:\s*2px 8px/u);
  assert.match(rule.body, /font-size:\s*12px/u);
  assert.match(rule.body, /line-height:\s*20px/u);
  assert.match(rule.body, /color:\s*var\(--ccd-text-secondary\)/u);
});

test('group lines use a single inset hairline', () => {
  const separator = menus.filter(rule => rule.selector.includes('[role="separator"]'));
  assert.equal(separator.length, 1, 'one separator rule');
  assert.match(separator[0]?.body ?? '', /margin: 4px 8px/u);
  const footer = menus.filter(rule => rule.selector.includes('._footer_4ub78_62'));
  assert.equal(footer.length, 1, 'one footer rule');
  assert.match(footer[0]?.body ?? '', /border-top-color:\s*var\(--ccd-border-soft\)/u);
});

test('every selector remains scoped to theme activation', () => {
  for (const rule of menus) {
    for (const selector of rule.selector.split(/,\s*(?=html)/u)) {
      assert.ok(selector.startsWith(MARKER), selector);
    }
  }
});

test('the sheet names only palette or locally declared tokens', () => {
  const declared = new Set([...(tokens + read('../src/client/theme/menus.css')).matchAll(/(--ccd-[a-z0-9-]+):/gu)].map(([, name]) => name));
  const used = new Set([...read('../src/client/theme/menus.css').matchAll(/var\((--ccd-[a-z0-9-]+)/gu)].map(([, name]) => name));
  assert.ok(used.size > 0);
  for (const name of used) assert.ok(declared.has(name), `${name} is not declared in tokens.css`);
});

test('the popup sheet is mounted with the rest of the presentation base', () => {
  const mount = read('../src/client/theme/mount.ts');
  assert.match(mount, /import menuCss from '\.\/menus\.css'/u);
  assert.match(mount, /mountStyles\(menuCss\)/u);
});
