import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  skipReason,
} from './runtime-test-helpers.mjs';

test('A07.1.2 login endpoint publishes rate-limit policy headers', {
  skip: skipReason(),
}, async () => {
  const email = `security-test-rate-limit-${process.pid}@example.invalid`;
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
