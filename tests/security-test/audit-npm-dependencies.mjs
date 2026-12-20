import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
let failed = false;

for (const project of ['HRM_FE_WEB', 'HRM_FE_APP']) {
  const result = spawnSync(
    npmCommand,
    ['audit', '--audit-level=high', '--package-lock-only'],
    { cwd: resolve(repositoryRoot, project), encoding: 'utf8', windowsHide: true, shell: true },
  );

  if (result.error) {
    console.error(`${project}: could not run npm audit: ${result.error.message}`);
    failed = true;
    continue;
  }

  if (result.stdout) process.stdout.write(`${project}:\n${result.stdout}`);
  if (result.stderr) process.stderr.write(`${project}:\n${result.stderr}`);
  if (result.status !== 0) failed = true;
}

if (failed) process.exitCode = 1;
