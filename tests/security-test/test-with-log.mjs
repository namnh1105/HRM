import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, writeSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const securityTestDirectory = fileURLToPath(new URL('.', import.meta.url));
const resultsDirectory = resolve(securityTestDirectory, 'results');
const logPath = resolve(resultsDirectory, 'npm-test.log');
const testFiles = [
  'security-test-config.test.mjs',
  'runtime-test-helpers.test.mjs',
  'a01-access-control.test.mjs',
  'a02-security-misconfiguration.test.mjs',
  'a02-a04-static-controls.test.mjs',
  'a03-supply-chain.test.mjs',
  'a04-cryptographic-failures.test.mjs',
  'a05-injection.test.mjs',
  'a06-insecure-design.test.mjs',
  'a06-rate-limit-stress.test.mjs',
  'a07-authentication.test.mjs',
  'a07-session-management.test.mjs',
  'a08-integrity.test.mjs',
  'a09-logging.test.mjs',
  'a10-exceptional-conditions.test.mjs',
];

const mode = process.argv[2];
if (!['prepare', 'run'].includes(mode)) {
  throw new Error('Usage: node test-with-log.mjs <prepare|run>');
}

mkdirSync(resultsDirectory, { recursive: true });
const logFd = openSync(logPath, mode === 'prepare' ? 'w' : 'a', 0o600);
let logWriteError;

function log(text) {
  const buffer = Buffer.isBuffer(text) ? text : Buffer.from(text);
  if (!logWriteError) {
    try {
      writeSync(logFd, buffer);
    } catch (error) {
      logWriteError = error;
      process.stderr.write(`Could not write test log ${logPath}: ${error.message}\n`);
    }
  }
}

function runStep(label, args) {
  const header = `\n=== ${label} (${new Date().toISOString()}) ===\n`;
  process.stdout.write(header);
  log(header);

  return new Promise((resolveStep) => {
    const child = spawn(process.execPath, args, {
      cwd: securityTestDirectory,
      stdio: ['inherit', 'pipe', 'pipe'],
      windowsHide: true,
    });

    child.stdout.on('data', (chunk) => {
      process.stdout.write(chunk);
      log(chunk);
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(chunk);
      log(chunk);
    });
    child.on('error', (error) => {
      const message = `Could not start ${label}: ${error.message}\n`;
      process.stderr.write(message);
      log(message);
      resolveStep(1);
    });
    child.on('close', (code, signal) => {
      resolveStep(code ?? (signal ? 1 : 0));
    });
  });
}

let exitCode = 0;
try {
  if (mode === 'prepare') {
    log(`HRM security test run started: ${new Date().toISOString()}\n`);
    exitCode = await runStep('runtime preflight', ['prepare.mjs']);
  } else {
    exitCode = await runStep('Node security tests', [
      '--test',
      '--test-reporter=spec',
      ...testFiles,
    ]);
    log(`\nHRM security test exit code: ${exitCode}\n`);
  }
} finally {
  closeSync(logFd);
}

if (logWriteError) exitCode = 1;
process.exitCode = exitCode;
