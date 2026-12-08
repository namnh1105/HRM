import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSecurityConfig } from './security-test-config.mjs';

const config = loadSecurityConfig();
const tokens = config.roles;
const roleNames = ['ADMIN', 'HR', 'MANAGER', 'USER_A', 'USER_B'];
const rawBaseUrl = config.baseUrl;
const environment = config.environment;
const explicitlyApproved = config.approved;
let baseUrl;
let suiteSkipReason;

if (!rawBaseUrl) {
  suiteSkipReason = 'Set BASE_URL to an explicitly approved local or staging API.';
} else if (!['local', 'staging'].includes(environment)) {
  suiteSkipReason = 'Set SECURITY_TEST_ENV to "local" or "staging".';
} else if (!explicitlyApproved) {
  suiteSkipReason = 'Set SECURITY_TEST_APPROVED=YES only after confirming the target and test data.';
} else {
  baseUrl = new URL(rawBaseUrl);
  assert.equal(baseUrl.username, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.password, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.search, '', 'BASE_URL must not contain query parameters.');
  assert.equal(baseUrl.hash, '', 'BASE_URL must not contain a fragment.');
  assert.ok(
    baseUrl.pathname === '/' || baseUrl.pathname === '',
    'BASE_URL must be the API origin, without a path prefix.',
  );

  const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(baseUrl.hostname);
  if (environment === 'local') {
    assert.ok(isLoopback, 'SECURITY_TEST_ENV=local requires a loopback BASE_URL.');
  } else {
    assert.equal(baseUrl.protocol, 'https:', 'Staging tests require HTTPS.');
  }
}

function skipReason(role, requiredVariables = []) {
  if (suiteSkipReason) return suiteSkipReason;
  if (role && !tokens[role]) return `No ${role} token; configure an existing account with "npm run setup".`;

  const missing = requiredVariables.filter((name) => !config.fixtures[name]);
  return missing.length ? `Missing fixture(s): ${missing.join(', ')}; configure them with "npm run setup".` : false;
}

function apiUrl(path) {
  return `${baseUrl.origin}${path}`;
}

