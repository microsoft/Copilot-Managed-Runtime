import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bundleSkills } from './bundle-skill-resources.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function preparePluginCommit(directory = root) {
  let changes = [];
  try {
    changes = bundleSkills(directory);
  } catch (error) {
    console.warn('Working-tree skill bundles could not be regenerated: ' + error.message +
      '\nThe staged plugin snapshot will still be checked.');
  }
  const snapshot = mkdtempSync(join(tmpdir(), 'cmr-staged-bundle-'));
  const git = (args, input) => execFileSync('git', args, {
    cwd: directory, input, windowsHide: true,
  });
  try {
    // Validate the index, not the working tree, so partial staging stays intact.
    const staged = git(['ls-files', '-z', '--', 'plugins/copilot-managed-runtime']);
    git(['checkout-index', `--prefix=${snapshot}${sep}`, '-z', '--stdin'], staged);
    bundleSkills(snapshot, { check: true });
  } catch (error) {
    throw new Error(
      'Staged skill bundles could not be validated. Review the staged sources, ' +
      'stage the matching skill resources, and retry the commit.\n' + error.message,
      { cause: error }
    );
  } finally {
    rmSync(snapshot, { recursive: true, force: true });
  }
  return changes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const changes = preparePluginCommit();
    console.log(`Staged skill bundles are current (${changes.length} working-tree file changes).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
