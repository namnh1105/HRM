import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSecurityConfig } from './security-test-config.mjs';

const config = loadSecurityConfig();
const rawBaseUrl = config.baseUrl;
const environment = config.environment;
let baseUrl;
let suiteSkipReason;

if (!rawBaseUrl) {
  suiteSkipReason = 'Set BASE_URL to an explicitly approved local or staging API.';
} else if (!['local', 'staging'].includes(environment)) {
  suiteSkipReason = 'Set SECURITY_TEST_ENV to "local" or "staging".';
} else if (!config.approved) {
  suiteSkipReason = 'Set SECURITY_TEST_APPROVED=YES only after confirming the target and test data.';
} else {
  baseUrl = new URL(rawBaseUrl);
  assert.equal(baseUrl.username, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.password, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.search, '', 'BASE_URL must not contain query parameters.');
  assert.equal(baseUrl.hash, '', 'BASE_URL must not contain a fragment.');

  const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(baseUrl.hostname);
  if (environment === 'local') assert.ok(isLoopback, 'Local target must use loopback.');
  else assert.equal(baseUrl.protocol, 'https:', 'Staging target must use HTTPS.');
}

function skipReason(role) {
  if (suiteSkipReason) return suiteSkipReason;
  if (role && !config.roles[role]) return `No ${role} token; run "npm run setup".`;
  return false;
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl.origin}${path}`, {
    ...options,
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
  const text = await response.text();
  assert.ok(Buffer.byteLength(text, 'utf8') <= 1_000_000);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { response, text, body };
}

function containsSensitiveData(value) {
  if (!value || typeof value !== 'object') return false;
  for (const [key, nested] of Object.entries(value)) {
    const normalized = key.toLowerCase();
    if ([
      'password',
      'accesstoken',
      'refreshtoken',
      'token',
      'googleid',
      'googlesecret',
      'clientsecret',
      'jwtsecret',
      'encryptionkey',
    ].includes(normalized)) {
      return true;
    }
    if (typeof nested === 'object' && containsSensitiveData(nested)) return true;
  }
  return false;
}

test('A02.1 staging transport is HTTPS', {
  skip: suiteSkipReason,
}, () => {
  if (environment === 'staging') assert.equal(baseUrl.protocol, 'https:');
});

test('A02.2 malformed bearer tokens do not authenticate', {
  skip: skipReason(),
}, async () => {
  const { response } = await request('/api/v1/users/me', {
    headers: { Authorization: 'Bearer invalid.token.value', Accept: 'application/json' },
  });
  assert.equal(response.status, 401);
});

test('A02.3 tampered access token does not authenticate', {
  skip: skipReason(),
}, async () => {
  const token = config.roles.ADMIN;
  assert.ok(token, 'No ADMIN token');
  const parts = token.split('.');
  assert.equal(parts.length, 3);
  const signature = parts[2];
  parts[2] = signature.endsWith('A') ? `${signature.slice(0, -1)}B` : `${signature.slice(0, -1)}A`;

  const { response } = await request('/api/v1/users/me', {
    headers: { Authorization: `Bearer ${parts.join('.')}`, Accept: 'application/json' },
  });
  assert.equal(response.status, 401);
});

test('A02.4 wrong password response exposes no password or token', {
  skip: skipReason('ADMIN'),
}, async () => {
  const email = config.roleDetails.ADMIN?.email;
  assert.ok(email, 'Shared setup did not save the ADMIN account email.');
  const { response, body, text } = await request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      email,
      password: 'definitely-wrong-A02-password',
    }),
  });

  assert.equal(response.status, 401);
  assert.equal(containsSensitiveData(body), false);
  assert.doesNotMatch(text, /stacktrace|traceback|at com\.hainam|"password"\s*:/i);
});

test('A02.5 profile response does not expose password or OAuth secrets', {
  skip: skipReason('USER_A'),
}, async () => {
  const { response, body } = await request('/api/v1/users/me', {
    headers: {
      Authorization: `Bearer ${config.roles.USER_A}`,
      Accept: 'application/json',
    },
  });
  assert.ok(response.status >= 200 && response.status < 300);
  assert.equal(containsSensitiveData(body), false);
  assert.equal(response.headers.get('cache-control')?.includes('no-store'), true);
});
