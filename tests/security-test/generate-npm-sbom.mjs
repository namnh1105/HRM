import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const securityTestDirectory = fileURLToPath(new URL('.', import.meta.url));
const repositoryRoot = resolve(securityTestDirectory, '..', '..');
const outputDirectory = resolve(securityTestDirectory, 'results');
let failed = false;

mkdirSync(outputDirectory, { recursive: true });

for (const project of ['HRM_FE_WEB', 'HRM_FE_APP']) {
  const command = 'npm sbom --package-lock-only --sbom-format cyclonedx';
  const result = process.platform === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', command], {
      cwd: resolve(repositoryRoot, project),
      encoding: 'utf8',
      windowsHide: true,
    })
    : spawnSync('npm', ['sbom', '--package-lock-only', '--sbom-format', 'cyclonedx'], {
      cwd: resolve(repositoryRoot, project),
      encoding: 'utf8',
    });

  if (result.error) {
    console.error(`${project}: could not generate SBOM: ${result.error.message}`);
    failed = true;
    continue;
  }
  if (result.status !== 0) {
    if (result.stderr) process.stderr.write(`${project}:\n${result.stderr}`);
    if (result.stdout) process.stdout.write(`${project}:\n${result.stdout}`);
    failed = true;
    continue;
  }

  try {
    const sbom = JSON.parse(result.stdout);
    const outputPath = resolve(outputDirectory, `${project}-sbom.cdx.json`);
    writeFileSync(outputPath, `${JSON.stringify(sbom, null, 2)}\n`, 'utf8');
    console.log(`${project}: CycloneDX SBOM saved to ${outputPath}.`);
  } catch (error) {
    console.error(`${project}: npm returned invalid SBOM JSON: ${error.message}`);
    failed = true;
  }
}

if (failed) process.exitCode = 1;
