import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import {
  apiRequest,
  assertResponseUnchanged,
  baseUrl,
  config,
  skipReason,
} from './runtime-test-helpers.mjs';
import { accountsPath } from './security-test-config.mjs';
import { loadGeneratedAccounts, loginRole, roleDefinitions } from './security-test-auth.mjs';

async function loginTestUser() {
  const accounts = await loadGeneratedAccounts(accountsPath);
  const role = roleDefinitions.find((definition) => definition.key === 'USER_B');
  return loginRole(baseUrl.origin, role, accounts.USER_B);
}

test('A07.3.4 token signed with an unrelated key is rejected', {
  skip: skipReason('USER_A'),
}, async () => {
  const baseToken = config.roles.USER_A;
  assert.ok(baseToken, 'USER_A token is missing.');
  const controlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'Valid USER A token positive control failed.');
  const [headerPart, payloadPart] = baseToken.split('.');
  const header = Buffer.from(headerPart, 'base64url');
  const payload = Buffer.from(payloadPart, 'base64url');
  const unsigned = `${header.toString('base64url')}.${payload.toString('base64url')}`;
  const signature = createHmac('sha256', 'security-test-not-the-server-key')
    .update(unsigned)
    .digest('base64url');

  const { status } = await apiRequest('/api/v1/users/me', {
    headers: { Authorization: `Bearer ${unsigned}.${signature}` },
  });
  assert.equal(status, 401);
  const controlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assertResponseUnchanged(
    controlBefore.text,
    controlAfter.text,
    'Unrelated-key token probe changed the disposable fixture.',
  );
});

test('A07.3.5 missing or extended JWT expiry is rejected', {
  skip: skipReason('USER_A'),
}, async (t) => {
  const original = config.roles.USER_A;
  const controlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'Valid USER A token positive control failed.');
  const parts = original.split('.');
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));

  for (const [label, mutate] of [
    ['missing exp', (claims) => { delete claims.exp; }],
    ['extended exp', (claims) => { claims.exp = Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 60 * 60; }],
  ]) {
    await t.test(label, async () => {
      const changed = [...parts];
      const modifiedPayload = { ...payload };
      mutate(modifiedPayload);
      changed[1] = Buffer.from(JSON.stringify(modifiedPayload)).toString('base64url');

      const { status } = await apiRequest('/api/v1/users/me', {
        headers: { Authorization: `Bearer ${changed.join('.')}` },
      });
      assert.equal(status, 401);
    });
  }
  const controlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assertResponseUnchanged(controlBefore.text, controlAfter.text, 'JWT-expiry probes changed the disposable fixture.');
});

test('A07.4.1 logout revokes the test session refresh token', {
  skip: skipReason('USER_B'),
}, async (t) => {
  const session = await loginTestUser();
  const userControlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(userControlBefore.status >= 200 && userControlBefore.status < 300, 'Valid USER A control failed.');
  try {
    const logout = await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body: { refreshToken: session.refreshToken },
    });
    assert.ok(logout.status >= 200 && logout.status < 300, `Logout returned HTTP ${logout.status}.`);

    await t.test('old refresh token is rejected', async () => {
      const { status } = await apiRequest('/api/v1/auth/refresh-token', {
        method: 'POST',
        body: { refreshToken: session.refreshToken },
      });
      assert.ok([400, 401, 403].includes(status), `Revoked refresh token returned HTTP ${status}.`);
    });

    await t.test('old access token is rejected', async () => {
      const { status } = await apiRequest('/api/v1/users/me', {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      assert.equal(status, 401, `Logged-out access token returned HTTP ${status}.`);
    });
  } finally {
    await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body: { refreshToken: session.refreshToken },
    });
    const userControlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
    assertResponseUnchanged(
      userControlBefore.text,
      userControlAfter.text,
      'Session revocation changed the separate user fixture.',
    );
  }
});

