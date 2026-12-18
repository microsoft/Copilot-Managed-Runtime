import assert from 'node:assert/strict';
import {
  existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync,
  rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fromMarkdown } from 'mdast-util-from-markdown';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bundled = ['references', 'bundled'];
const workflowFile = 'SKILL.reference.md';

function inside(directory, file) {
  const path = relative(directory, file);
  return !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`);
}

export function localReferences(text) {
  const frontmatter = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0] ?? '';
  const tree = fromMarkdown(text.slice(frontmatter.length));
  const used = new Set();
  const nodes = [];
  function visit(node) {
    if (node.type === 'linkReference' || node.type === 'imageReference') used.add(node.identifier);
    if (['link', 'image', 'definition'].includes(node.type)) nodes.push(node);
    for (const child of node.children ?? []) visit(child);
  }
  visit(tree);
  return nodes.flatMap(node => {
    if (node.type === 'definition' && !used.has(node.identifier)) return [];
    const url = node.url;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('#')) return [];
    const start = node.position.start.offset + frontmatter.length;
    const raw = text.slice(start, node.position.end.offset + frontmatter.length);
    const marker = node.type === 'definition' ? raw.indexOf(']:') : raw.lastIndexOf('](');
    const offset = raw.indexOf(url, marker + 2);
    assert.ok(marker >= 0 && offset >= 0, `Cannot rewrite local Markdown reference: ${raw}`);
    return [{ url, start: start + offset, end: start + offset + url.length }];
  }).sort((a, b) => a.start - b.start);
}

function files(directory) {
  if (!existsSync(directory)) return [];
  assert.ok(lstatSync(directory).isDirectory(), `${directory} must be a regular directory`);
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = resolve(directory, entry.name);
    assert.ok(!entry.isSymbolicLink(), `${file} must not be a symlink`);
    if (entry.isDirectory()) result.push(...files(file));
    else {
      assert.ok(entry.isFile(), `${file} must be a regular file`);
      result.push(file);
    }
  }
  return result.sort();
}

function sourceFile(plugin, file) {
  const parts = relative(plugin, file).split(sep);
  // Generated paths retain their plugin-relative source identity, even after
  // the authoring document's links have already been rewritten.
  if (parts[0] === 'skills' && parts[2] === bundled[0] && parts[3] === bundled[1]) {
    const original = parts.slice(4);
    if (original.at(-1) === workflowFile) original[original.length - 1] = 'SKILL.md';
    file = resolve(plugin, ...original);
  }
  assert.ok(inside(plugin, file), `${file} must remain inside the plugin`);
  assert.ok(lstatSync(file).isFile(), `${file} must be a regular file, not a symlink`);
  assert.ok(inside(realpathSync(plugin), realpathSync(file)), `${file} must remain inside the plugin`);
  return file;
}

function skillPlan(plugin, skill) {
  const bundle = resolve(skill, ...bundled);
  const authored = files(skill).filter(file => !inside(bundle, file));
  const pending = [...authored];
  const visited = new Set();
  const output = new Map();
  const destinations = new Map();

  function destination(source) {
    if (inside(skill, source)) return source;
    const parts = relative(plugin, source).split(sep);
    if (parts.at(-1) === 'SKILL.md') parts[parts.length - 1] = workflowFile;
    return resolve(bundle, ...parts);
  }

  while (pending.length) {
    const source = sourceFile(plugin, pending.shift());
    if (visited.has(source)) continue;
    visited.add(source);
    const target = destination(source);
    assert.ok(!destinations.has(target) || destinations.get(target) === source,
      `Bundled resource name collision: ${target}`);
    destinations.set(target, source);
    let content = readFileSync(source);
    if (source.endsWith('.md')) {
      const text = content.toString('utf8');
      let updated = text;
      for (const reference of localReferences(text).reverse()) {
        const [path, ...fragment] = reference.url.split('#');
        assert.ok(!isAbsolute(path) && !path.includes('\\'),
          `Resource links must use relative paths: ${reference.url}`);
        const dependency = sourceFile(plugin, resolve(dirname(source), decodeURIComponent(path)));
        const resource = destination(dependency);
        assert.ok(inside(skill, resource), `${resource} must remain inside its skill`);
        pending.push(dependency);
        let url = relative(dirname(target), resource).split(sep)
          .map(part => encodeURIComponent(part).replaceAll('(', '%28').replaceAll(')', '%29'))
          .join('/');
        if (!url.startsWith('.')) url = `./${url}`;
        if (fragment.length) url += `#${fragment.join('#')}`;
        updated = updated.slice(0, reference.start) + url + updated.slice(reference.end);
      }
      content = Buffer.from(updated);
    }
    output.set(target, content);
  }

  const stale = files(bundle).filter(file => !output.has(file));
  const changed = [...output].filter(([file, content]) =>
    !existsSync(file) || !readFileSync(file).equals(content));
  return { bundle, changed, stale };
}

export function bundleSkills(directory = root, { check = false } = {}) {
  const plugin = resolve(directory, 'plugins/copilot-managed-runtime');
  const skills = resolve(plugin, 'skills');
  const plans = readdirSync(skills).sort().map(name => {
    const skill = resolve(skills, name);
    assert.ok(lstatSync(skill).isDirectory(), `${skill} must be a regular directory`);
    assert.ok(existsSync(resolve(skill, 'SKILL.md')), `${skill} must contain SKILL.md`);
    return skillPlan(plugin, skill);
  });
  const changes = plans.flatMap(plan => [
    ...plan.changed.map(([file]) => relative(directory, file)),
    ...plan.stale.map(file => relative(directory, file)),
  ]).sort();
  if (check) {
    assert.equal(changes.length, 0,
      `Skill bundles are stale. Run bun run plugin:bundle.\n${changes.join('\n')}`);
    return changes;
  }
  for (const plan of plans) {
    for (const [file, content] of plan.changed) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
    for (const file of plan.stale) {
      unlinkSync(file);
      let parent = dirname(file);
      while (inside(plan.bundle, parent) && existsSync(parent) && readdirSync(parent).length === 0) {
        rmdirSync(parent);
        if (parent === plan.bundle) break;
        parent = dirname(parent);
      }
    }
  }
  return changes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    assert.ok(process.argv.slice(2).every(arg => arg === '--check'), 'Only --check is supported');
    const changes = bundleSkills(root, { check: process.argv.includes('--check') });
    console.log(`Skill bundles are current (${changes.length} file changes).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
