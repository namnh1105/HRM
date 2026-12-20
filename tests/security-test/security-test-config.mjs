import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const configPath = join(homedir(), '.hrm-security-test', 'a01-config.json');
export const accountsPath = join(homedir(), '.hrm-security-test', 'a01-accounts.json');
export const allowedTestOrigins = new Set([
  'http://127.0.0.1:8080',
  'http://localhost:8080',
  'http://[::1]:8080',
  'https://127.0.0.1:8443',
  'https://localhost:8443',
  'https://[::1]:8443',
]);

const roleTokenEnv = {
  SUPER_ADMIN: 'SUPER_ADMIN_TOKEN',
  ADMIN: 'ADMIN_TOKEN',
  HR: 'HR_TOKEN',
  MANAGER: 'MANAGER_TOKEN',
  USER_A: 'USER_A_TOKEN',
  USER_B: 'USER_B_TOKEN',
};

export const fixtureEnvNames = [
  'SECURITY_STORE_ID',
  'SECURITY_NEIGHBOR_EMPLOYEE_ID',
  'SECURITY_LEAVE_B_ID',
  'SECURITY_LEAVE_APPROVAL_CONTROL_ID',
  'SECURITY_LEAVE_DENIED_ID',
  'SECURITY_PAYROLL_A_RECORD_ID',
  'SECURITY_PAYROLL_B_EMPLOYEE_ID',
  'SECURITY_PAYROLL_B_RECORD_ID',
  'SECURITY_OUT_OF_SCOPE_STORE_ID',
  'SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID',
];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readSavedConfig() {
  if (!existsSync(configPath)) return undefined;

  try {
    return JSON.parse(readFileSync(configPath, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${configPath}: ${error.message}`);
  }
}

export function loadSecurityConfig() {
  const saved = readSavedConfig();
  const roles = {};
  const fixtures = {};

  for (const [role, envName] of Object.entries(roleTokenEnv)) {
    roles[role] = saved?.roles?.[role]?.accessToken || process.env[envName];
  }

  for (const name of fixtureEnvNames) {
    fixtures[name] = saved?.fixtures?.[name] || process.env[name];
    if (fixtures[name] && !uuidPattern.test(fixtures[name])) {
      throw new Error(`${name} must be a UUID from the disposable test database.`);
    }
  }

  return {
    baseUrl: saved?.baseUrl || process.env.BASE_URL,
    environment: saved?.environment || process.env.SECURITY_TEST_ENV?.toLowerCase(),
    approved: saved?.approved === true || process.env.SECURITY_TEST_APPROVED === 'YES',
    disposableDatabase: saved?.disposableDatabase === true,
    teardown: saved?.teardown,
    roles,
    roleDetails: saved?.roles || {},
    fixtures,
  };
}

export function validateTarget(rawBaseUrl, environment, approved) {
  if (!rawBaseUrl) throw new Error('No target configured. Run "npm run setup" first.');
  if (environment !== 'test') {
    throw new Error('Target environment must be "test".');
  }
  if (!approved) throw new Error('Target is not approved. Run "npm run setup" and confirm it explicitly.');

  let url;
  try {
    url = new URL(rawBaseUrl);
  } catch {
    throw new Error('Target URL is invalid.');
  }

  if (url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) {
    throw new Error('Target URL must be an origin without credentials, query, fragment, or path prefix.');
  }

  if (!allowedTestOrigins.has(url.origin)) {
    throw new Error(`Target origin is not in the test allowlist: ${url.origin}.`);
  }

  return url;
}
