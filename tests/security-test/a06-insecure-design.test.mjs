import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  config,
  skipReason,
} from './runtime-test-helpers.mjs';

const nonexistentLeaveId = '00000000-0000-4000-8000-000000000001';

for (const role of ['USER_A', 'MANAGER']) {
  test(`A06.1 approval endpoint rejects ${role} without modifying a record`, {
    skip: skipReason(role),
  }, async () => {
    const { status } = await apiRequest(`/api/v1/leave-requests/${nonexistentLeaveId}/approve`, {
      role,
      method: 'PUT',
      body: { approved: true, comment: 'security-test invalid target' },
    });
    assert.ok([403, 404].includes(status), `Approval request returned HTTP ${status}.`);
  });
}

test('A06.5.1 login endpoint publishes rate-limit policy headers', {
  skip: skipReason(),
}, async () => {
  const email = config.roleDetails.ADMIN?.email ?? 'security-test-rate-limit@example.invalid';
  const { response } = await apiRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password: 'single-invalid-security-test-password' },
  });
  assert.ok([401, 429].includes(response.status), `Invalid login returned HTTP ${response.status}.`);
  assert.ok(
    response.headers.has('x-ratelimit-limit'),
    'Login response is missing X-RateLimit-Limit; repeated-login throttling is not observable.',
  );
});
