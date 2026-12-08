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