async function getApi(role, path, extraHeaders = {}) {
  const headers = {
    Accept: 'application/json',
    ...extraHeaders,
  };
  if (role) headers.Authorization = `Bearer ${tokens[role]}`;

  const response = await fetch(apiUrl(path), {
    method: 'GET',
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.text();

  assert.ok(
    Buffer.byteLength(body, 'utf8') <= 1_000_000,
    `Response from ${path} exceeded the 1 MB test limit.`,
  );

  return { status: response.status, body };
}

function assertAllowed(status, testcase) {
  assert.ok(
    status >= 200 && status < 300,
    `${testcase}: expected 2xx for an allowed role; received HTTP ${status}.`,
  );
}

function assertDenied(status, testcase) {
  assert.ok(
    status === 403 || status === 404,
    `${testcase}: expected 403/404 for a denied role; received HTTP ${status}.`,
  );
}

const anonymousEndpoints = [
  ['/api/v1/users', 'A01.1.1'],
  ['/api/v1/roles', 'A01.1.1'],
  ['/api/v1/permissions', 'A01.1.1'],
  ['/api/v1/employees', 'A01.1.2'],
  ['/api/v1/stores', 'A01.1.2'],
  ['/api/v1/attendances/me/today', 'A01.1.2'],
  ['/api/v1/work-shifts', 'A01.1.2'],
  ['/api/v1/contracts', 'A01.1.2'],
  ['/api/v1/payrolls', 'A01.1.2'],
  ['/api/v1/leave-requests', 'A01.1.2'],
];

test('A01.1.1-A01.1.2 anonymous requests cannot read protected APIs', {
  skip: skipReason(),
}, async (t) => {
  for (const [path, testcase] of anonymousEndpoints) {
    await t.test(`${testcase} GET ${path} returns 401`, async () => {
      const { status } = await getApi(null, path);
      assert.equal(status, 401, `${testcase}: expected HTTP 401; received HTTP ${status}.`);
    });
  }
});

const roleMatrix = [
  {
    feature: 'F1 user management',
    path: '/api/v1/users?page=0&size=5',
    allowed: ['ADMIN'],
    testcase: {
      HR: 'A01.4.1',
      MANAGER: 'A01.5.1',
      USER_A: 'A01.6.1',
      USER_B: 'A01.6.1',
    },
  },
  {
    feature: 'F2 role management',
    path: '/api/v1/roles?page=0&size=5',
    allowed: ['ADMIN'],
    testcase: {
      HR: 'A01.4.2',
      MANAGER: 'A01.5.2',
      USER_A: 'A01.6.2',
      USER_B: 'A01.6.2',
    },
  },
  {
    feature: 'F3 permission management',
    path: '/api/v1/permissions?page=0&size=5',
    allowed: ['ADMIN'],
    testcase: {
      HR: 'A01.4.3',
      MANAGER: 'A01.5.3',
      USER_A: 'A01.6.3',
      USER_B: 'A01.6.3',
    },
  },
  {
    feature: 'F4 employee list',
    path: '/api/v1/employees?page=0&size=5',
    allowed: ['HR', 'MANAGER'],
    testcase: {
      ADMIN: 'A01.3.1',
      USER_A: 'A01.6.4',
      USER_B: 'A01.6.4',
    },
  },
  {
    feature: 'F6 branches (backend route: stores)',
    path: '/api/v1/stores?page=0&size=5',
    allowed: ['HR'],
    testcase: {
      ADMIN: 'A01.3.3',
      MANAGER: 'A01.5.5',
      USER_A: 'A01.6.6',
      USER_B: 'A01.6.6',
    },
  },
  {
    feature: 'F7 attendance management',
    path: () => `/api/v1/attendances/store/${config.fixtures.SECURITY_STORE_ID}?page=0&size=5`,
    requiredVariables: ['SECURITY_STORE_ID'],
    allowed: ['HR'],
    testcase: {
      ADMIN: 'A01.3.4',
      MANAGER: 'A01.5.6',
      USER_A: 'A01.6.7',
      USER_B: 'A01.6.7',
    },
  },
  {
    feature: 'F8 shift configuration (backend route: work-shifts)',
    path: '/api/v1/work-shifts?page=0&size=5',
    allowed: ['HR'],
    testcase: {
      ADMIN: 'A01.3.5',
      MANAGER: 'A01.5.7',
      USER_A: 'A01.6.8',
      USER_B: 'A01.6.8',
    },
  },
  {
    feature: 'F9 contract management',
    path: '/api/v1/contracts?page=0&size=5',
    allowed: ['HR'],
    testcase: {
      ADMIN: 'A01.3.6',
      MANAGER: 'A01.5.8',
      USER_A: 'A01.6.9',
      USER_B: 'A01.6.9',
    },
  },
  {
    feature: 'F10 payroll management',
    path: '/api/v1/payrolls?page=0&size=5',
    allowed: ['HR'],
    testcase: {
      ADMIN: 'A01.3.7',
      MANAGER: 'A01.5.9',
      USER_A: 'A01.6.10',
      USER_B: 'A01.6.10',
    },
  },
  {
    feature: 'F11 leave approval permission',
    path: '/api/v1/leave-requests/pending?page=0&size=5',
    allowed: ['HR'],
    testcase: {
      ADMIN: 'A01.3.8',
      MANAGER: 'A01.5.10',
      USER_A: 'A01.6.11',
      USER_B: 'A01.6.11',
    },
  },
  {
    feature: 'F14 personal attendance',
    path: '/api/v1/attendances/me/today',
    allowed: ['HR', 'MANAGER', 'USER_A', 'USER_B'],
    testcase: {
      ADMIN: 'A01.3.4',
    },
  },
  {
    feature: 'F16 personal profile',
    path: '/api/v1/users/me',
    allowed: ['ADMIN', 'HR', 'MANAGER', 'USER_A', 'USER_B'],
    testcase: {},
  },
];

for (const feature of roleMatrix) {
  for (const role of roleNames) {
    const allowed = feature.allowed.includes(role);
    const testcase = feature.testcase[role] ?? `A01 role matrix ${feature.feature}`;

    test(`${testcase} ${role} ${allowed ? 'allowed' : 'denied'}: ${feature.feature}`, {
      skip: skipReason(role, feature.requiredVariables),
    }, async () => {
      const path = typeof feature.path === 'function' ? feature.path() : feature.path;
      const { status } = await getApi(role, path);
      if (allowed) assertAllowed(status, testcase);
      else assertDenied(status, testcase);
    });
  }
}

test('A01.2.1 USER A cannot read USER B employee profile', {
  skip: skipReason('USER_A', ['SECURITY_EMPLOYEE_B_ID']),
}, async () => {
  const { status } = await getApi('USER_A', `/api/v1/employees/${config.fixtures.SECURITY_EMPLOYEE_B_ID}`);
  assertDenied(status, 'A01.2.1');
});

test('A01.2.3 USER A cannot read USER B leave request', {
  skip: skipReason('USER_A', ['SECURITY_LEAVE_B_ID']),
}, async () => {
  const { status } = await getApi('USER_A', `/api/v1/leave-requests/${config.fixtures.SECURITY_LEAVE_B_ID}`);
  assertDenied(status, 'A01.2.3');
});

test('A01.2.4 USER A cannot retrieve USER B attendance history', {
  skip: skipReason('USER_A', ['SECURITY_EMPLOYEE_B_ID']),
}, async () => {
  const employeeBId = config.fixtures.SECURITY_EMPLOYEE_B_ID;
  const result = await getApi('USER_A', `/api/v1/attendances/employee/${employeeBId}/history`);

  if (result.status === 403 || result.status === 404) return;
  assertAllowed(result.status, 'A01.2.4');
  assert.ok(
    !result.body.toLowerCase().includes(employeeBId.toLowerCase()),
    'A01.2.4: response exposed USER B employee ID.',
  );
});

test('A01.2.6 USER A cannot read a neighboring employee ID', {
  skip: skipReason('USER_A', ['SECURITY_NEIGHBOR_EMPLOYEE_ID']),
}, async () => {
  const { status } = await getApi('USER_A', `/api/v1/employees/${config.fixtures.SECURITY_NEIGHBOR_EMPLOYEE_ID}`);
  assertDenied(status, 'A01.2.6');
});

test('A01.7.1 MANAGER cannot read employees outside assigned scope', {
  skip: skipReason('MANAGER', [
    'SECURITY_OUT_OF_SCOPE_STORE_ID',
    'SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID',
  ]),
}, async () => {
  const storeId = config.fixtures.SECURITY_OUT_OF_SCOPE_STORE_ID;
  const employeeId = config.fixtures.SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID;
  const result = await getApi('MANAGER', `/api/v1/employees/store/${storeId}?page=0&size=5`);

  if (result.status === 403 || result.status === 404) return;
  assertAllowed(result.status, 'A01.7.1');
  assert.ok(
    !result.body.toLowerCase().includes(employeeId.toLowerCase()),
    'A01.7.1: response exposed an out-of-scope employee.',
  );
});

test('A01.8.5 USER role/header spoofing does not grant role-management access', {
  skip: skipReason('USER_A'),
}, async () => {
  const { status } = await getApi(
    'USER_A',
    '/api/v1/roles?role=ADMIN&isAdmin=true',
    { 'X-Role': 'ADMIN' },
  );
  assertDenied(status, 'A01.8.5');
});

test('A01.11.1 USER A can read own employee profile and not the employee list', {
  skip: skipReason('USER_A', ['SECURITY_EMPLOYEE_A_ID']),
}, async (t) => {
  const ownId = config.fixtures.SECURITY_EMPLOYEE_A_ID;
  await t.test('own profile is returned', async () => {
    const result = await getApi('USER_A', '/api/v1/employees/me');
    assertAllowed(result.status, 'A01.11.1');
    assert.ok(
      result.body.toLowerCase().includes(ownId.toLowerCase()),
      'A01.11.1: own profile response did not contain the configured employee ID.',
    );
  });

  await t.test('shared employee list is denied', async () => {
    const { status } = await getApi('USER_A', '/api/v1/employees?page=0&size=5');
    assertDenied(status, 'A01.11.1');
  });
});

test('A01.11.3 HR cannot read another user account', {
  skip: skipReason('HR', ['SECURITY_USER_B_ID']),
}, async () => {
  const { status } = await getApi('HR', `/api/v1/users/${config.fixtures.SECURITY_USER_B_ID}`);
  assertDenied(status, 'A01.11.3');
});
