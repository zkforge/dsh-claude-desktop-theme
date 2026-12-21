import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

/** The light block, the dark block, and the whole sheet. */
const tokens = read('../src/client/theme/tokens.css');
const sheet = read('../src/client/features/context-panel/context-panel.css');
const card = read('../src/client/features/context-panel/ContextPanel.tsx');
const shared = read('../src/shared/context.ts');

/** One token's value, from the light block or the dark one. */
function token(name: string, dark = false): string {
  const at = dark ? tokens.indexOf('body[data-ds-dark-theme]') : 0;
  const source = dark ? tokens.slice(at) : tokens.slice(0, tokens.indexOf('body[data-ds-dark-theme]'));
  const match = new RegExp(`--${name}:\\s*([^;]+);`, 'u').exec(source);
  assert.ok(match, `--${name} is declared ${dark ? 'for the dark palette' : 'for the light palette'}`);
  return (match[1] ?? '').trim();
}

test('the context breakdown uses the shared menu frame and row geometry', () => {
  assert.equal(token('ccd-context-panel-width'), '362px');
  assert.equal(token('ccd-context-bar-height'), '4px');
  assert.equal(token('ccd-context-row-height'), '24px');
  assert.equal(token('ccd-context-swatch-size'), '10px');
  assert.equal(token('ccd-context-percent-width'), '48px');
  assert.equal(token('ccd-context-column-gap'), '8px');
  assert.match(card, /data-ccd-context-panel="" data-menu-material=""/u);
  assert.match(sheet, /\.ccd-context-scroll\s*\{[^}]*overflow-y: auto/u);
  assert.match(sheet, /\.ccd-context-panel button\s*\{[^}]*border-radius: var\(--ccd-radius-row\)/u);
});

test('bar and legend use the same categories in descending share order', () => {
  assert.match(shared, /Math\.max\(0, breakdown\.window - placed\)/u);
  assert.match(card, /barSegments\(breakdown, barWidth\)/u);
  assert.match(card, /contextByShare\(segments\.drawn\)/u);
  assert.match(card, /contextByShare\(breakdown\.slices\)/u);
  assert.match(card, /flexGrow: entry\.tokens/u);
  assert.match(card, /flexGrow: segments\.free/u);
  assert.match(sheet, /\.ccd-context-bar\s*\{[^}]*background: var\(--ccd-context-free\)/u);
});

test('each category shares its colour between its segment and swatch across themes', () => {
  const colours = {
    messages: '#287ee5', mcp: '#f5732b', tools: '#00b894', system: '#f4a900',
    skills: '#888888', memory: 'var(--ccd-context-skills)', buffer: '#c2c2c2', free: '#eeeeee',
  };
  for (const [name, light] of Object.entries(colours)) {
    const key = name === 'buffer' ? 'autocompact' : name;
    assert.equal(token('ccd-context-' + name), light);
    const dark = token('ccd-context-' + name, true);
    if (name === 'memory') assert.equal(dark, 'var(--ccd-context-skills)');
    else {
      assert.match(dark, /^#[0-9a-f]{6}$/u);
      assert.notEqual(light, dark);
    }
    assert.ok(sheet.includes('[data-ccd-context-seg="' + key + '"] { background: var(--ccd-context-' + name + '); }'));
  }
});

test('only populated groups appear and long lists scroll inside the panel', () => {
  for (const key of ['mcp', 'tools', 'skills', 'memory']) {
    assert.ok(card.includes("{ key: '" + key + "',"));
  }
  assert.match(card, /if \(!entries\.length\) return null;/u);
  assert.match(sheet, /\.ccd-context-scroll\s*\{[^}]*max-height: var\(--ccd-context-height, 640px\)/u);
});

test('the card is a dialog with the reference’s two dismissal rules', () => {
  assert.match(card, /role="dialog"/u);
  assert.match(card, /aria-label=\{copy\.title\}/u);
  assert.match(card, /document\.addEventListener\('pointerdown', onPointer, true\)/u);
  assert.match(card, /document\.addEventListener\('keydown', onKey, true\)/u);
  assert.match(card, /if \(anchor instanceof HTMLElement\) anchor\.focus\(\);/u);
  assert.match(card, /if \(event\.key !== 'Tab'\) return;/u);
  /* It hangs 8px above the ring's own box and is clamped 12px into the
     viewport, which is the reference's own gap and margin. */
  assert.match(card, /const top = Math\.max\(12, Math\.min\(a\.top - p\.height - 8, window\.innerHeight - p\.height - 12\)\);/u);
});

test('both languages carry the whole table', () => {
  for (const key of ['title', 'used', 'threshold', 'hint']) {
    assert.equal(card.split(key + ': ').length - 1, 2, key);
  }
  const zh = card.slice(card.indexOf('zh: {'), card.indexOf('en: {'));
  const en = card.slice(card.indexOf('en: {'));
  for (const row of ['mcp', 'tools', 'system', 'skills', 'memory', 'messages', 'autocompact', 'free']) {
    assert.ok(zh.includes(`${row}: '`), `zh row ${row}`);
    assert.ok(en.includes(`${row}: '`), `en row ${row}`);
  }
  assert.match(card, /zh \? COPY\.zh : COPY\.en/u);
});

test('the switch mounts the panel beside the other overlay surfaces', () => {
  const assembly = read('../src/client/apply.ts');
  assert.match(assembly, /import \{ mountContextPanel \} from '\.\/features\/context-panel\/mount\.ts'/u);
  assert.match(assembly, /if \(next\.features\['context-panel'\]\) \{\s*mountContextPanel\(ctx, environment, scope\);/u);
  const mount = read('../src/client/features/context-panel/mount.ts');
  assert.match(mount, /DSH_SLOTS\.shellOverlay/u);
  assert.match(mount, /id: 'ccd-context-panel', order: CONTEXT_PANEL_ORDER/u);
  assert.match(mount, /const CONTEXT_PANEL_ORDER = 40;/u);
  /* A build without the session list keeps DSH's own panel rather than a card
     with nothing in it. */
  assert.match(mount, /if \(projections === null\)/u);
});

test('the driver’s marker is what keeps the host’s panel out of the paint', () => {
  const driver = read('../src/client/compat/context-panel.ts');
  assert.match(driver, /export const OPEN_MARKER = 'data-ccd-context-open';/u);
  /* `visibility` rather than `display`: the host's anchored-position hook
     measures the panel's box, and `display: none` would take it away. */
  assert.match(sheet, /html\[data-dsh-ccd-style="true"\]\[data-ccd-context-open\] \.y0jqnG_panel\s*\{[^}]*visibility: hidden/u);
  assert.doesNotMatch(sheet, /\[data-ccd-context-open\][^}]*display: none/u);
  /* The marker is the belt; the interception is the mechanism. */
  assert.match(driver, /found\.addEventListener\('click', onClick, true\)/u);
  assert.match(driver, /event\.stopPropagation\(\)/u);
});
