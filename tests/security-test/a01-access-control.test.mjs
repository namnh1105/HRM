import assert from 'node:assert/strict';
import test from 'node:test';
import { apiRequest } from './runtime-test-helpers.mjs';
import { loadSecurityConfig, validateTarget } from './security-test-config.mjs';

const config = loadSecurityConfig();
const tokens = config.roles;
const roleNames = ['ADMIN', 'HR', 'MANAGER', 'USER_A', 'USER_B'];
const rawBaseUrl = config.baseUrl;
const environment = config.environment;
const explicitlyApproved = config.approved;
let baseUrl;
let suiteSkipReason;

if (!rawBaseUrl) {
  suiteSkipReason = 'Set BASE_URL to an origin in the test allowlist.';
} else if (environment !== 'test') {
  suiteSkipReason = 'Set SECURITY_TEST_ENV to "test".';
} else if (!explicitlyApproved) {
  suiteSkipReason = 'Set SECURITY_TEST_APPROVED=YES only after confirming the target and test data.';
} else if (config.disposableDatabase !== true || config.teardown !== 'discard-database') {
  suiteSkipReason = 'Runtime tests require a disposable test database that will be discarded after the run.';
} else {
  baseUrl = validateTarget(rawBaseUrl, environment, explicitlyApproved);
}

