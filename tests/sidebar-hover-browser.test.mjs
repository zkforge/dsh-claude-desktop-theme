import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';
import { findChrome, withPage } from '../scripts/lib/headless-chrome.mjs';

let chrome;
try { chrome = findChrome(); } catch { /* Chrome enables browser coverage. */ }

test('sidebar hover overlays the content, closes on exit, and can be pinned', {
  skip: chrome ? false : 'Chrome unavailable', timeout: 20_000,
}, async () => {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      import { mountSidebarHover } from './src/client/compat/sidebar-hover.ts';
      const frame = document.querySelector('main > div');
      const opener = document.querySelector('#opener');
      const sidebar = document.querySelector('aside');
      const toggle = () => {
        const collapsed = frame.toggleAttribute('data-sidebar-collapsed');
        frame.style.gridTemplateColumns = collapsed ? '0px minmax(0px, 1fr) 100px' : '280px minmax(0px, 1fr) 100px';
        opener.hidden = !collapsed;
        sidebar.hidden = collapsed;
      };
      for (const button of document.querySelectorAll('button')) button.addEventListener('click', toggle);
      window.dispose = mountSidebarHover(document, toggle);
    ` },
    bundle: true, write: false,
  });
  const styles = await readFile('src/client/features/sidebar/sidebar.css', 'utf8');
  const profile = await mkdtemp(join(tmpdir(), 'ccd-sidebar-hover-'));
  try {
    await withPage({ url: 'about:blank', width: 900, height: 500, profile }, async page => {
      await page.evaluate(`
        document.documentElement.dataset.dshCcdStyle='true';
        document.documentElement.dataset.platform='darwin';
        document.body.innerHTML='<main data-slot="root"><div class="_6Qf49G_frame" data-sidebar-collapsed style="grid-template-columns:0px minmax(0px, 1fr) 100px"><aside class="_6Qf49G_sidebarCol" hidden><div class="_3WPZCG_root"><button class="_3WPZCG_toggle" data-sidebar-toggle>Toggle</button></div></aside><div id="content"></div><button id="opener" data-sidebar-opener>Open</button></div></main>';
        const style=document.createElement('style');
        style.textContent=${JSON.stringify(styles)}+'body{margin:0}main>div{display:grid;position:relative;height:100vh}aside{grid-area:1/1}#content{grid-area:1/2}#opener{position:absolute;top:13px;left:88px;width:24px;height:24px}';
        document.head.append(style);
        ${bundle.outputFiles[0].text}
      `);
      const move = (x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      const state = () => page.evaluate(`[
        document.querySelector('main > div').hasAttribute('data-sidebar-collapsed'),
        document.querySelector('main > div').hasAttribute('data-ccd-sidebar-hover'),
        document.querySelector('#content').getBoundingClientRect().left,
        document.querySelector('aside').getBoundingClientRect().width,
      ]`);
      const waitForHover = () => page.evaluate('new Promise(resolve=>setTimeout(resolve,250))');
      await move(100, 25);
      await move(430, 50);
      await waitForHover();
      assert.deepEqual(await state(), [true, false, 0, 0]);

      await move(100, 25);
      await waitForHover();
      assert.deepEqual(await state(), [false, true, 0, 280]);
      // Electron can omit the related target when crossing a native drag region.
      await page.evaluate(`document.querySelector('[data-sidebar-toggle]').dispatchEvent(new PointerEvent('pointerout', {
        bubbles: true, pointerType: 'mouse', relatedTarget: null, clientX: 100, clientY: 40,
      }))`);
      assert.deepEqual(await state(), [false, true, 0, 280], 'leaving the button within the drawer keeps it open');
      await move(250, 200);
      assert.deepEqual(await state(), [false, true, 0, 280]);
      await move(430, 200);
      assert.deepEqual(await state(), [true, false, 0, 0]);

      await move(100, 25);
      await waitForHover();
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 100, y: 25, button: 'left', clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 100, y: 25, button: 'left', clickCount: 1 });
      await move(430, 200);
      assert.deepEqual(await state(), [false, false, 280, 280]);
      await page.evaluate(`document.documentElement.setAttribute('data-ccd-interface-motion', '');
        document.querySelector('[data-sidebar-toggle]').click()`);
      await move(100, 25);
      await waitForHover();
      const leaving = () => page.evaluate(`document.querySelector('main > div').hasAttribute('data-ccd-sidebar-leaving')`);
      assert.equal(await page.evaluate("document.querySelector('aside').getAnimations().length"), 1);
      await page.evaluate(`for (const x of [430, 250]) {
        document.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: x, clientY: 200 }));
      }`);
      assert.equal(await leaving(), false, 'quick reentry reverses the existing animation');
      await waitForHover();
      assert.deepEqual(await state(), [false, true, 0, 280]);
      await page.evaluate(`document.dispatchEvent(new PointerEvent('pointermove', {
        pointerType: 'mouse', clientX: 430, clientY: 200,
      }))`);
      assert.equal(await leaving(), true);
      assert.equal(await page.evaluate("getComputedStyle(document.querySelector('aside')).pointerEvents"), 'none');
      await waitForHover();
      assert.deepEqual(await state(), [true, false, 0, 0]);
      await page.evaluate('window.dispose()');
    });
  } finally {
    await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 });
  }
});
