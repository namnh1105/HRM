import assert from 'node:assert/strict';
import test from 'node:test';
import { allowedTestOrigins, validateTarget } from './security-test-config.mjs';

test('only explicitly listed loopback test origins are accepted', () => {
  for (const origin of allowedTestOrigins) {
    assert.equal(validateTarget(origin, 'test', true).origin, origin);
  }
});

test('test target validation rejects unapproved environments and origins', () => {
  for (const [url, environment, approved] of [
    ['http://127.0.0.1:8080', 'local', true],
    ['https://example.invalid', 'test', true],
    ['http://127.0.0.1:8081', 'test', true],
    ['http://user:pass@127.0.0.1:8080', 'test', true],
    ['http://127.0.0.1:8080/api', 'test', true],
    ['http://127.0.0.1:8080', 'test', false],
  ]) {
    assert.throws(() => validateTarget(url, environment, approved));
  }
});