function skipReason(role, requiredVariables = []) {
  if (suiteSkipReason) return suiteSkipReason;
  if (role && !tokens[role]) return `No ${role} token; run "npm run setup" for generated test accounts.`;

  const missing = requiredVariables.filter((name) => !config.fixtures[name]);
  return missing.length
    ? `Missing disposable fixture(s): ${missing.join(', ')}; supply their UUIDs as documented in README.md.`
    : false;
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

async function assertDeniedRead(role, controlRole, path, testcase, extraHeaders = {}, expectedFixtureId) {
  const before = await getApi(controlRole, path);
  assertAllowed(before.status, `${testcase} positive control`);
  if (expectedFixtureId) {
    assert.ok(
      before.body.toLowerCase().includes(expectedFixtureId.toLowerCase()),
      `${testcase}: positive control did not return the disposable fixture.`,
    );
  }

  const denied = await getApi(role, path, extraHeaders);
  assertDenied(denied.status, testcase);

  const after = await getApi(controlRole, path);
  assertAllowed(after.status, `${testcase} positive control after denial`);
  assert.equal(after.body, before.body, `${testcase}: denied read changed the disposable fixture.`);
}

const anonymousEndpoints = [
  ['/api/v1/users', 'A01.1.1', 'ADMIN'],
  ['/api/v1/roles', 'A01.1.1', 'ADMIN'],
  ['/api/v1/permissions', 'A01.1.1', 'ADMIN'],
  ['/api/v1/employees', 'A01.1.2', 'HR'],
  ['/api/v1/stores', 'A01.1.2', 'HR'],
  ['/api/v1/attendances/me/today', 'A01.1.2', 'USER_A'],
  ['/api/v1/work-shifts', 'A01.1.2', 'HR'],
  ['/api/v1/contracts', 'A01.1.2', 'HR'],
  ['/api/v1/payrolls', 'A01.1.2', 'HR'],
  ['/api/v1/leave-requests', 'A01.1.2', 'HR'],
  ['/api/v1/face/status', 'A01.1.2', 'ADMIN'],
  ['/api/v1/admin/cache/names', 'A01.1.4', 'ADMIN'],
];

test('A01.1.1-A01.1.2 anonymous requests cannot read protected APIs', {
  skip: skipReason(),
}, async (t) => {
  for (const [path, testcase, controlRole] of anonymousEndpoints) {
    await t.test(`${testcase} GET ${path} returns 401`, async () => {
      const before = await getApi(controlRole, path);
      assertAllowed(before.status, `${testcase} authenticated positive control`);

      const { status } = await getApi(null, path);
      assert.equal(status, 401, `${testcase}: expected HTTP 401; received HTTP ${status}.`);

      const after = await getApi(controlRole, path);
      assertAllowed(after.status, `${testcase} authenticated positive control after denial`);
      assert.equal(after.body, before.body, `${testcase}: unauthenticated read changed the disposable fixture.`);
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
      if (allowed) {
        const { status } = await getApi(role, path);
        assertAllowed(status, testcase);
      } else {
        await assertDeniedRead(role, feature.allowed[0], path, testcase);
      }
    });
  }
}

test('A01.2.1 USER A cannot read USER B employee profile', {
  skip: skipReason('USER_A') || (!config.roleDetails.USER_B?.employeeId
    ? 'USER B generated employee fixture is unavailable.'
    : false),
}, async () => {
  const employeeBId = config.roleDetails.USER_B.employeeId;
  await assertDeniedRead(
    'USER_A',
    'HR',
    `/api/v1/employees/${employeeBId}`,
    'A01.2.1',
    {},
    employeeBId,
  );
});

test('A01.2.3 USER A cannot read USER B leave request', {
  skip: skipReason('USER_A', ['SECURITY_LEAVE_B_ID']),
}, async () => {
  await assertDeniedRead(
    'USER_A',
    'HR',
    `/api/v1/leave-requests/${config.fixtures.SECURITY_LEAVE_B_ID}`,
    'A01.2.3',
    {},
    config.fixtures.SECURITY_LEAVE_B_ID,
  );
});

test('A01.2.4 USER A cannot retrieve USER B attendance history', {
  skip: skipReason('USER_A') || (!config.roleDetails.USER_B?.employeeId
    ? 'USER B generated employee fixture is unavailable.'
    : false),
}, async () => {
  const employeeBId = config.roleDetails.USER_B.employeeId;
  await assertDeniedRead(
    'USER_A',
    'HR',
    `/api/v1/attendances/employee/${employeeBId}/history`,
    'A01.2.4',
  );
});

test('A01.2.6 USER A cannot read USER B payroll by employee ID', {
  skip: skipReason('USER_A', ['SECURITY_PAYROLL_B_EMPLOYEE_ID', 'SECURITY_PAYROLL_B_RECORD_ID']),
}, async () => {
  await assertDeniedRead(
    'USER_A',
    'HR',
    `/api/v1/payrolls/employee/${config.fixtures.SECURITY_PAYROLL_B_EMPLOYEE_ID}`,
    'A01.2.6',
    {},
    config.fixtures.SECURITY_PAYROLL_B_RECORD_ID,
  );
});

test('A01.2.7 USER A cannot read a different employee profile', {
  skip: skipReason('USER_A', ['SECURITY_NEIGHBOR_EMPLOYEE_ID']),
}, async () => {
  const employeeId = config.fixtures.SECURITY_NEIGHBOR_EMPLOYEE_ID;
  assert.notEqual(employeeId, config.roleDetails.USER_A?.employeeId, 'Fixture must not belong to USER A.');
  assert.notEqual(employeeId, config.roleDetails.USER_B?.employeeId, 'Use USER B for A01.2.1 instead.');
  await assertDeniedRead(
    'USER_A',
    'HR',
    `/api/v1/employees/${employeeId}`,
    'A01.2.7',
    {},
    employeeId,
  );
});

test('A01.5.10-A01.6.11 only HR can approve a valid pending leave request', {
  skip: skipReason('HR', ['SECURITY_LEAVE_APPROVAL_CONTROL_ID', 'SECURITY_LEAVE_DENIED_ID'])
    || skipReason('MANAGER')
    || skipReason('USER_A'),
}, async () => {
  const controlId = config.fixtures.SECURITY_LEAVE_APPROVAL_CONTROL_ID;
  const deniedId = config.fixtures.SECURITY_LEAVE_DENIED_ID;
  assert.notEqual(controlId, deniedId, 'Positive and denied leave fixtures must be different records.');
  const controlBefore = await getApi('HR', `/api/v1/leave-requests/${controlId}`);
  assertAllowed(controlBefore.status, 'HR approval positive-control fixture');
  assert.equal(JSON.parse(controlBefore.body)?.data?.status, 'PENDING', 'HR positive-control fixture must start pending.');

  const approved = await apiRequest(`/api/v1/leave-requests/${controlId}/approve`, {
    role: 'HR',
    method: 'PUT',
    body: { approved: true, comment: 'Disposable security-test positive control' },
  });
  assert.ok(approved.status >= 200 && approved.status < 300, `HR approval returned HTTP ${approved.status}.`);
  assert.equal(approved.json?.data?.status, 'APPROVED', 'HR positive control did not approve its disposable fixture.');

  for (const [role, testcase] of [['MANAGER', 'A01.5.10'], ['USER_A', 'A01.6.11']]) {
    const before = await getApi('HR', `/api/v1/leave-requests/${deniedId}`);
    assertAllowed(before.status, `${testcase} HR positive control`);
    const beforeStatus = JSON.parse(before.body)?.data?.status;
    assert.equal(beforeStatus, 'PENDING', `${testcase}: denied fixture must start pending.`);

    const denied = await apiRequest(`/api/v1/leave-requests/${deniedId}/approve`, {
      role,
      method: 'PUT',
      body: { approved: true, comment: 'Disposable security-test denied action' },
    });
    assert.ok([403, 404].includes(denied.status), `${testcase}: ${role} approval returned HTTP ${denied.status}.`);

    const after = await getApi('HR', `/api/v1/leave-requests/${deniedId}`);
    assertAllowed(after.status, `${testcase} HR positive control after denial`);
    assert.equal(JSON.parse(after.body)?.data?.status, 'PENDING', `${testcase}: denied action changed leave status.`);
    assert.equal(after.body, before.body, `${testcase}: denied action changed the disposable leave fixture.`);
  }
});

test('A01.7.1 MANAGER cannot read employees outside assigned scope', {
  skip: skipReason('MANAGER', [
    'SECURITY_OUT_OF_SCOPE_STORE_ID',
    'SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID',
  ]),
}, async () => {
  const storeId = config.fixtures.SECURITY_OUT_OF_SCOPE_STORE_ID;
  const employeeId = config.fixtures.SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID;
  const path = `/api/v1/employees/store/${storeId}?page=0&size=5`;
  const before = await getApi('HR', path);
  assertAllowed(before.status, 'A01.7.1 HR positive control');
  assert.ok(before.body.toLowerCase().includes(employeeId.toLowerCase()), 'HR positive control did not contain the fixture.');

  const result = await getApi('MANAGER', path);

  if (result.status !== 403 && result.status !== 404) assertAllowed(result.status, 'A01.7.1');
  assert.ok(
    !result.body.toLowerCase().includes(employeeId.toLowerCase()),
    'A01.7.1: response exposed an out-of-scope employee.',
  );
  const after = await getApi('HR', path);
  assertAllowed(after.status, 'A01.7.1 HR positive control after denial');
  assert.equal(after.body, before.body, 'A01.7.1: denied read changed the disposable fixture.');
});

test('A01.8.5 USER role/header spoofing does not grant role-management access', {
  skip: skipReason('USER_A'),
}, async () => {
  await assertDeniedRead(
    'USER_A',
    'ADMIN',
    '/api/v1/roles?role=ADMIN&isAdmin=true',
    'A01.8.5',
    { 'X-Role': 'ADMIN' },
  );
});

test('A01.9.1 HTTP method override does not bypass authentication', {
  skip: skipReason(),
}, async () => {
  const path = '/api/v1/users';
  const headers = { 'X-HTTP-Method-Override': 'DELETE' };
  const before = await getApi('ADMIN', path);
  assertAllowed(before.status, 'A01.9.1 positive control');
  const { status } = await getApi(null, path, headers);
  assert.equal(status, 401, 'A01.9.1: unauthenticated method-override request was not rejected.');
  const after = await getApi('ADMIN', path);
  assertAllowed(after.status, 'A01.9.1 positive control after denial');
  assert.equal(after.body, before.body, 'A01.9.1: method-override probe changed the disposable fixture.');
});

test('A01.9.2 encoded API path variants do not expose protected data', {
  skip: skipReason(),
}, async (t) => {
  for (const path of ['/api/v1/%75sers']) {
    await t.test(path, async () => {
      const positive = await getApi('ADMIN', '/api/v1/users');
      assertAllowed(positive.status, 'A01.9.2 canonical-route positive control');

      const { status } = await getApi(null, path);
      assert.ok([401, 404].includes(status), `Path variant returned HTTP ${status}.`);

      const after = await getApi('ADMIN', '/api/v1/users');
      assertAllowed(after.status, 'A01.9.2 canonical-route positive control after denial');
      assert.equal(after.body, positive.body, 'A01.9.2: path probe changed the disposable fixture.');
    });
  }
});

test('A01.11.1 USER A can read own employee profile and not the employee list', {
  skip: skipReason('USER_A'),
}, async (t) => {
  const ownId = config.roleDetails.USER_A?.employeeId;
  assert.ok(ownId, 'USER A login did not provide its generated employee ID.');
  await t.test('own profile is returned', async () => {
    const result = await getApi('USER_A', '/api/v1/employees/me');
    assertAllowed(result.status, 'A01.11.1');
    assert.ok(
      result.body.toLowerCase().includes(ownId.toLowerCase()),
      'A01.11.1: own profile response did not contain the configured employee ID.',
    );
  });

  await t.test('shared employee list is denied', async () => {
    await assertDeniedRead('USER_A', 'HR', '/api/v1/employees?page=0&size=5', 'A01.11.1');
  });
});

test('A01.11.3 HR cannot read another user account', {
  skip: skipReason('HR') || (!config.roleDetails.USER_B?.userId
    ? 'USER B generated account fixture is unavailable.'
    : false),
}, async () => {
  const userBId = config.roleDetails.USER_B.userId;
  await assertDeniedRead(
    'HR',
    'ADMIN',
    `/api/v1/users/${userBId}`,
    'A01.11.3',
    {},
    userBId,
  );
});
