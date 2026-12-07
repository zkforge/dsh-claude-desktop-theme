import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkDocumentation } from '../scripts/lib/doc-checks.mjs';

// An isolated miniature repo exercises the same checker used by the merge gate.
test('documentation gate catches nested links, orphan docs and missing agent shims', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ccd-doc-check-'));
  try {
    await mkdir(join(root, 'docs'));
    await mkdir(join(root, 'src/vendor'), { recursive: true });
    await writeFile(join(root, 'AGENTS.md'), '# Entry\n\n[Guide](docs/guide.md)\n');
    await writeFile(join(root, 'docs/guide.md'), '# Guide\n');
    await writeFile(join(root, 'docs/orphan.md'), '# Orphan\n');
    await writeFile(join(root, 'src/vendor/README.md'), '[Changelog](CHANGELOG.md)\n');
    const errors = await checkDocumentation(root);
    assert.equal(errors.length, 3);
    assert.ok(errors.some(error => error.startsWith('CLAUDE.md:')));
    assert.ok(errors.some(error => error.startsWith('docs/orphan.md: unreachable')));
    assert.ok(errors.some(error => error.startsWith('src/vendor/README.md: missing local link')));
    await writeFile(join(root, 'CLAUDE.md'), '@AGENTS.md\n');
    await writeFile(join(root, 'src/vendor/README.md'), '[Changelog](https://example.com/changelog)\n');
    await writeFile(join(root, 'docs/guide.md'), '[Remaining](orphan.md)\n');
    assert.deepEqual(await checkDocumentation(root), []);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('documentation gate follows reference links and checks repository image URLs, excluding code examples', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ccd-doc-links-'));
  try {
    await mkdir(join(root, 'docs'));
    await writeFile(join(root, 'AGENTS.md'), '# Entry\n\n[Guide][guide]\n\n[guide]: docs/guide.md\n');
    await writeFile(join(root, 'CLAUDE.md'), '@AGENTS.md\n');
    await writeFile(join(root, 'docs/guide.md'), '# Guide\n\n```md\n[Example](missing.md)\n```\n\n`[Inline](missing.md)`\n<img src="https://raw.githubusercontent.com/zkforge/dsh-claude-desktop-theme/main/preview.png">\n');
    assert.deepEqual((await checkDocumentation(root)).map(error => error.split(';')[0]), [
      'docs/guide.md: missing local link https://raw.githubusercontent.com/zkforge/dsh-claude-desktop-theme/main/preview.png',
    ]);
    await writeFile(join(root, 'preview.png'), 'fixture');
    assert.deepEqual(await checkDocumentation(root), []);
    await writeFile(join(root, 'AGENTS.md'), '# Entry\n'.repeat(151));
    assert.ok((await checkDocumentation(root)).some(error => error.includes('under 150 lines')));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('an explicit invalid Chrome fails the prerequisite and a directly invoked browser test', () => {
  const env = { ...process.env, CHROME: join(tmpdir(), 'ccd-chrome-does-not-exist', 'chrome') };
  // The child is a separate runner; inherited context makes Node suppress nested --test.
  delete env.NODE_TEST_CONTEXT;
  for (const args of [
    ['scripts/check-browser.mjs'],
    ['--test', 'tests/model-menu-browser.test.mjs'],
  ]) {
    const result = spawnSync(process.execPath, args, { env, encoding: 'utf8', timeout: 10_000 });
    assert.equal(result.error, undefined);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout + result.stderr, /CHROME executable not found/);
    assert.doesNotMatch(result.stdout + result.stderr, /# SKIP|Chrome unavailable/);
  }
});
