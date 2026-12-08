import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const patterns = [
  ['private key PEM', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['AWS access key ID', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9_]{36,}\b/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Stripe live secret key', /\bsk_live_[0-9A-Za-z]{20,}\b/],
];
const ignoredDirectories = new Set(['.git', 'node_modules', 'target', 'build', 'dist', '.expo']);

const listedFiles = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard'],
  { cwd: repositoryRoot, encoding: 'utf8' },
).split(/\r?\n/).filter(Boolean);

const findings = [];
for (const relativePath of listedFiles) {
  const pathParts = relativePath.split(/[\\/]/);
  if (pathParts.some((part) => ignoredDirectories.has(part))) continue;

  const absolutePath = resolve(repositoryRoot, relativePath);
  if (statSync(absolutePath).size > 2 * 1024 * 1024) continue;
  const contents = readFileSync(absolutePath, 'utf8');
  if (contents.includes('\0')) continue;

  for (const [label, pattern] of patterns) {
    if (pattern.test(contents)) findings.push({ label, relativePath });
  }
}

if (findings.length) {
  for (const finding of findings) {
    console.error(`Potential ${finding.label} in ${finding.relativePath}; candidate value redacted.`);
  }
  console.error(`Found ${findings.length} potential secret pattern(s). Verify locally; this scan is not exhaustive.`);
  process.exitCode = 1;
} else {
  console.log(`No configured high-confidence secret patterns found in ${listedFiles.length} repository files.`);
}
