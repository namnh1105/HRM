import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  config,
  skipReason,
} from './runtime-test-helpers.mjs';

function containsSensitiveField(value) {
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
    if (typeof nested === 'object' && containsSensitiveField(nested)) return true;
  }
  return false;
}

test('A04.1.1 staging API target uses HTTPS', {
  skip: config.environment !== 'staging' ? 'HTTPS policy check is staging-only.' : skipReason(),
}, () => {
  assert.equal(new URL(config.baseUrl).protocol, 'https:');
});

test('A04.2.2 user profile does not expose password, tokens or OAuth secrets', {
  skip: skipReason('USER_A'),
}, async () => {
  const { status, json } = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok(status >= 200 && status < 300, `Profile request returned HTTP ${status}.`);
  assert.equal(containsSensitiveField(json), false);
});
