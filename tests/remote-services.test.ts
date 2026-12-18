import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Context, Service } from '@deepseek-ai/cordis';
import { permissionPlanPort } from '../src/client/compat/permission-plan-port.ts';
import { pluginCatalogPort } from '../src/client/compat/plugin-catalog.ts';
import { scheduleDeletePort } from '../src/client/compat/schedule-delete-port.ts';

test('Cordis resolves optional namespaces independently of the injected remote service', async () => {
  const root = new Context();
  class Remote extends Service {}
  const gateway = root.plugin({ apply(ctx: Context) { new Remote(ctx, 'remote'); } });
  await gateway;
  let scope!: Context;
  const consumer = root.plugin({ inject: ['remote'], apply(ctx: Context) { scope = ctx; } });
  await consumer;
  const catalog = pluginCatalogPort(scope);
  const plan = permissionPlanPort(scope);
  const schedule = scheduleDeletePort(scope);
  const calls: string[] = [];
  const task = { id: 'job', title: 'Daily', sessionId: 's' };
  const provider = root.plugin({ apply(ctx: Context) {
    ctx.provide('remote.pluginManager', { listBundles: async (filter: unknown) => {
      assert.deepEqual(filter, {}, 'DSH 0.3 requires a filter even when reading all bundles');
      return { ok: true, value: [{ name: 'theme' }] };
    } });
    ctx.provide('remote.schedule', { catalog: async () => ({ ok: true, value: [task] }) });
    ctx.provide('remote.commands', { execute: async (_id: string, line: string) => {
      calls.push(line);
      return { ok: true, value: { result: { kind: 'success' } } };
    } });
  } });
  await provider;
  assert.equal((await catalog.read())[0]?.name, 'theme');
  await plan.set('s', true);
  assert.deepEqual(calls, ['/plan']);
  assert.deepEqual(await schedule.find('detail-metadata-job'), task);
  await provider.dispose();
  assert.deepEqual(await catalog.read(), []);
  assert.equal(plan.read('s'), null);
  await assert.rejects(plan.set('s', true), /unavailable/u);
  await assert.rejects(schedule.find('detail-metadata-job'), /未提供定时任务接口/u);
  await consumer.dispose();
  await gateway.dispose();
});
