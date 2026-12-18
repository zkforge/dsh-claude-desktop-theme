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

/** The single rule whose selector ends with this one, so `.x button` cannot match `.x`. */
function ruleFor(sheet: readonly Rule[], selector: string): Rule {
  const found = sheet.filter(rule => rule.selector.endsWith(selector));
  assert.equal(found.length, 1, `expected one rule for ${selector}`);
  return found[0] as Rule;
}

/** The single rule whose selector is exactly this one, guard and all. */
function exactRule(sheet: readonly Rule[], selector: string): Rule {
  const found = sheet.filter(rule => rule.selector === selector);
  assert.equal(found.length, 1, `expected one rule for ${selector}`);
  return found[0] as Rule;
}

/** One declaration's value from a rule body, trimmed. */
function declared(body: string, property: string): string {
  const found = new RegExp(`(?:^|;)\\s*${property}:\\s*([^;]+)`, 'u').exec(body)?.[1];
  assert.ok(found !== undefined, `${property} is not declared in ${body}`);
  return found.trim();
}

/** A box shorthand's inline (left/right) value, in px: `2px 8px` → 8, `0 -6px 4px` → -6. */
function inlineOf(body: string, property: 'padding' | 'margin'): number {
  const parts = declared(body, property).split(/\s+/u).map(Number.parseFloat);
  const inline = parts.length === 1 ? parts[0] : parts[1];
  assert.ok(Number.isFinite(inline), `${property} declares no inline value in ${body}`);
  return inline as number;
}

const controls = rules(read('../src/client/features/model-controls/controls.css'));
const tokens = rules(read('../src/client/theme/tokens.css'));

const menus = rules(read('../src/client/theme/menus.css'));
test('model menu delegates its surface to the shared theme', () => {
  assert.doesNotMatch(ruleFor(controls, '.ccd-model-panel, .ccd-model-error').body, /box-shadow|border-radius/u);
  assert.ok(menus.some(rule => rule.selector.includes('.ccd-model-panel') && rule.body.includes('box-shadow:')));
});

test('the option list is the scrolling viewport, at the settings menu’s ceiling', () => {
  /* A directory with dozens of models once grew the card to its viewport
     clamp, covering the Composer it hangs from. The card itself only clips —
     its chrome (search cell, notes) stays put — and the list scrolls inside
     the same ceiling the settings page's own choice menu takes. */
  const card = ruleFor(controls, '.ccd-model-panel, .ccd-model-error').body;
  assert.match(card, /overflow:\s*hidden/u);
  const list = exactRule(controls, '.ccd-model-options').body;
  assert.match(list, /max-height:\s*min\(320px, calc\(100vh - 24px\)\)/u);
  assert.match(list, /overflow-y:\s*auto/u);
  assert.match(list, /overscroll-behavior:\s*contain/u);
});

test('pin buttons stay separate from full-width choices', () => {
  const pin = exactRule(controls, '.ccd-model-options .ccd-model-pin').body;
  assert.match(pin, /width: 20px/u);
  assert.match(pin, /top: calc\(50% - 10px\)/u);
  assert.match(exactRule(controls, '.ccd-model-options .ccd-model-pin:focus-visible').body, /outline:/u);
});

test('the provider heading is a quiet label within the same row rhythm', () => {
  const body = exactRule(controls, '.ccd-model-provider').body;
  assert.match(body, /font-size:\s*12px/u);
  assert.match(body, /line-height:\s*20px/u);
  assert.match(body, /padding:\s*2px 8px/u);
  assert.match(body, /color:\s*var\(--ccd-text-secondary\)/u);
  assert.ok(!/background/u.test(body), body);
});

test('the card’s search cell is a bare line, not a box', () => {
  const search = ruleFor(controls, '.ccd-model-search').body;
  /* No frame, no fill, no corner: the reference's own search row is a bare
     cell with one hairline under it, which is the pair the user asked for. */
  assert.match(search, /border:\s*0/u);
  assert.match(search, /border-bottom:\s*1px solid var\(--ccd-border-soft\)/u);
  assert.match(search, /background:\s*transparent/u);
  /* The corner is reset rather than rounded away in an inherited sheet: a bare
     line has no corner to round. */
  assert.match(search, /border-radius:\s*0/u);
  assert.match(search, /height:\s*28px/u);
  assert.match(search, /margin:\s*0 -8px 4px/u);
  assert.match(search, /width:\s*calc\(100% \+ 16px\)/u);
  assert.equal(inlineOf(search, 'padding'),
    inlineOf(ruleFor(menus, '.ccd-model-options button:not(.ccd-model-pin)').body, 'padding')
    + Math.abs(inlineOf(search, 'margin')));
});

