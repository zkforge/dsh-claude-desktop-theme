import type { Context } from '@deepseek-ai/cordis';

/**
 * Read a service, or a service nested under one, without naming it in `inject`.
 *
 * A Cordis context hands out tracked proxies: reading a property that is not
 * present throws "cannot get property ... without inject", which an optional
 * dependency must not do. `in` reports whether the property is a declared
 * accessor instead of throwing, so absence resolves to `undefined`.
 */
export function peek<T>(ctx: Context, path: string): T | undefined {
  const [head, ...rest] = path.split('.');
  let node: unknown = (ctx as unknown as { get(name: string): unknown }).get(head!);
  for (const part of rest) {
    if (!node || (typeof node !== 'object' && typeof node !== 'function')) return undefined;
    let present = false;
    try {
      present = part in (node as object);
    } catch {
      present = false;
    }
    if (!present) return undefined;
    try {
      node = (node as Record<string, unknown>)[part];
    } catch {
      return undefined;
    }
  }
  return node as T | undefined;
}