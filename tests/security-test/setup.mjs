import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { accountsPath, configPath, validateTarget } from './security-test-config.mjs';
import { loadGeneratedAccounts, loginRole, roleDefinitions } from './security-test-auth.mjs';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fixtures = {};
const roles = {};

async function ask(prompt) {
  const interfaceInstance = createInterface({ input: stdin, output: stdout });
  try {
    return (await interfaceInstance.question(prompt)).trim();
  } finally {
    interfaceInstance.close();
  }
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Accept: 'application/json',
      ...options.headers,
    },
  });

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`API returned a non-JSON response (HTTP ${response.status}).`);
  }
  if (!response.ok || body?.success === false) {
    const details = [body?.code, body?.message]
      .filter((value) => typeof value === 'string' && value.trim())
      .map((value) => value.replace(/[\r\n\t]+/g, ' ').trim())
      .join(': ')
      .slice(0, 300);
    const serverLogHint = response.status >= 500 ? ' Check the backend console for the matching stack trace.' : '';
    throw new Error(
      `API request failed with HTTP ${response.status}${details ? `: ${details}` : ''}.${serverLogHint}`,
    );
  }
  return body;
}

async function getJson(baseUrl, token, path) {
  return requestJson(`${baseUrl}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

async function tryDiscover(baseUrl, token, path, label) {
  try {
    return await getJson(baseUrl, token, path);
  } catch (error) {
    stdout.write(`Could not discover ${label}: ${error.message}\n`);
    return undefined;
  }
}

function setFixture(name, value) {
  if (typeof value === 'string' && uuidPattern.test(value)) fixtures[name] = value;
}

async function discoverFixtures(baseUrl) {
  setFixture('SECURITY_EMPLOYEE_A_ID', roles.USER_A?.employeeId);
  setFixture('SECURITY_EMPLOYEE_B_ID', roles.USER_B?.employeeId);
  setFixture('SECURITY_USER_B_ID', roles.USER_B?.userId);

  const hrToken = roles.HR?.accessToken;
  if (hrToken) {
    const storesResponse = await tryDiscover(baseUrl, hrToken, '/api/v1/stores', 'store IDs');
    const stores = Array.isArray(storesResponse?.data) ? storesResponse.data : [];
    setFixture('SECURITY_STORE_ID', stores[0]?.id);
  }

  const userBToken = roles.USER_B?.accessToken;
  if (userBToken) {
    const leaveResponse = await tryDiscover(
      baseUrl,
      userBToken,
      '/api/v1/leave-requests/me?page=0&size=50',
      'USER B leave request ID',
    );
    const leaveRequests = Array.isArray(leaveResponse?.data) ? leaveResponse.data : [];
    setFixture('SECURITY_LEAVE_B_ID', leaveRequests[0]?.id);
  }
}

async function askForOptionalFixture(name, description) {
  if (fixtures[name]) return;
  const value = await ask(`${description} (UUID, or Enter to skip): `);
  if (!value) return;
  if (!uuidPattern.test(value)) throw new Error(`${name} must be a UUID.`);
  fixtures[name] = value;
}

async function main() {
  const generatedAccounts = await loadGeneratedAccounts(accountsPath);
  stdout.write('A01 generated test accounts loaded; no per-role credentials are required.\n');
  stdout.write('Only login and read-only fixture discovery requests will be sent.\n\n');

  const environment = (await ask('Target type (local/staging): ')).toLowerCase();
  const rawBaseUrl = await ask('API origin (for example http://127.0.0.1:8080): ');
  const target = validateTarget(rawBaseUrl, environment, true);

  stdout.write(`\nTarget: ${environment} ${target.origin}\n`);
  stdout.write('Only continue if you own or are explicitly authorized to test this environment.\n');
  const approval = await ask('Type YES to approve this target and continue: ');
  if (approval !== 'YES') throw new Error('Target was not approved; no requests were sent.');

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

  await discoverFixtures(target.origin);

  await askForOptionalFixture(
    'SECURITY_NEIGHBOR_EMPLOYEE_ID',
    'Employee ID not belonging to USER A or USER B for A01.2.6',
  );
  await askForOptionalFixture('SECURITY_STORE_ID', 'Store ID for the attendance access matrix');
  await askForOptionalFixture('SECURITY_LEAVE_B_ID', "Existing USER B leave request ID for A01.2.3");
  await askForOptionalFixture('SECURITY_OUT_OF_SCOPE_STORE_ID', 'Store outside the MANAGER assigned scope');
  await askForOptionalFixture(
    'SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID',
    'Employee ID outside that manager scope',
  );

  const config = {
    version: 1,
    environment,
    baseUrl: target.origin,
    approved: true,
    roles,
    fixtures,
  };
  await mkdir(dirname(configPath), { recursive: true, mode: 0o700 });
  await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });

  stdout.write(`\nSaved local configuration to ${configPath}; passwords and tokens were not printed.\n`);
  stdout.write('Configured roles:\n');
  for (const role of roleDefinitions) {
    const details = roles[role.key];
    stdout.write(`  ${role.label}: ${details ? details.roles.join(', ') : 'not configured'}\n`);
  }
  stdout.write('Fixture IDs:\n');
  for (const [name, value] of Object.entries(fixtures)) stdout.write(`  ${name}: ${value}\n`);
  stdout.write('\nRun npm test. Missing roles or fixtures cause dependent cases to skip, not pass.\n');
}

main().catch((error) => {
  stdout.write(`\nSetup failed: ${error.message}\n`);
  process.exitCode = 1;
});
