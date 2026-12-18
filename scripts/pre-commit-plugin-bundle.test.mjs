import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { bundleSkills } from './bundle-skill-resources.mjs';
import { preparePluginCommit } from './pre-commit-plugin-bundle.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const plugin = 'plugins/copilot-managed-runtime';
const guide = `${plugin}/shared/guide.md`;
const copy = `${plugin}/skills/alpha/references/bundled/shared/guide.md`;

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'cmr commit hook '));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const put = (path, text) => {
    const file = join(directory, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const git = (...args) => execFileSync('git', args, {
    cwd: directory, windowsHide: true,
  }).toString();
  git('init', '--quiet');
  git('config', 'core.autocrlf', 'false');
  put('.gitignore', 'node_modules/\n');
  put(`${plugin}/skills/alpha/SKILL.md`,
    '---\nname: alpha\ndescription: Tests commit bundling.\n---\n\n[Guide](../../shared/guide.md)\n');
  put(guide, 'Original guidance.\n');
  return { directory, put, git };
}

test('regenerates resources, blocks stale staged content and never stages files', t => {
  const { directory, git } = fixture(t);
  git('add', '--all');
  const before = git('ls-files', '--stage');
  assert.throws(() => preparePluginCommit(directory), /stage the matching skill resources/);
  assert.equal(readFileSync(join(directory, copy), 'utf8'), 'Original guidance.\n');
  assert.equal(git('ls-files', '--stage'), before);
  git('add', '--all');
  assert.deepEqual(preparePluginCommit(directory), []);
});

test('keeps unstaged source edits and their generated copies out of the index', t => {
  const { directory, put, git } = fixture(t);
  bundleSkills(directory);
  git('add', '--all');
  const before = git('ls-files', '--stage');
  put(guide, 'Unstaged guidance.\n');
  assert.ok(preparePluginCommit(directory).length > 0);
  assert.equal(readFileSync(join(directory, guide), 'utf8'), 'Unstaged guidance.\n');
  assert.equal(readFileSync(join(directory, copy), 'utf8'), 'Unstaged guidance.\n');
  assert.equal(git('show', `:${copy}`), 'Original guidance.\n');
  assert.equal(git('ls-files', '--stage'), before);
});

test('rejects stale indexed copies even when the working-tree bundle is current', t => {
  const { directory, put, git } = fixture(t);
  bundleSkills(directory);
  git('add', '--all');
  put(guide, 'Staged guidance.\n');
  git('add', '--', guide);
  put(guide, 'Original guidance.\n');
  bundleSkills(directory, { check: true });
  const before = git('ls-files', '--stage');
  assert.throws(() => preparePluginCommit(directory), /stage the matching skill resources/);
  assert.equal(git('ls-files', '--stage'), before);
});

for (const staged of [false, true]) {
  test(`${staged ? 'rejects invalid' : 'allows valid'} staged bundles when working-tree generation fails`, t => {
    const { directory, put, git } = fixture(t);
    bundleSkills(directory);
    git('add', '--all');
    assert.deepEqual(preparePluginCommit(directory), []);
    const draft = '[Draft](draft-not-created.md)\n';
    put(guide, draft);
    if (staged) git('add', '--', guide);
    const before = git('ls-files', '--stage');
    const warning = t.mock.method(console, 'warn', () => {});
    if (staged) {
      assert.throws(() => preparePluginCommit(directory), /stage the matching skill resources/);
    } else {
      assert.deepEqual(preparePluginCommit(directory), []);
    }
    assert.equal(warning.mock.calls.length, 1);
    assert.match(warning.mock.calls[0].arguments[0], /Working-tree skill bundles.*draft-not-created\.md/);
    assert.equal(readFileSync(join(directory, guide), 'utf8'), draft);
    assert.equal(readFileSync(join(directory, copy), 'utf8'), 'Original guidance.\n');
    assert.equal(git('ls-files', '--stage'), before);
  });
}

test('the installed Husky hook runs bundling and blocks a stale commit snapshot', t => {
  const { directory, put, git } = fixture(t);
  for (const path of [
    '.husky/pre-commit',
    'scripts/pre-commit-plugin-bundle.mjs',
    'scripts/bundle-skill-resources.mjs',
  ]) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    copyFileSync(join(root, path), join(directory, path));
  }
  put('package.json', JSON.stringify({
    private: true, type: 'module',
    scripts: { 'plugin:pre-commit': 'node scripts/pre-commit-plugin-bundle.mjs' },
  }));
  symlinkSync(join(root, 'node_modules'), join(directory, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir');
  const env = { ...process.env, HUSKY: '1' };
  execFileSync(process.execPath, [join(root, 'node_modules/husky/bin.js')], {
    cwd: directory, env, windowsHide: true,
  });
  bundleSkills(directory);
  git('add', '--all');
  put(guide, 'New guidance.\n');
  git('add', '--', guide);
  const hook = () => spawnSync('git', ['hook', 'run', 'pre-commit'], {
    cwd: directory, env, encoding: 'utf8', windowsHide: true,
  });
  const stale = hook();
  assert.equal(stale.status, 1, stale.stdout + stale.stderr);
  assert.match(stale.stdout + stale.stderr, /stage the matching skill resources/);
  assert.equal(readFileSync(join(directory, copy), 'utf8'), 'New guidance.\n');
  git('add', '--all');
  const current = hook();
  assert.equal(current.status, 0, current.stdout + current.stderr);
});
