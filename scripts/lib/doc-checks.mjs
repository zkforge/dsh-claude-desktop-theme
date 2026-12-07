import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';

/** Check repository Markdown, including nested/vendor docs, without visiting build outputs. */
export async function checkDocumentation(root) {
  const problems = [];
  const files = [];
  const pending = [root];
  const excluded = new Set(['.git', 'node_modules', '.cache', 'artifacts', 'lib']);
  while (pending.length) {
    const directory = pending.pop();
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory() && !excluded.has(entry.name)) pending.push(path);
      else if (entry.isFile() && entry.name.endsWith('.md')) files.push(path);
    }
  }
  const normalize = path => relative(root, path).split(sep).join('/');
  const graph = new Map();
  const repositoryPrefixes = [
    'https://raw.githubusercontent.com/zkforge/dsh-claude-desktop-theme/main/',
    'https://github.com/zkforge/dsh-claude-desktop-theme/blob/main/',
  ];
  for (const file of files) {
    const name = normalize(file);
    const source = await readFile(file, 'utf8');
    if (/[ \t]+$/m.test(source)) problems.push(`${name}: trailing whitespace`);
    if (name.endsWith('AGENTS.md')) {
      if (source.trimEnd().split('\n').length > 150) problems.push(`${name}: keep the entry under 150 lines; move details behind links`);
      const shim = resolve(dirname(file), 'CLAUDE.md');
      if (!files.includes(shim) || (await readFile(shim, 'utf8')).trim() !== '@AGENTS.md') {
        problems.push(`${normalize(shim)}: add a sibling shim containing only @AGENTS.md`);
      }
    }
    // Examples are not navigation. Keep HTML attributes (README images) and reference links.
    const visible = source.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*(?:\n|$)/gm, '').replace(/`[^`\n]*`/g, '');
    const targets = [...visible.matchAll(/\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\s*\)/g)].map(match => match[1]);
    for (const match of visible.matchAll(/^\s*\[[^\]]+\]:\s*(<[^>]+>|\S+)/gm)) targets.push(match[1]);
    for (const match of visible.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) targets.push(match[1]);
    const edges = [];
    for (const target of targets) {
      const path = target.replace(/^<|>$/g, '').split('#')[0].split('?')[0];
      if (!path) continue;
      const prefix = repositoryPrefixes.find(value => path.startsWith(value));
      if (!prefix && /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(path)) continue;
      const local = prefix ? resolve(root, decodeURIComponent(path.slice(prefix.length)))
        : path.startsWith('/') ? resolve(root, decodeURIComponent(path.slice(1)))
          : resolve(dirname(file), decodeURIComponent(path));
      try { await stat(local); }
      catch { problems.push(`${name}: missing local link ${target}; correct the target or remove the stale pointer`); }
      edges.push(local);
    }
    graph.set(file, edges);
  }
  const entry = resolve(root, 'AGENTS.md');
  if (!graph.has(entry)) problems.push('AGENTS.md: add the repository entry with commands and task-specific links');
  const reached = new Set();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop();
    if (reached.has(file)) continue;
    reached.add(file);
    queue.push(...(graph.get(file) ?? []));
  }
  for (const file of files) {
    if (normalize(file).startsWith('docs/') && !reached.has(file)) {
      problems.push(`${normalize(file)}: unreachable from AGENTS.md; link it from the entry or a reachable index, or remove it`);
    }
  }
  return problems;
}
