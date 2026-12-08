import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  assertNoInternalError,
  skipReason,
} from './runtime-test-helpers.mjs';

test('A05.1.1 login input with SQL metacharacters fails without a database error', {
  skip: skipReason(),
}, async () => {
  const { status, text } = await apiRequest('/api/v1/auth/login', {
    method: 'POST',
    body: {
      email: "' OR '1'='1",
      password: 'invalid-test-password',
    },
  });
  assert.ok([400, 401].includes(status), `Login returned HTTP ${status}.`);
  assertNoInternalError(status, text, 'A05.1.1');
  assert.doesNotMatch(text, /SQLSTATE|PSQLException|syntax error/i);
});

test('A05.1.2 employee search treats SQL-like input as data', {
  skip: skipReason('HR'),
}, async () => {
  const baseline = await apiRequest(
    '/api/v1/employees/search?keyword=security-test-no-match-92741&page=0&size=1',
    { role: 'HR' },
  );
  const probe = await apiRequest(
    `/api/v1/employees/search?keyword=${encodeURIComponent("' OR '1'='1 --")}&page=0&size=1`,
    { role: 'HR' },
  );

  assert.ok([200, 400].includes(probe.status), `Search returned HTTP ${probe.status}.`);
  assertNoInternalError(probe.status, probe.text, 'A05.1.2');
  if (baseline.status === 200 && probe.status === 200) {
    const baselineCount = baseline.json?.pagination?.totalItems;
    const probeCount = probe.json?.pagination?.totalItems;
    if (typeof baselineCount === 'number' && typeof probeCount === 'number') {
      assert.ok(probeCount <= baselineCount, 'SQL-like search returned more records than a no-match query.');
    }
  }
});

test('A05.1.5 employee sort parameter cannot inject SQL', {
  skip: skipReason('MANAGER'),
}, async () => {
  const { status, text } = await apiRequest(
    '/api/v1/employees?page=0&size=1&sort=fullName%2Cdesc%3Bselect%201',
    { role: 'MANAGER' },
  );
  assert.ok([200, 400].includes(status), `Sort probe returned HTTP ${status}.`);
  assertNoInternalError(status, text, 'A05.1.5');
});

test('A05.1.3 user search treats SQL-like input as data', {
  skip: skipReason('ADMIN'),
}, async () => {
  const baseline = await apiRequest(
    '/api/v1/users/search?keyword=security-test-no-match-92741&page=0&size=1',
    { role: 'ADMIN' },
  );
  const probe = await apiRequest(
    `/api/v1/users/search?keyword=${encodeURIComponent("admin' OR 1=1 --")}&page=0&size=1`,
    { role: 'ADMIN' },
  );
  assert.ok([200, 400].includes(probe.status), `User search returned HTTP ${probe.status}.`);
  assertNoInternalError(probe.status, probe.text, 'A05.1.3');
  if (baseline.status === 200 && probe.status === 200) {
    const before = baseline.json?.pagination?.totalItems;
    const after = probe.json?.pagination?.totalItems;
    if (typeof before === 'number' && typeof after === 'number') {
      assert.ok(after <= before, 'SQL-like query returned more accounts than a no-match query.');
    }
  }
});

test('A05.1.4 invalid payroll month and year do not cause server errors', {
  skip: skipReason('HR'),
}, async () => {
  const { status, text } = await apiRequest('/api/v1/payrolls/month/not-a-month/year/not-a-year', {
    role: 'HR',
  });
  assert.ok([400, 404].includes(status), `Invalid month/year returned HTTP ${status}.`);
  assertNoInternalError(status, text, 'A05.1.4');
});

test('A05.4.4 long Unicode search input is handled without internal errors', {
  skip: skipReason('HR'),
}, async () => {
  const input = `${'界😀'.repeat(2500)}'`;
  const { status, text } = await apiRequest(
    `/api/v1/employees/search?keyword=${encodeURIComponent(input)}&page=0&size=1`,
    { role: 'HR' },
  );
  assert.ok([200, 400, 414].includes(status), `Long input returned HTTP ${status}.`);
  assertNoInternalError(status, text, 'A05.4.4');
});
