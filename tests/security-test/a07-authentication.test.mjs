import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  assertResponseUnchanged,
  config,
  skipReason,
} from './runtime-test-helpers.mjs';

test('A07.1.1 valid and nonexistent account login failures do not reveal account existence', {
  skip: skipReason('ADMIN'),
}, async () => {
  const realEmail = config.roleDetails.ADMIN?.email;
  assert.ok(realEmail, 'Shared setup did not save the test-account email.');
  const controlBefore = await apiRequest('/api/v1/users/me', { role: 'ADMIN' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'Valid ADMIN token positive control failed.');

  const known = await apiRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { email: realEmail, password: 'known-account-wrong-password' },
  });
  const unknown = await apiRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { email: `missing-${Date.now()}@example.invalid`, password: 'known-account-wrong-password' },
  });

  assert.equal(known.status, unknown.status, 'Login status reveals whether the account exists.');
  assert.equal(known.json?.message, unknown.json?.message, 'Login message reveals whether the account exists.');
  assert.ok([400, 401].includes(known.status), `Known-account login returned HTTP ${known.status}.`);
  const controlAfter = await apiRequest('/api/v1/users/me', { role: 'ADMIN' });
  assertResponseUnchanged(
    controlBefore.text,
    controlAfter.text,
    'Failed login probes changed the disposable account fixture.',
  );
});

test('A07.2.1 invalid Authorization header formats do not authenticate', {
  skip: skipReason('USER_A'),
}, async (t) => {
  const controlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'Valid USER A token positive control failed.');
  const authorizationValues = ['Bearer', 'Bearer abc', 'Basic abc'];
  for (const authorization of authorizationValues) {
    await t.test(`${authorization} is rejected`, async () => {
      const { status } = await apiRequest('/api/v1/users/me', {
        headers: { Authorization: authorization },
      });
      assert.equal(status, 401);
    });
  }
  const controlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assertResponseUnchanged(
    controlBefore.text,
    controlAfter.text,
    'Invalid authorization probes changed the disposable fixture.',
  );
});

test('A07.2.2 login-looking query parameters and cookies do not authenticate', {
  skip: skipReason('HR'),
}, async () => {
  const controlBefore = await apiRequest('/api/v1/employees?loggedIn=true&userId=1', { role: 'HR' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'HR employee-list positive control failed.');
  const { status } = await apiRequest('/api/v1/employees?loggedIn=true&userId=1', {
    headers: { Cookie: 'loggedIn=true; userId=1' },
  });
  assert.equal(status, 401);
  const controlAfter = await apiRequest('/api/v1/employees?loggedIn=true&userId=1', { role: 'HR' });
  assertResponseUnchanged(controlBefore.text, controlAfter.text, 'Unauthenticated probe changed the disposable fixture.');
});

test('A07.3.2 changing JWT claims without resigning does not authenticate', {
  skip: skipReason('USER_A') || skipReason('ADMIN'),
}, async () => {
  const token = config.roles.USER_A;
  const controlBefore = await apiRequest('/api/v1/roles', { role: 'ADMIN' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'ADMIN role-list positive control failed.');
  const parts = token.split('.');
  assert.equal(parts.length, 3);

  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  payload.roles = ['ADMIN'];
  parts[1] = Buffer.from(JSON.stringify(payload)).toString('base64url');

  const { status } = await apiRequest('/api/v1/roles', {
    headers: { Authorization: `Bearer ${parts.join('.')}` },
  });
  assert.equal(status, 401);
  const controlAfter = await apiRequest('/api/v1/roles', { role: 'ADMIN' });
  assertResponseUnchanged(controlBefore.text, controlAfter.text, 'Tampered-token probe changed the disposable fixture.');
});

test('A07.3.3 unsigned JWT is rejected', {
  skip: skipReason('USER_A'),
}, async () => {
  const controlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'Valid USER A token positive control failed.');
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    sub: 'a07-unsigned@example.invalid',
    exp: Math.floor(Date.now() / 1000) + 60,
  })).toString('base64url');
  const { status } = await apiRequest('/api/v1/users/me', {
    headers: { Authorization: `Bearer ${header}.${payload}.` },
  });
  assert.equal(status, 401);
  const controlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assertResponseUnchanged(controlBefore.text, controlAfter.text, 'Unsigned-token probe changed the disposable fixture.');
});
