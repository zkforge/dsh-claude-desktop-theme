import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { findChrome, withPage } from '../scripts/lib/headless-chrome.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
findChrome();

// 89k of 1M with a 33k automatic compaction buffer and four drill-down groups.
const SOURCE = `{
  window: 1000000, used: 89000, systemTokens: 4600, toolsTokens: 80480,
  tools: [['mcp__ccd__read', 48000], ['bash', 32480]],
  messageTokens: 3942, skillTokens: 3600, fileTokens: 342,
  /* 1,000,000 − 33,000, so the reserved row reads the reference's 3.3%. */
  compaction: 967000,
}`;

test('the ring cancels delayed hints and opens a compact, accessible context breakdown', {
  timeout: 30000,
}, async () => {
  const bundle = await build({
    stdin: { resolveDir: root, loader: 'tsx', contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {ContextPanel} from './src/client/features/context-panel/ContextPanel.tsx';
      import {mountComposerStatusOrder} from './src/client/compat/composer-status-order.ts';
      window.releaseMeter = mountComposerStatusOrder(document, error => { throw error; });
      import {contextBreakdown} from './src/shared/context.ts';
      let root, state;
      const listeners = new Set();
      const port = {
        getSnapshot: () => state,
        subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
        close: () => { state = {...state, open: false, expanded: false}; listeners.forEach(listener => listener()); },
        toggleExpanded: () => { state = {...state, expanded: !state.expanded}; listeners.forEach(listener => listener()); },
      };
      window.openPanel = (override) => {
        const anchor = document.getElementById('ring');
        state = {
          open: true, anchor, breakdown: contextBreakdown(override ?? ${SOURCE}),
          mcp: [['mcp__ccd__read', 48000]], tools: [['bash', 32480]],
          files: [['AGENTS.md', 342]], skills: [['grilling', 3600]], expanded: true,
        };
        if (root) listeners.forEach(listener => listener());
        else {
          root = createRoot(document.getElementById('overlay'));
          root.render(React.createElement(ContextPanel, {port}));
        }
      };
    ` },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
  });
  /* The card carries `data-menu-material`, so the shared surface sheet is what
     fills it — the same one the model and view-options cards sit on. */
  const styles = (await Promise.all([
    'src/client/theme/tokens.css', 'src/client/theme/menus.css', 'src/client/theme/composer.css',
    'src/client/features/context-panel/context-panel.css',
  ].map(path => readFile(join(root, path), 'utf8')))).join('\n');
  const profile = await mkdtemp(join(tmpdir(), 'ccd-context-panel-test-'));
  try {
    await withPage({ url: 'about:blank', width: 1000, height: 700, scale: 2, profile }, async page => {
      await page.evaluate(`document.documentElement.lang='en';document.documentElement.setAttribute('data-dsh-ccd-style','true');document.body.innerHTML='<button id="ring" class="y0jqnG_trigger" aria-label="Context 9%" aria-haspopup="dialog" aria-expanded="false" style="position:fixed;right:40px;bottom:40px;width:26px;height:20px"><svg width="14" height="14"><circle class="y0jqnG_fill" cx="7" cy="7" r="5.5" /></svg></button><div role="tooltip">Context 9%</div><div id="overlay"></div>';const style=document.createElement('style');style.textContent=${JSON.stringify(styles)};document.head.append(style);`);
      await page.evaluate(bundle.outputFiles[0].text);
      const pause = () => page.evaluate('new Promise(resolve=>setTimeout(resolve,70))');
      const rect = selector => page.evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}})()`);
      const open = async () => { await page.evaluate('window.openPanel()'); await pause(); };

      // DSH portals a tooltip with the ring's accessible label to body.
      const visibility = () => page.evaluate("getComputedStyle(document.querySelector('[role=tooltip]')).visibility");
      const enter = () => page.evaluate("document.querySelector('#ring').dispatchEvent(new PointerEvent('pointerenter'))");
      const clickRing = () => page.evaluate("document.querySelector('#ring').click()");
      const waitForHint = () => page.evaluate('new Promise(resolve=>setTimeout(resolve,600))');
      assert.equal((await rect('#ring svg')).width, 14);
      await enter();
      await pause();
      assert.equal(await visibility(), 'hidden');
      await clickRing();
      await waitForHint();
      assert.equal(await visibility(), 'hidden', 'click cancels a pending hint');
      await enter();
      await waitForHint();
      assert.equal(await visibility(), 'visible');
      await clickRing();
      assert.equal(await visibility(), 'hidden', 'click hides a visible hint immediately');

      await open();
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-panel]').matches(':popover-open')`), true);
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-head]').textContent`), 'Context9% used89k / 1M');
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-head]').getAttribute('aria-expanded')`), 'true');
      assert.equal(await page.evaluate(`document.querySelector('.ccd-context-threshold').textContent`), 'Auto-compact threshold967k');
      await page.evaluate(`document.querySelector('.ccd-context-threshold').click()`);
      await pause();
      assert.equal(await page.evaluate(`document.querySelector('.ccd-context-hint') === null`), true);
      assert.equal(await page.evaluate(`document.querySelector('.ccd-context-threshold').getAttribute('aria-expanded')`), 'false');

      /* Geometry: the reference's card, at the reference's own measurements. */
      const panel = await rect('[data-ccd-context-panel]');
      const ring = await rect('#ring');
      const bar = await rect('[data-ccd-context-bar]');
      const head = await rect('[data-ccd-context-head]');
      const surface = await page.evaluate(`(()=>{const s=getComputedStyle(document.querySelector('[data-ccd-context-panel]'));return{radius:s.borderRadius,border:s.borderTopWidth}})()`);
      assert.equal(panel.width, 362);
      assert.equal(surface.radius, '16px');
      assert.equal(surface.border, '1px');
      assert.equal(bar.height, 4);
      assert.equal(Math.round(panel.right - ring.right), -4, 'the panel aligns to the ring artwork');
      assert.equal(Math.round(ring.top - panel.bottom), 8, 'the reference hangs it 8px above the ring');
      assert.equal(Math.round(head.top - panel.top), 9, '8px of padding plus the card’s own outline');
      assert.equal(Math.round(bar.left - panel.left), 17, '16px of padding plus the outline');
      assert.equal(Math.round(panel.right - bar.right), 17);

      /* The bar: weights rather than a percentage column, with the reference's
         own gaps — and the categories that round to nothing left out. */
      assert.deepEqual(await page.evaluate(`Array.from(document.querySelectorAll('[data-ccd-context-bar] [data-ccd-context-seg]'),n=>n.getAttribute('data-ccd-context-seg'))`),
        ['mcp', 'tools', 'autocompact'], 'the slivers under 2px are dropped, exactly as the reference drops them');
      const seg = await rect('[data-ccd-context-seg="mcp"]');
      const next = await rect('[data-ccd-context-seg="tools"]');
      const reserved = await rect('[data-ccd-context-seg="autocompact"]');
      assert.equal(Math.round(seg.left - bar.left), 0, 'the used group starts at the track’s own left edge');
      assert.equal(Math.round(next.left - seg.right), 1, 'used segments are 1px apart');
      assert.equal(Math.round(reserved.left - next.right), 1, 'buffer uses the same gap');
      assert.equal(Math.round(seg.width), 16, '48k of 1M of a 328px bar');
      assert.equal(Math.round(reserved.width), 11, '33k of 1M');
      assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('[data-ccd-context-seg="mcp"]')).backgroundColor`), 'rgb(245, 115, 43)');
      assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('[data-ccd-context-bar]')).backgroundColor`), 'rgb(238, 238, 238)',
        'the track is the free-space colour');

      await page.evaluate(`document.querySelector('[data-ccd-context-head]').click()`);
      await pause();
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-row]') === null`), true);
      await page.evaluate(`document.querySelector('[data-ccd-context-head]').click()`);
      await pause();
      assert.deepEqual(await page.evaluate(`Array.from(document.querySelectorAll('[data-ccd-context-row]'),n=>n.getAttribute('data-ccd-context-row'))`),
        ['mcp', 'tools', 'system', 'skills', 'memory', 'autocompact', 'free'],
        'the reference’s own order — its session had no conversation tokens yet, so that row is not drawn');
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-row="free"]').textContent`), 'Available space878k87.8%');
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-row="mcp"]').textContent`), 'MCP tools48k4.8%');
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-head]').getAttribute('aria-expanded')`), 'true');
      const row = await rect('[data-ccd-context-row="mcp"]');
      const swatch = await rect('[data-ccd-context-row="mcp"] i');
      assert.equal(row.height, 24);
      assert.equal(swatch.width, 10);
      assert.equal(swatch.height, 10);
      /* The percentage column ends at the content edge, which is what puts the
         token column 56px in from it. */
      const tokens = await page.evaluate(`(()=>{const r=document.querySelector('[data-ccd-context-row="mcp"] .ccd-context-tokens').getBoundingClientRect();const p=document.querySelector('[data-ccd-context-row="mcp"] .ccd-context-percent').getBoundingClientRect();return{tokens:r.right,percent:p.right}})()`);
      assert.equal(Math.round(panel.right - 17 - tokens.percent), 0, 'the percentage column is flush with the content edge');
      assert.equal(Math.round(panel.right - 17 - tokens.tokens), 56, 'the token column ends 56px in');

      /* The drill-down groups: only the categories that have rows. */
      assert.deepEqual(await page.evaluate(`Array.from(document.querySelectorAll('[data-ccd-context-group] .ccd-context-group-head'),n=>n.textContent)`),
        ['MCP tools1', 'System tools1', 'Skills1', 'Memory files1']);
      const groupStates = () => page.evaluate(`Array.from(document.querySelectorAll('.ccd-context-group-head'), n => n.ariaExpanded)`);
      assert.deepEqual(await groupStates(), ['true','false','false','false']);
      assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('.ccd-context-group-head')).borderRadius`), '8px');
      await page.evaluate(`document.querySelectorAll('.ccd-context-group-head[aria-expanded=false]').forEach(n=>n.click())`);
      await pause();
      assert.equal(await page.evaluate(`document.querySelector('.ccd-context-detail .ccd-context-label').textContent`), 'ccd · read',
        'an MCP tool is named by its server and its own name');
      assert.equal(await page.evaluate(`document.querySelectorAll('.ccd-context-detail-row').length`), 4);
      const detail = await rect('.ccd-context-detail-row');
      assert.equal(detail.height, 24, 'detail and value rows share the same rhythm');
      const head2 = await rect('.ccd-context-group-head');
      assert.equal(head2.height, 24);

      await page.evaluate(`document.querySelector('.ccd-context-group-head').click()`);
      await pause();
      assert.equal(await page.evaluate(`document.querySelectorAll('.ccd-context-detail-row').length`), 3,
        'a group head folds its own rows away');
      assert.equal(await page.evaluate(`document.querySelector('.ccd-context-group-head').getAttribute('aria-expanded')`), 'false');

      /* Dismissal: Escape puts the panel away and hands focus back to the ring. */
      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape' });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape' });
      await pause();
      assert.equal(await page.evaluate(`!!document.querySelector('[data-ccd-context-panel]')`), false);
      assert.equal(await page.evaluate(`document.activeElement.id`), 'ring');

      await open();
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-head]').getAttribute('aria-expanded')`), 'true');
      assert.deepEqual(await groupStates(), ['true','false','false','false'], 'reopening resets disclosure');
      assert.equal(await page.evaluate(`document.querySelector('.ccd-context-hint') !== null`), true);
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 5, y: 5, button: 'left', clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 5, y: 5, button: 'left', clickCount: 1 });
      await pause();
      assert.equal(await page.evaluate(`!!document.querySelector('[data-ccd-context-panel]')`), false, 'a pointer outside puts it away');

      await page.evaluate(`window.openPanel({window:1000000, used:216700, systemTokens:1953, toolsTokens:7921,
        tools:[['bash',561]], messageTokens:130000, skillTokens:2204, fileTokens:1785, compaction:null})`);
      await pause();
      assert.deepEqual(await page.evaluate(`Array.from(document.querySelectorAll('[data-ccd-context-row]'),n=>n.getAttribute('data-ccd-context-row'))`),
        ['messages','tools','skills','system','memory','free'], 'largest first, free space last');
      const last = await rect('[data-ccd-context-row="memory"]');
      const free = await rect('[data-ccd-context-row="free"]');
      assert.equal(free.top, last.bottom, 'no blank row before available space');
      assert.equal(await page.evaluate(`document.querySelector('.ccd-context-threshold') === null`), true);
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-row="residual"]') === null`), true,
        'the popup omits estimate drift even when the sampled and heuristic readings differ');
      assert.equal(await page.evaluate(`Array.from(document.querySelectorAll('[data-ccd-context-bar] [data-ccd-context-seg]'),n=>n.getAttribute('data-ccd-context-seg')).includes('messages')`), true,
        'the conversation is a real segment');
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-row="messages"]').textContent`),
        'Messages126k12.6%', 'the conversation is the host’s own surface minus the two re-derived shares');
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-figures]').textContent`), '216.7k / 1M',
        'the header stays the ring’s own reading however the rows divide it');

      await page.evaluate("document.documentElement.lang='zh-CN'");
      await open();
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-head]').textContent`), '上下文已使用 9%8.9万 / 100万');
      await page.evaluate("document.getElementById('ring').style.bottom='420px'");
      await pause();
      assert.equal(await page.evaluate(`(() => {
        const body = document.querySelector('.ccd-context-scroll');
        return body.scrollHeight > body.clientHeight && getComputedStyle(body).overflowY === 'auto';
      })()`), true, 'a short viewport scrolls inside the frame');
      assert.ok((await rect('[data-ccd-context-panel]')).top >= 12);
      await page.evaluate('window.releaseMeter()');
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-context-tooltip]') === null`), true);

      /* Dark theme: the same seven categories, retinted for the card. */
      await page.evaluate(`document.body.setAttribute('data-ds-dark-theme','')`);
      await open();
      assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('[data-ccd-context-panel]')).backgroundColor`), 'rgb(34, 34, 34)');
      assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('[data-ccd-context-seg="mcp"]')).backgroundColor`), 'rgb(240, 136, 90)');
      assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('[data-ccd-context-bar]')).backgroundColor`), 'rgb(63, 63, 59)');
    });
  } finally { await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
