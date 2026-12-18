import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LintConsoleReporter, runLint } from '@microsoft/vally';

const skills = resolve(dirname(fileURLToPath(import.meta.url)), '../plugins/copilot-managed-runtime/skills');
const reporter = new LintConsoleReporter({ verbose: true });
for (const name of readdirSync(skills).sort()) {
  const result = await runLint({ rootPath: resolve(skills, name) });
  await reporter.report(result);
  if (!result.passed) process.exitCode = 1;
}
