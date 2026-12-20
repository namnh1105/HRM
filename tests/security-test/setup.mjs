import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { accountsPath, configPath, validateTarget } from './security-test-config.mjs';
import { loadGeneratedAccounts, loginRole, roleDefinitions } from './security-test-auth.mjs';

const roles = {};

async function ask(prompt) {
  const interfaceInstance = createInterface({ input: stdin, output: stdout });
  try {
    return (await interfaceInstance.question(prompt)).trim();
  } finally {
    interfaceInstance.close();
  }
}

async function main() {
  const generatedAccounts = await loadGeneratedAccounts(accountsPath);
  stdout.write('A01 generated test accounts loaded; no per-role credentials are required.\n');
  stdout.write('No existing business records will be discovered or used as fixtures.\n\n');

  const environment = (await ask('Target environment (test): ')).toLowerCase();
  const rawBaseUrl = await ask('API origin (for example http://127.0.0.1:8080): ');
  const target = validateTarget(rawBaseUrl, environment, true);

  stdout.write(`\nTarget: ${environment} ${target.origin}\n`);
  stdout.write('Only continue if you own or are explicitly authorized to test this environment.\n');
  const approval = await ask('Type YES to approve this target and continue: ');
  if (approval !== 'YES') throw new Error('Target was not approved; no requests were sent.');

  const disposableConfirmation = await ask(
    'Confirm this is an isolated disposable database that will be discarded after the run (type DISPOSABLE): ',
  );
  if (disposableConfirmation !== 'DISPOSABLE') {
    throw new Error('Disposable database was not confirmed; no requests were sent.');
  }

  for (const role of roleDefinitions) {
    const account = generatedAccounts[role.key];
    roles[role.key] = await loginRole(target.origin, role, account);
    stdout.write(`${role.label}: login verified (${roles[role.key].roles.join(', ')}).\n`);
  }

  const configuredUsers = new Map();
  for (const [role, details] of Object.entries(roles)) {
    const previousRole = configuredUsers.get(details.userId);
    if (previousRole) {
      throw new Error(`${previousRole} and ${role} must use different accounts for an isolated role matrix.`);
    }
    configuredUsers.set(details.userId, role);
  }

  const config = {
    version: 1,
    environment,
    baseUrl: target.origin,
    approved: true,
    disposableDatabase: true,
    teardown: 'discard-database',
    roles,
    fixtures: {},
  };
  await mkdir(dirname(configPath), { recursive: true, mode: 0o700 });
  await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });

  stdout.write(`\nSaved local configuration to ${configPath}; passwords and tokens were not printed.\n`);
  stdout.write('Configured roles:\n');
  for (const role of roleDefinitions) {
    const details = roles[role.key];
    stdout.write(`  ${role.label}: ${details ? details.roles.join(', ') : 'not configured'}\n`);
  }
  stdout.write('\nRun npm test, then discard the isolated database. Runtime tests skip if roles are unavailable.\n');
}

main().catch((error) => {
  stdout.write(`\nSetup failed: ${error.message}\n`);
  process.exitCode = 1;
});
