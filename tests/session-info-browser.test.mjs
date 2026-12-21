import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findChrome, withPage } from '../scripts/lib/headless-chrome.mjs';
import { sessionInfoDemo, mountSessionInfoDemo } from '../scripts/lib/session-info-demo.mjs';

findChrome();

test('expanding the tool list keeps the information columns fixed when scrollbars appear', { timeout: 30000 }, async () => {
  const demo = await sessionInfoDemo();
  const profile = await mkdtemp(join(tmpdir(), 'ccd-session-info-gutter-'));
  try {
    await withPage({ url: 'about:blank', width: 1392, height: 932, profile, hideScrollbars: false }, async page => {
      await mountSessionInfoDemo(page, demo);
      const read = () => page.evaluate(`(() => {
        const card=document.querySelector('.ccd-info-surface'), row=card.querySelector('.ccd-info-headline');
        return { scrolls:card.scrollHeight>card.clientHeight, width:row.getBoundingClientRect().width };
      })()`);
      await page.evaluate(`(() => {
        const card=document.querySelector('.ccd-info-surface');
        card.style.maxHeight=[...card.children].reduce((height,section)=>height+section.offsetHeight,0)+8+'px';
        const style=document.createElement('style');
        style.textContent='.ccd-info-surface{scrollbar-width:auto}.ccd-info-surface::-webkit-scrollbar{width:12px}';
        document.head.append(style);
      })()`);
      const before = await read();
      await page.evaluate(`document.querySelector('.ccd-info-group summary').click()`);
      const after = await read();
      assert.equal(before.scrolls, false);
      assert.equal(after.scrolls, true);
      assert.equal(after.width, before.width);
    });
  } finally { await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('retained right panels from inactive sessions do not cover the active transcript', {
  timeout: 30000,
}, async () => {
  const demo = await sessionInfoDemo();
  const profile = await mkdtemp(join(tmpdir(), 'ccd-session-info-retained-'));
  try {
    await withPage({ url: 'about:blank', width: 1392, height: 932, scale: 2, profile }, async page => {
      await mountSessionInfoDemo(page, demo);
      await page.evaluate(`document.querySelector('[data-conversation-scroll]').innerHTML='<p id="reading-column">正文应在卡片左侧保持完整可读。</p>'`);
      for (const { mode, owner, hidden } of ['push', 'fullscreen'].flatMap(mode => [
        { mode, owner: 'other', hidden: true },
        { mode, owner: 'demo', hidden: true },
        { mode, owner: 'other', hidden: false },
      ])) {
        await page.evaluate(`(() => {
          document.getElementById('retained-session')?.remove();
          const session=document.createElement('div');
          session.id='retained-session';session.hidden=${hidden};
          session.innerHTML='<div data-sidebar-right-session="${owner}" data-sidebar-right-panel="${mode}" data-sidebar-right-open></div>';
          document.body.append(session);
        })()`);
        await page.evaluate('new Promise(resolve=>setTimeout(resolve,100))');
        const layout = await page.evaluate(`(() => {
          const chat=document.getElementById('chat'),rail=document.querySelector('[data-ccd-session-cards]');
          const textRight=document.getElementById('reading-column').getBoundingClientRect().right;
          return {mode:chat.getAttribute('data-ccd-session-info'),padding:getComputedStyle(chat).paddingRight,visible:!!rail,
            unobscured:rail!==null&&textRight<=rail.firstElementChild.getBoundingClientRect().left};
        })()`);
        assert.equal(layout.mode, 'rail', `${mode}, owner=${owner}, hidden=${hidden}: inactive panels must not change the active chat layout`);
        assert.equal(layout.padding, '316px', 'cards retain a separate column for readable chat');
        assert.equal(layout.visible, true, 'an inactive fullscreen panel must not hide the active cards');
        assert.equal(layout.unobscured, true, 'the text column ends before the cards begin');
      }
      await page.evaluate(`document.querySelector('#retained-session > div').setAttribute('data-sidebar-right-session','demo')`);
      await page.evaluate('new Promise(resolve=>setTimeout(resolve,100))');
      assert.equal(await page.evaluate('window.demo.port.getSnapshot().visible'), false, 'the active fullscreen panel still takes priority');
      await page.evaluate(`document.getElementById('retained-session').setAttribute('aria-hidden','true')`);
      await page.evaluate('new Promise(resolve=>setTimeout(resolve,100))');
      assert.equal(await page.evaluate(`document.getElementById('chat').getAttribute('data-ccd-session-info')`), 'rail', 'hiding a retained panel restores the rail immediately');
      await page.evaluate('window.demo.dispose()');
    });
  } finally { await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('session cards follow data, overlay chat beside tools, reorder and clean up', {
  timeout: 30000,
}, async () => {
  const demo = await sessionInfoDemo();
  const profile = await mkdtemp(join(tmpdir(), 'ccd-session-info-'));
  try {
    await withPage({ url: 'about:blank', width: 1392, height: 932, scale: 2, profile }, async page => {
      await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
      await mountSessionInfoDemo(page, demo);
      const pause = () => page.evaluate('new Promise(resolve=>setTimeout(resolve,100))');
      const text = () => page.evaluate(`document.querySelector('[data-ccd-session-cards]')?.textContent??''`);
      assert.match(await text(), /200k/);
      assert.match(await text(), /75\.0%/);
      assert.match(await text(), /75\.0 tok\/s/);
      assert.match(await text(), /main/);
      await page.evaluate(`window.environmentStatus=404;window.demo.port.retry()`); await pause();
      assert.match(await text(), /需重启 DSH/);
      await page.evaluate(`window.environmentStatus=200;window.environmentWorktree=true;window.environmentCwd='/demo/desktop-theme/worktrees/a-very-long-worktree-checkout-directory';window.demo.port.retry()`); await pause();
      assert.match(await text(), /独立工作树/);
      const path = await page.evaluate(`(()=>{const v=document.querySelector('[aria-label="工作目录"]').parentElement;
        const value=v.querySelector('.ccd-info-text'),r=value.getBoundingClientRect();value.focus();return {height:r.height,overflow:value.scrollWidth>value.clientWidth};})()`);
      assert.equal(path.height, 22);
      assert.equal(path.overflow, true);
      await page.evaluate('new Promise(resolve=>setTimeout(resolve,450))');
      const tip = await page.evaluate(`(()=>{const t=document.querySelector('.ccd-info-tooltip');return{open:t.matches(':popover-open'),text:t.textContent,bg:getComputedStyle(t).backgroundColor};})()`);
      assert.equal(tip.open, true);
      assert.match(tip.text, /a-very-long-worktree-checkout-directory/);
      assert.equal(tip.bg, 'rgb(17, 17, 17)');
      await page.evaluate(`document.activeElement.blur()`); await pause();
      assert.equal(await page.evaluate(`document.querySelectorAll('[data-ccd-info-card="usage"] .ccd-info-value [tabindex], [data-ccd-info-card="usage"] [title]').length`), 0,
        'session usage values and its collapsed summary have no tooltip');
      await page.evaluate(`document.querySelector('[data-ccd-info-card="usage"] .ccd-info-value .ccd-info-text').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))`);
      await page.evaluate('new Promise(resolve=>setTimeout(resolve,450))');
      assert.equal(await page.evaluate(`document.querySelector('.ccd-info-tooltip')===null`), true);
      const toggle = `.ccd-session-info-toggle`;
      assert.equal(await page.evaluate(`document.querySelector('${toggle}').getAttribute('aria-pressed')`), 'true');
      assert.equal(await page.evaluate(`document.querySelector('${toggle}').hasAttribute('title')`), false);
      const geometry = await page.evaluate(`(()=>{const b=document.querySelector('${toggle}'),t=document.querySelector('[data-ccd-header-view="terminal"]');
        const s=getComputedStyle(b),r=b.getBoundingClientRect(),other=t.getBoundingClientRect(),divider=getComputedStyle(b,'::after');
        return {width:r.width,otherWidth:other.width,height:r.height,otherHeight:other.height,bg:s.backgroundColor,divider:divider.content};})()`);
      assert.equal(geometry.width, geometry.otherWidth);
      assert.equal(geometry.height, geometry.otherHeight);
      assert.equal(geometry.bg, 'rgb(233, 233, 233)');
      assert.equal(geometry.divider, 'none');
      await page.evaluate(`document.querySelector('${toggle}').click()`); await pause();
      assert.equal(await text(), '');
      assert.equal(await page.evaluate(`document.querySelector('${toggle}').getAttribute('aria-pressed')`), 'false');
      await page.evaluate(`document.getElementById('chat').style.width='1000px'`); await pause();
      assert.equal(await text(), '', 'manual close survives a resize');
      await page.evaluate(`document.querySelector('${toggle}').click()`); await pause();
      assert.match(await text(), /会话用量/);
      assert.equal(await page.evaluate(`document.getElementById('chat').hasAttribute('data-ccd-session-info')`), true);
      assert.equal(await page.evaluate(`getComputedStyle(document.getElementById('chat')).paddingRight`), '316px');
      const railGeometry = await page.evaluate(`(()=>{const rail=document.querySelector('[data-ccd-session-cards]'),card=rail.firstElementChild,scroll=document.querySelector('[data-conversation-scroll]');
        const r=rail.getBoundingClientRect(),c=card.getBoundingClientRect(),s=scroll.getBoundingClientRect(),body=document.getElementById('chat').getBoundingClientRect();
        return{top:c.top-body.top,bottom:body.bottom-c.bottom,insetLeft:c.left-r.left,insetRight:r.right-c.right,scrollRight:s.right-r.right,
          edge:body.right-s.right,width:c.width,shadow:getComputedStyle(card).boxShadow};})()`);
      assert.equal(railGeometry.top, 0);
      assert.equal(railGeometry.bottom, 0);
      assert.equal(railGeometry.insetLeft, 0);
      assert.equal(railGeometry.insetRight, 0);
      assert.equal(railGeometry.width, 308);
      assert.equal(railGeometry.shadow, 'none');
      const sections = await page.evaluate(`[...document.querySelector('.ccd-info-surface').children].map(section=>({
        divider:getComputedStyle(section,'::before').height, border:getComputedStyle(section).borderTopWidth
      }))`);
      assert.deepEqual(sections, [
        { divider: 'auto', border: '0px' }, { divider: '1px', border: '0px' }, { divider: '1px', border: '0px' },
      ], 'one outer surface with two section dividers');
      assert.equal(railGeometry.scrollRight, 6, 'the native chat scrollbar is beyond the cards');
      assert.equal(railGeometry.edge, 2);
      assert.match(await text(), /MCP 工具/);
      assert.match(await text(), /92k \/ 200k/);
      await page.evaluate(`document.querySelector('.ccd-info-group summary').click()`); await pause();
      assert.match(await text(), /docs · search/);
      await page.evaluate(`document.querySelectorAll('.ccd-info-group').forEach(group=>{group.open=true})`); await pause();
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-session-cards]').firstElementChild.getBoundingClientRect().width`),
        railGeometry.width, 'expanding context details preserves card width');
      const links = await page.evaluate(`(()=>{const links=[...document.querySelectorAll('.ccd-info-link')];
        links.forEach(link=>link.click());return {names:links.map(link=>link.textContent),line:getComputedStyle(links.at(-1)).textDecorationLine}})()`);
      const worktree = '/demo/desktop-theme/worktrees/a-very-long-worktree-checkout-directory';
      assert.deepEqual(links.names, [worktree, 'code-review', 'office-pdf', 'AGENTS.md', '~/.dsh/AGENTS.md'], 'tools and unresolved roots stay plain text');
      assert.equal(links.line, 'underline');
      await pause();
      assert.deepEqual(await page.evaluate(`window.opened`), [
        'tab:files',
        // 0.3 addresses the resolved absolute path, so the root repeats.
        `dsh-resource://file/session/demo/${worktree}/AGENTS.md`,
        'dsh-resource://file/session/demo//home/demo/.dsh/AGENTS.md',
        'dsh-resource://file/session/demo//skills/code-review/SKILL.md',
        'dsh-resource://file/session/demo//app/office-skills/office-pdf/SKILL.md',
      ]);
      await page.evaluate(`document.querySelectorAll('.ccd-info-group').forEach(group=>{group.open=false})`); await pause();
      await page.evaluate(`document.querySelector('.ccd-info-grip').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))`); await pause();
      assert.match(await page.evaluate(`document.querySelector('.ccd-info-toggle').textContent`), /上下文/);
      const drag = await page.evaluate(`(()=>{const surface=document.querySelector('.ccd-info-surface'),card=surface.querySelector('[data-ccd-info-card="usage"]'),label=card.querySelector('.ccd-info-value > span'),r=label.getBoundingClientRect(),first=surface.firstElementChild.getBoundingClientRect();window.dragCard=card;
        return {x:r.left+r.width/2,y:r.top+r.height/2,destination:first.top+30,top:card.getBoundingClientRect().top};})()`);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: drag.x, y: drag.y });
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: drag.x, y: drag.y, button: 'left', buttons: 1, clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: drag.x + 24, y: drag.destination, buttons: 1 });
      await pause();
      const moved = await page.evaluate(`({moving:window.dragCard.hasAttribute('data-ccd-info-moving'),top:window.dragCard.getBoundingClientRect().top,same:window.dragCard===document.querySelector('[data-ccd-info-card="usage"]')})`);
      assert.equal(moved.moving, true);
      assert.equal(moved.same, true, 'the actual section follows the pointer');
      assert.ok(Math.abs(moved.top - drag.top - (drag.destination - drag.y)) < 2);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: drag.x + 24, y: drag.destination, button: 'left', buttons: 0, clickCount: 1 });
      await pause();
      assert.equal(await page.evaluate(`document.querySelector('.ccd-info-surface').firstElementChild.getAttribute('data-ccd-info-card')`), 'usage');
      const cancel = await page.evaluate(`(()=>{const r=document.querySelector('[data-ccd-info-card="usage"] .ccd-info-header').getBoundingClientRect();return{x:r.left+20,y:r.top+16}})()`);
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cancel.x, y: cancel.y, button: 'left', buttons: 1, clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cancel.x, y: cancel.y + 150, buttons: 1 });
      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cancel.x, y: cancel.y + 150, button: 'left', buttons: 0, clickCount: 1 });
      await pause();
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-info-dragging]')===null&&document.querySelector('.ccd-info-surface').firstElementChild.getAttribute('data-ccd-info-card')==='usage'`), true,
        'Escape restores the order and removes drag geometry');
      await page.evaluate(`document.getElementById('chat').style.width='750px'`); await pause();
      assert.equal(await text(), '');
      assert.equal(await page.evaluate(`document.getElementById('chat').hasAttribute('data-ccd-session-info')`), false);
      await page.evaluate(`document.querySelector('${toggle}').click()`); await pause();
      assert.equal(await page.evaluate("document.getElementById('chat').dataset.ccdSessionInfo"), 'overlay', 'the narrow toggle opens without shrinking the transcript');
      await page.evaluate(`document.getElementById('chat').style.width='1100px'`); await pause();
      assert.match(await text(), /会话用量/);
      await page.evaluate(`const panel=document.createElement('aside');panel.id='native-rightbar';panel.setAttribute('data-sidebar-right-session','demo');panel.setAttribute('data-sidebar-right-panel','push');panel.setAttribute('data-sidebar-right-open','');document.body.append(panel);document.getElementById('chat').style.width='750px'`); await pause();
       assert.match(await text(), /会话用量/, 'opening native tools keeps information cards available');
       const overlay = await page.evaluate(`(()=>{const chat=document.getElementById('chat'),rail=document.querySelector('[data-ccd-session-cards]'),card=rail.firstElementChild;
         const r=rail.getBoundingClientRect(),b=chat.getBoundingClientRect(),c=card.getBoundingClientRect(),s=document.querySelector('[data-conversation-scroll]').getBoundingClientRect();
         return {mode:chat.getAttribute('data-ccd-session-info'),padding:getComputedStyle(chat).paddingRight,scrollWidth:s.width,chatWidth:b.width,
           edges:[c.top-b.top,b.bottom-c.bottom,getComputedStyle(card).borderRadius,getComputedStyle(card).boxShadow],
           inside:r.left>=b.left&&r.right<=b.right,above:document.elementFromPoint(c.left+15,c.top+15)?.closest('[data-ccd-session-cards]')===rail};})()`);
       assert.equal(overlay.mode, 'overlay');
       assert.equal(overlay.padding, '0px', 'overlay does not reserve another column');
       assert.equal(overlay.scrollWidth, overlay.chatWidth, 'chat keeps its full width beside tools');
       assert.deepEqual(overlay.edges, [0,0,'0px','none']);
       assert.equal(overlay.inside, true);
       assert.equal(overlay.above, true, 'cards receive pointer input above chat');
       await page.evaluate(`document.querySelector('${toggle}').click()`); await pause();
       assert.equal(await text(), '');
       await page.evaluate(`document.querySelector('${toggle}').click()`); await pause();
       assert.match(await text(), /会话用量/, 'the toggle can reopen cards while tools stay open');
       assert.equal(await page.evaluate(`document.getElementById('native-rightbar').hasAttribute('data-sidebar-right-open')`), true);
       await page.evaluate(`document.getElementById('native-rightbar').remove();document.getElementById('chat').style.width='1100px'`); await pause();
       assert.equal(await page.evaluate(`getComputedStyle(document.getElementById('chat')).paddingRight`), '316px', 'closing tools restores the rail');
       await page.evaluate(`document.body.setAttribute('data-ccd-pane-expanded','')`); await pause();
      assert.equal(await text(), '', 'maximized native tools take priority over the information cards');
      await page.evaluate(`document.body.removeAttribute('data-ccd-pane-expanded')`); await pause();
      assert.match(await text(), /会话用量/);
      await page.evaluate(`window.demo.changeSession()`); await pause();
      assert.equal((await page.evaluate(`window.demo.port.getSnapshot()`)).metrics.input, null);
      assert.doesNotMatch(await text(), /75\.0 tok\/s/);
      await page.evaluate(`window.demo.dispose()`); await pause();
      assert.equal(await page.evaluate(`document.querySelector('[data-ccd-session-info]')===null&&window.demo.listeners.size===0`), true);
    });
  } finally { await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('native session sections replace the fallback rail only for their owning session', { timeout: 30000 }, async t => {
  const demo = await sessionInfoDemo();
  const profile = await mkdtemp(join(tmpdir(), 'ccd-session-native-'));
  try {
    await withPage({ url: 'about:blank', width: 1392, height: 932, profile }, async page => {
      await mountSessionInfoDemo(page, demo);
      const expectSections = expected => t.waitFor(async () => {
        assert.equal(await page.evaluate("document.querySelectorAll('.ccd-native-info').length"), expected);
      });
      await page.evaluate(`
        const scroll = document.querySelector('[data-conversation-scroll]');
        const frame = document.createElement('div');
        frame.dataset.slot = 'conversation.hero.frame';
        frame.style.display = 'contents';
        scroll.before(frame);
        frame.append(scroll);
        scroll.style.cssText='display:flex;flex-direction:column;overflow:auto;--dsh-conversation-viewport-height:780px;--dsh-composer-height:152px';
        scroll.insertAdjacentHTML('beforeend',
          '<aside data-chat-aside><div data-session-panel="docked"></div></aside><div data-conversation-overscroll="none"></div><div data-composer-seat style="margin-top:auto;height:88px;position:sticky;bottom:0;z-index:9"></div>');
        window.panel = document.querySelector('[data-session-panel]');
        panel.parentElement.style.cssText='position:sticky;top:0;height:0';
        document.head.insertAdjacentHTML('beforeend','<style>@property --dsh-conversation-viewport-width{syntax:"<length>";inherits:false;initial-value:0px}[data-session-panel]{box-sizing:border-box;position:absolute;top:12px;right:8px;max-height:calc(var(--dsh-conversation-viewport-height) - var(--dsh-composer-height) - 24px);width:308px;overflow-y:auto}</style>');
        window.demo.native(panel);
      `);
      await expectSections(3);
      // SessionPanel on DSH macOS 0.3.0-rc.4 uses a row and a separate menu trigger.
      assert.deepEqual(await page.evaluate(`(() => {
        const section = document.createElement('section');
        section.dataset.sessionPanelSection = 'environment';
        section.innerHTML = '<div data-session-panel-row><button data-row-part="body">main</button>'
          + '<span data-row-part="menu"><button aria-haspopup="menu" aria-expanded="true">More</button></span></div>';
        panel.append(section);
        const row = section.firstElementChild;
        const result = [row, ...row.querySelectorAll('*')].map(el => getComputedStyle(el).borderRadius);
        section.remove();
        return result;
      })()`), ['8px','8px','8px','8px'], 'row, body, action wrapper and menu trigger share one highlight shape');
      assert.deepEqual(await page.evaluate(`[
        !!document.querySelector('.ccd-session-info-toggle,.ccd-session-cards,[data-ccd-session-info]'),
        getComputedStyle(panel).borderLeftWidth, getComputedStyle(panel).boxShadow, getComputedStyle(panel).borderRadius
      ]`), [false,'1px','none','0px']);
      assert.deepEqual(await page.evaluate(`(() => {
        const {top,right,bottom}=panel.getBoundingClientRect();
        const chat=document.getElementById('chat').getBoundingClientRect();
        return [top-chat.top, chat.right-right, chat.bottom-bottom];
      })()`), [0,0,0], 'dock joins the header, window edge and bottom even with a composer');
      await page.evaluate("panel.dataset.sessionPanelMotion='exit'");
      await expectSections(0);
      await page.evaluate("delete panel.dataset.sessionPanelMotion;panel.dataset.sessionPanel='overlay'");
      await expectSections(3);
      // DSH 0.3 switches to overlay at the 1000px chat width of a 1280px window.
      const edges = () => page.evaluate(`(() => {
        const {top,right,bottom,left}=panel.getBoundingClientRect();
        const chat=document.getElementById('chat').getBoundingClientRect();
        const composer=document.querySelector('[data-composer-seat]').getBoundingClientRect();
        const transcript=document.querySelector('[data-conversation-overscroll]').getBoundingClientRect();
        const style=getComputedStyle(panel);
        return [top-chat.top,chat.right-right,chat.bottom-bottom,style.borderRadius,style.boxShadow,
          style.borderLeftWidth,composer.right===transcript.right && composer.right<=left, panel.contains(document.elementFromPoint(left+1,bottom-1))];
      })()`);
      await page.evaluate(`document.getElementById('chat').style.cssText='width:1000px;--dsh-conversation-viewport-width:1000px'`);
      assert.deepEqual(await edges(), [0,0,0,'0px','none','1px',true,true]);
      assert.deepEqual(await page.evaluate(`[getComputedStyle(panel.parentElement).marginInlineEnd,
        getComputedStyle(document.querySelector('[data-conversation-scroll]')).paddingInlineEnd]`), ['0px','0px'],
        'opening the drawer leaves the native width probe and its scroll container unchanged');
      await page.evaluate(`document.getElementById('chat').style.cssText='width:520px;--dsh-conversation-viewport-width:520px'`);
      assert.deepEqual(await edges(), [0,0,0,'0px','none','1px',false,true]);

      await page.evaluate('window.demo.changeSession()');
      await expectSections(0);
      await page.evaluate('panel.remove();window.demo.native(null)');
      await t.waitFor(async () => {
        assert.equal(await page.evaluate("document.querySelectorAll('.ccd-session-info-toggle').length"), 1);
      });
      await page.evaluate('window.demo.dispose()');
    });
  } finally { await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('clicking and typing in the composer keeps the native session column open', { timeout: 30000 }, async () => {
  const profile = await mkdtemp(join(tmpdir(), 'ccd-session-input-'));
  const demo = await sessionInfoDemo();
  try {
    await withPage({ url: 'about:blank', width: 1280, height: 900, profile }, async page => {
      await mountSessionInfoDemo(page, demo);
      // DSH 0.3.0-rc.4 (63fc956a), SessionPanelState and useOverlayDismissal.
      // At 1000px the host has 288px spare, short of its 348px dock threshold.
      await page.evaluate(`
        const chat = document.getElementById('chat'), scroll = chat.firstElementChild;
        chat.style.cssText = 'width:1000px;--dsh-chat-content-width:680px;--dsh-chat-end-reserve-max:288px';
        scroll.style.cssText = 'display:flex;flex-direction:column;padding-inline-end:var(--dsh-chat-end-inset,0px)';
        scroll.innerHTML = '<aside data-chat-aside><span data-session-panel-probe></span><div data-session-panel></div></aside>'
          + '<div data-conversation-overscroll></div><div data-composer-seat style="margin-top:auto"><textarea></textarea></div>';
        const aside = scroll.firstElementChild, probe = aside.firstElementChild, panel = aside.lastElementChild;
        aside.style.cssText = 'container-type:inline-size;position:sticky;top:0;height:0;margin-inline-end:calc(-1 * var(--dsh-chat-end-inset,0px))';
        probe.style.cssText = 'display:block;max-width:1px;height:0';
        document.head.insertAdjacentHTML('beforeend','<style>'
          + '[data-session-panel-probe]{width:clamp(0px,100cqw - 680px - 32px - 348px + 1px,1px)}'
          + '[data-conversation-content]:has([data-session-panel-reserve]){--dsh-chat-end-reserve:348px}'
          + '[data-session-panel]{position:absolute;right:0;width:var(--panel-min-width,300px);box-sizing:border-box}</style>');
        const toggle = document.createElement('button');
        document.getElementById('header-control').append(toggle);
        toggle.onclick = () => {
          const dock = probe.getBoundingClientRect().width >= 1;
          panel.hidden = !panel.hidden;
          panel.dataset.sessionPanel = dock ? 'docked' : 'overlay';
          if (panel.hidden) delete panel.dataset.sessionPanel;
          probe.toggleAttribute('data-session-panel-reserve',dock && !panel.hidden);
        };
        document.addEventListener('pointerdown', event => {
          if (panel.dataset.sessionPanel === 'overlay' && !panel.contains(event.target)
              && !toggle.contains(event.target) && !event.target.closest('[role=menu]')) panel.hidden = true;
        });
        window.demo.native(panel);
        panel.hidden = true;
        toggle.click();
      `);
      const point = await page.evaluate(`(()=>{const r=document.querySelector('textarea').getBoundingClientRect();return{x:r.x+8,y:r.y+8}})()`);
      for (const type of ['mousePressed','mouseReleased']) {
        await page.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
      }
      await page.send('Input.insertText', { text: '草稿' });
      assert.equal(await page.evaluate('document.activeElement.value'), '草稿');
      assert.equal(await page.evaluate('panel.getBoundingClientRect().height > 0'), true, 'session panel disappeared on composer click');
      assert.equal(await page.evaluate(`document.querySelector('[data-composer-seat]').getBoundingClientRect().right <= panel.getBoundingClientRect().left`), true);
      await page.evaluate('toggle.click()');
      assert.equal(await page.evaluate('panel.hidden'), true);
      assert.equal(await page.evaluate('getComputedStyle(scroll).paddingInlineEnd'), '0px');
      await page.evaluate("chat.style.width='520px'");
      assert.equal(await page.evaluate('probe.offsetWidth'), 0, 'a narrow chat keeps the native overlay');
      await page.evaluate("chat.style.width='1000px';window.demo.dispose();document.documentElement.removeAttribute('data-dsh-ccd-style');toggle.click()");
      assert.equal(await page.evaluate('panel.dataset.sessionPanel'), 'overlay');
    });
  } finally { await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
