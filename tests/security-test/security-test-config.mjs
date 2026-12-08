import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const configPath = join(homedir(), '.hrm-security-test', 'a01-config.json');
export const accountsPath = join(homedir(), '.hrm-security-test', 'a01-accounts.json');

const roleTokenEnv = {
  ADMIN: 'ADMIN_TOKEN',
  HR: 'HR_TOKEN',
  MANAGER: 'MANAGER_TOKEN',
  USER_A: 'USER_A_TOKEN',
  USER_B: 'USER_B_TOKEN',
};

export const fixtureEnvNames = [
  'SECURITY_STORE_ID',
  'SECURITY_EMPLOYEE_A_ID',
  'SECURITY_EMPLOYEE_B_ID',
  'SECURITY_NEIGHBOR_EMPLOYEE_ID',
  'SECURITY_LEAVE_B_ID',
  'SECURITY_OUT_OF_SCOPE_STORE_ID',
  'SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID',
  'SECURITY_USER_B_ID',
];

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
  }

  return {
    baseUrl: saved?.baseUrl || process.env.BASE_URL,
    environment: saved?.environment || process.env.SECURITY_TEST_ENV?.toLowerCase(),
    approved: saved?.approved === true || process.env.SECURITY_TEST_APPROVED === 'YES',
    roles,
    roleDetails: saved?.roles || {},
    fixtures,
  };
}

export function validateTarget(rawBaseUrl, environment, approved) {
  if (!rawBaseUrl) throw new Error('No target configured. Run "npm run setup" first.');
  if (!['local', 'staging'].includes(environment)) {
    throw new Error('Target environment must be "local" or "staging".');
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

  const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
  if (environment === 'local' && !isLoopback) {
    throw new Error('A local target must use localhost, 127.0.0.1, or ::1.');
  }
  if (environment === 'staging' && url.protocol !== 'https:') {
    throw new Error('Staging targets must use HTTPS.');
  }

  return url;
}