test('A07.4.2 refresh token cannot be reused after rotation', {
  skip: skipReason('USER_B'),
}, async () => {
  const session = await loginTestUser();
  const userControlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(userControlBefore.status >= 200 && userControlBefore.status < 300, 'Valid USER A control failed.');
  try {
    const refreshed = await apiRequest('/api/v1/auth/refresh-token', {
      method: 'POST',
      body: { refreshToken: session.refreshToken },
    });
    assert.ok(refreshed.status >= 200 && refreshed.status < 300, `Refresh returned HTTP ${refreshed.status}.`);

    const reused = await apiRequest('/api/v1/auth/refresh-token', {
      method: 'POST',
      body: { refreshToken: session.refreshToken },
    });
    assert.ok([400, 401, 403].includes(reused.status), `Reused refresh token returned HTTP ${reused.status}.`);
  } finally {
    await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      body: { refreshToken: session.refreshToken },
    });
    const userControlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
    assertResponseUnchanged(
      userControlBefore.text,
      userControlAfter.text,
      'Refresh rotation changed the separate user fixture.',
    );
  }
});

test('A07.4.4 login enforces the single active refresh-session policy', {
  skip: skipReason('USER_B'),
}, async () => {
  const userControlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(userControlBefore.status >= 200 && userControlBefore.status < 300, 'Valid USER A control failed.');
  const first = await loginTestUser();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const second = await loginTestUser();
  try {
    assert.notEqual(first.accessToken, second.accessToken, 'A new login reused the previous access token.');

    const firstRefresh = await apiRequest('/api/v1/auth/refresh-token', {
      method: 'POST',
      body: { refreshToken: first.refreshToken },
    });
    assert.ok([400, 401, 403].includes(firstRefresh.status), `Prior session refresh returned HTTP ${firstRefresh.status}.`);

    const secondRefresh = await apiRequest('/api/v1/auth/refresh-token', {
      method: 'POST',
      body: { refreshToken: second.refreshToken },
    });
    assert.ok(secondRefresh.status >= 200 && secondRefresh.status < 300);
  } finally {
    for (const session of [first, second]) {
      await apiRequest('/api/v1/auth/logout', {
        method: 'POST',
        body: { refreshToken: session.refreshToken },
      });
    }
    const userControlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
    assertResponseUnchanged(
      userControlBefore.text,
      userControlAfter.text,
      'Session policy test changed the separate user fixture.',
    );
  }
});

test('A07.5.1-A07.5.2 weak or unauthenticated password changes are rejected without changing credentials', {
  skip: skipReason('USER_A'),
}, async (t) => {
  const userControlBefore = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(userControlBefore.status >= 200 && userControlBefore.status < 300, 'Valid USER A control failed.');
  const invalidCases = [
    { label: 'missing current password', body: { newPassword: 'NewStrong!Pass2026' } },
    { label: 'weak new password', body: { currentPassword: 'incorrect-security-test-password', newPassword: '123' } },
    { label: 'wrong current password', body: { currentPassword: 'incorrect-security-test-password', newPassword: 'NewStrong!Pass2026' } },
  ];

  for (const invalidCase of invalidCases) {
    await t.test(invalidCase.label, async () => {
      const { status } = await apiRequest('/api/v1/users/change-password', {
        role: 'USER_A',
        method: 'PUT',
        body: invalidCase.body,
      });
      assert.ok([400, 401, 403, 422].includes(status), `Invalid password change returned HTTP ${status}.`);
    });
  }
  const accounts = await loadGeneratedAccounts(accountsPath);
  const originalPasswordLogin = await apiRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { email: accounts.USER_A.email, password: accounts.USER_A.password },
  });
  assert.ok(
    originalPasswordLogin.status >= 200 && originalPasswordLogin.status < 300,
    'Invalid password-change requests changed the valid disposable account credentials.',
  );
  const session = originalPasswordLogin.json?.data;
  if (session?.refreshToken) {
    await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      body: { refreshToken: session.refreshToken },
    });
  }
  const userControlAfter = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assertResponseUnchanged(
    userControlBefore.text,
    userControlAfter.text,
    'Invalid password changes altered the disposable profile.',
  );
});