test('the search cell paints no ring, and its hint text is muted', () => {
  /* §七's ring is what turned this cell into a blue frame: the panel focuses
     the field the moment the card opens. The user's rule replaces it with the
     caret, so no outline may reach the field under either focus spelling. */
  const focus = controls.filter(rule => /\.ccd-model-search:focus/u.test(rule.selector));
  assert.equal(focus.length, 1, 'one rule states the field’s focus');
  for (const state of [':focus', ':focus-visible']) {
    assert.ok(focus[0]?.selector.includes(`.ccd-model-search${state}`), focus[0]?.selector ?? '');
  }
  assert.match(focus[0]?.body ?? '', /outline:\s*none/u);
  /* The empty field shows the host's search string as a muted hint (added
     with the pricing hints), and the same string stays its accessible name. */
  const hints = controls.filter(rule => rule.selector.includes('::placeholder'));
  assert.deepEqual(hints.map(rule => rule.selector), ['.ccd-model-search::placeholder']);
  assert.match(hints[0]?.body ?? '', /color:\s*var\(--ccd-text-placeholder\)/u);
  const component = read('../src/client/features/model-controls/ModelControls.tsx');
  assert.match(component, /placeholder=\{t\('search\.placeholder'\)\}/u);
  assert.match(component, /aria-label=\{t\('search\.placeholder'\)\}/u);
});

test('the cells that are not choices wear the rows’ geometry', () => {
  const body = ruleFor(controls, '.ccd-model-note').body;
  assert.match(body, /padding:\s*2px 8px/u);
  assert.match(body, /line-height:\s*20px/u);
  assert.match(body, /margin:\s*0/u);
  const retry = ruleFor(controls, '.ccd-model-retry').body;
  assert.match(retry, /color:\s*var\(--ccd-accent\)/u);
  /* The retry is a flat label: no box of its own, on the card or in the alert
     that floats above it. */
  assert.match(retry, /border:\s*0/u);
  assert.match(retry, /background:\s*none/u);
});

test('selection adds a hover fill only in the dark theme', () => {
  const selected = controls.filter(rule => /aria-pressed/u.test(rule.selector));
  assert.deepEqual(selected.map(rule => rule.selector), [
    'html[data-dsh-ccd-style="true"] body[data-ds-dark-theme] .ccd-model-options button[aria-pressed="true"]',
  ]);
  assert.equal(selected[0]?.body.trim(), 'background: var(--ccd-hover);');
  assert.deepEqual(controls.filter(rule => /--ccd-selected/u.test(rule.body)), []);
  /* No weight on any row; only the Composer's two chips step up to 500. */
  const weights = controls.filter(rule => /font-weight/u.test(rule.body));
  assert.deepEqual(weights.map(rule => rule.selector), ['.ccd-model-trigger, .ccd-effort-trigger']);
  assert.match(weights[0]?.body ?? '', /font-weight:\s*500/u);
});

test('the card’s model names keep the chosen-value ink through the row’s cascade', () => {
  /* The Composer's tool row paints every button in it with secondary grey at
     0-2-2, so the card's rows only stay black under this guarded selector. */
  const ink = exactRule(controls,
    'html[data-dsh-ccd-style="true"] .ccd-model-controls .ccd-model-trigger,'
    + ' html[data-dsh-ccd-style="true"] .ccd-model-controls .ccd-model-options button').body;
  assert.match(ink, /color:\s*var\(--ccd-text-strong\)/u);
});

test('the chosen row’s mark is the accent check, on the seat that holds a glyph', () => {
  const accent = tokens.filter(rule => rule.selector.includes('.ccd-model-options button')
    && rule.body.includes('var(--ccd-accent)'));
  assert.equal(accent.length, 1, 'one rule recolours the card’s mark');
  const selector = accent[0]?.selector ?? '';
  assert.ok(selector.includes('button[aria-pressed="true"] > span[aria-hidden="true"]'), selector);
  assert.ok(selector.includes('span[aria-hidden="true"]:not(:empty)'), selector);
  /* Ink only: the rule must not turn the mark into a filled or weighted cell. */
  assert.ok(!/background|box-shadow|font-weight|border/u.test(accent[0]?.body ?? ''), accent[0]?.body ?? '');
});

