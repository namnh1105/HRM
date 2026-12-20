import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  baseUrl,
  config,
  skipReason,
} from './runtime-test-helpers.mjs';

const optInSkip = skipReason()
  || (config.environment !== 'test' ? 'Rate-limit stress check requires the approved test target.' : false)
  || (process.env.SECURITY_TEST_RATE_LIMIT_STRESS !== 'YES'
    ? 'Set SECURITY_TEST_RATE_LIMIT_STRESS=YES to opt in to repeated login attempts.'
    : false);

test('A07.1.2 repeated failed logins are rate-limited without touching the real client IP', {
  skip: optInSkip,
}, async () => {
  assert.ok(['127.0.0.1', 'localhost', '::1', '[::1]'].includes(baseUrl.hostname));
  const email = `security-test-rate-limit-${process.pid}@example.invalid`;
  const headers = { 'X-Forwarded-For': '192.0.2.218' };
  let firstResponse;

  for (let attempt = 0; attempt < 12; attempt += 1) {
    firstResponse = await apiRequest('/api/v1/auth/login', {
      method: 'POST',
      headers,
      body: { email, password: `wrong-security-test-password-${attempt}` },
    });
    if (firstResponse.status === 429) break;
    assert.ok([400, 401].includes(firstResponse.status), `Login probe returned HTTP ${firstResponse.status}.`);
  }

  assert.ok(firstResponse, 'No login probes were sent.');
  assert.equal(firstResponse.status, 429, 'Repeated failed login attempts were never rate-limited.');
});
