import { readFile } from 'node:fs/promises';

export const roleDefinitions = [
  { key: 'SUPER_ADMIN', label: 'SUPER_ADMIN', aliases: ['SUPER_ADMIN'] },
  { key: 'ADMIN', label: 'ADMIN', aliases: ['ADMIN'] },
  { key: 'HR', label: 'HR', aliases: ['HR', 'HR_MANAGER'] },
  { key: 'MANAGER', label: 'MANAGER', aliases: ['MANAGER'] },
  { key: 'USER_A', label: 'USER A', aliases: ['USER', 'EMPLOYEE'] },
  { key: 'USER_B', label: 'USER B', aliases: ['USER', 'EMPLOYEE'] },
];

export async function loadGeneratedAccounts(accountsPath) {
  let saved;
  try {
    saved = JSON.parse(await readFile(accountsPath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(
        'No generated accounts found. Start the backend with the security-test profile and seed flag first.',
      );
    }
    throw new Error(`Cannot read generated account file (${error.message}).`);
  }

  if (saved?.project !== 'HRM' || saved?.version !== 1 || !saved?.accounts) {
    throw new Error('Generated account file has an unsupported format. Restart the backend seeder.');
  }

  const accounts = {};
  for (const role of roleDefinitions) {
    const account = saved.accounts[role.key];
    if (
      typeof account?.email !== 'string'
      || typeof account?.password !== 'string'
      || account.password.length < 32
    ) {
      throw new Error(`Generated credentials for ${role.label} are missing or invalid.`);
    }
    accounts[role.key] = account;
  }
  return accounts;
}

export function decodeExpiry(accessToken) {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8'));
    if (typeof payload.exp === 'number') return payload.exp * 1000;
  } catch {
    // The API validates the token; unreadable expiry means it must not be trusted.
  }
  return 0;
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

export async function loginRole(baseUrl, role, account) {
  const response = await requestJson(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: account.email, password: account.password }),
  });
  const result = response?.data;
  const user = result?.user;
  const actualRoles = Array.isArray(user?.roles) ? user.roles.map((value) => String(value).toUpperCase()) : [];
  if (!result?.accessToken || !result?.refreshToken || !user?.id) {
    throw new Error(`${role.label}: login response did not contain the expected token and user fields.`);
  }
  if (!role.aliases.some((alias) => actualRoles.includes(alias))) {
    throw new Error(
      `${role.label}: account has role(s) ${actualRoles.join(', ') || '(none)'}, expected one of ${role.aliases.join('/')}.`,
    );
  }

  const expiresAt = decodeExpiry(result.accessToken);
  if (!expiresAt) throw new Error(`${role.label}: access token has no readable expiry.`);

  return {
    email: account.email,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresAt,
    userId: user.id,
    employeeId: user.employee?.id,
    roles: actualRoles,
  };
}

export async function refreshAccessToken(baseUrl, refreshToken) {
  const response = await requestJson(`${baseUrl}/api/v1/auth/refresh-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  const accessToken = response?.data?.accessToken;
  if (!accessToken) throw new Error('Token refresh response did not contain an access token.');
  return accessToken;
}

export async function verifyAccessTokenIdentity(baseUrl, accessToken) {
  const response = await fetch(`${baseUrl}/api/v1/users/me`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
  if ([401, 403].includes(response.status)) return undefined;

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`API returned a non-JSON response while validating an access token (HTTP ${response.status}).`);
  }
  if (!response.ok || body?.success === false) {
    throw new Error(`Could not validate an existing access token (HTTP ${response.status}).`);
  }

  const user = body?.data;
  if (typeof user?.id !== 'string') {
    throw new Error('Current-user response did not contain a user ID.');
  }
  return {
    userId: user.id,
    employeeId: user.employee?.id,
  };
}
