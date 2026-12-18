import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { runLint } from '@microsoft/vally';
import { bundleSkills, localReferences } from './bundle-skill-resources.mjs';

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'cmr-skill-bundle-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const plugin = join(directory, 'plugins/copilot-managed-runtime');
  const put = (path, text) => {
    const file = join(plugin, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const skill = (name, body) => put(`skills/${name}/SKILL.md`,
    `---\nname: ${name}\ndescription: Tests the bundled ${name} workflow.\n---\n\n${body}\n`);
  const read = path => readFileSync(join(plugin, path), 'utf8');
  skill('alpha', '[Shared](../../shared/guide.md#start)\n[Local](references/local.md)');
  skill('beta', '[Alpha](../alpha/SKILL.md)');
  put('skills/alpha/references/local.md', 'Local guidance.\n');
  put('shared/guide.md', '# Start\n[Beta](../skills/beta/SKILL.md)\n[Version](../plugin.json)');
  put('plugin.json', '{"version":"1.0.0"}\n');
  return { directory, plugin, put, skill, read };
}

test('bundles cyclic shared and sibling dependencies without duplicate skills', async t => {
  const { directory, plugin, read } = fixture(t);
  bundleSkills(directory);
  assert.match(read('skills/alpha/SKILL.md'),
    /\[Shared\]\(\.\/references\/bundled\/shared\/guide.md#start\)/);
  assert.match(read('skills/alpha/references/bundled/shared/guide.md'),
    /\[Beta\]\(\.\.\/skills\/beta\/SKILL.reference.md\)/);
  assert.match(read('skills/alpha/references/bundled/skills/beta/SKILL.reference.md'),
    /\[Alpha\]\(\.\.\/\.\.\/\.\.\/\.\.\/SKILL.md\)/);
  assert.equal(read('skills/alpha/references/bundled/plugin.json'), '{"version":"1.0.0"}\n');
  assert.equal(read('shared/guide.md'),
    '# Start\n[Beta](../skills/beta/SKILL.md)\n[Version](../plugin.json)');
  for (const name of ['alpha', 'beta']) {
    const result = await runLint({ rootPath: join(plugin, 'skills', name) });
    assert.ok(result.passed, JSON.stringify(result.skillResults));
    assert.equal(result.skillResults.length, 1);
  }
  assert.deepEqual(bundleSkills(directory), []);
  bundleSkills(directory, { check: true });
});

test('updates changed sources, detects drift and removes obsolete generated resources', t => {
  const { directory, plugin, put, read } = fixture(t);
  bundleSkills(directory);
  put('shared/guide.md', '# Updated\nOnly the shared guide is required now.\n');
  assert.throws(() => bundleSkills(directory, { check: true }), /bundles are stale/);
  bundleSkills(directory);
  assert.match(read('skills/alpha/references/bundled/shared/guide.md'), /# Updated/);
  assert.ok(!existsSync(join(plugin, 'skills/alpha/references/bundled/skills/beta/SKILL.reference.md')));
  put('skills/alpha/references/bundled/shared/guide.md', 'Manually edited generated copy.');
  assert.throws(() => bundleSkills(directory, { check: true }), /bundles are stale/);
  bundleSkills(directory);
  assert.match(read('skills/alpha/references/bundled/shared/guide.md'), /# Updated/);
  bundleSkills(directory, { check: true });
});

test('preserves encoded resource names and fragments across repeated bundling', t => {
  const { directory, put, skill, read } = fixture(t);
  const name = 'guide notes#100%(.md';
  const encoded = 'guide%20notes%23100%25%28.md';
  skill('alpha', `[Guide](../../shared/${encoded}#section)`);
  put(`shared/${name}`, '# Section\nShared guidance.\n');
  bundleSkills(directory);
  assert.deepEqual(localReferences(read('skills/alpha/SKILL.md')).map(ref => ref.url),
    [`./references/bundled/shared/${encoded}#section`]);
  assert.equal(read(`skills/alpha/references/bundled/shared/${name}`),
    '# Section\nShared guidance.\n');
  assert.deepEqual(bundleSkills(directory), []);
  bundleSkills(directory, { check: true });
  assert.equal(read(`skills/alpha/references/bundled/shared/${name}`),
    '# Section\nShared guidance.\n');
});

test('rewrites used reference links and images without modifying code or external URLs', t => {
  const { directory, put, skill, read } = fixture(t);
  skill('alpha', [
    '[Shared][guide]',
    '',
    '[guide]: <../../shared/guide.md#start> "Read the guide"',
    '',
    '![Preview](../../shared/preview.svg)',
    '[Docs](https://example.com/docs)',
    '[Heading](#heading)',
    '`[Example](../../missing.md)`',
    '```markdown',
    '[Example](../../missing.md)',
    '```',
    '[unused]: ../../missing.md',
  ].join('\n'));
  put('shared/preview.svg', '<svg/>');
  bundleSkills(directory);
  const text = read('skills/alpha/SKILL.md');
  assert.match(text, /\[guide\]: <\.\/references\/bundled\/shared\/guide.md#start>/);
  assert.match(text, /!\[Preview\]\(\.\/references\/bundled\/shared\/preview.svg\)/);
  assert.ok(text.includes('[Docs](https://example.com/docs)'));
  assert.ok(text.includes('`[Example](../../missing.md)`'));
  assert.ok(text.includes('[unused]: ../../missing.md'));
  assert.equal(localReferences(text).length, 2);
  bundleSkills(directory, { check: true });
});

for (const [name, link, message] of [
  ['missing resource', '../../shared/missing.md', /ENOENT/],
  ['escaping resource', '../../../../outside.md', /inside the plugin/],
  ['absolute resource', '/outside.md', /relative paths/],
]) {
  test(`rejects ${name} before writing any bundle`, t => {
    const { directory, plugin, skill, read } = fixture(t);
    skill('beta', `[Invalid](${link})`);
    const before = read('skills/alpha/SKILL.md');
    assert.throws(() => bundleSkills(directory), message);
    assert.equal(read('skills/alpha/SKILL.md'), before);
    assert.ok(!existsSync(join(plugin, 'skills/alpha/references/bundled')));
  });
}
