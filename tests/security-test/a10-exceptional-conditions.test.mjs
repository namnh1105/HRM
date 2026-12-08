import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  assertNoInternalError,
  skipReason,
} from './runtime-test-helpers.mjs';

test('A10.1.1 malformed employee UUID returns a controlled client error', {
  skip: skipReason('HR'),
}, async () => {
  const { status, text } = await apiRequest('/api/v1/employees/not-a-uuid', { role: 'HR' });
  assert.ok([400, 404].includes(status), `Malformed UUID returned HTTP ${status}.`);
  assertNoInternalError(status, text, 'A10.1.1');
});

test('A10.1.1 nonexistent employee UUID returns a controlled not-found response', {
  skip: skipReason('HR'),
}, async () => {
  const { status, text } = await apiRequest(
    '/api/v1/employees/00000000-0000-4000-8000-000000000003',
    { role: 'HR' },
  );
  assert.equal(status, 404);
  assertNoInternalError(status, text, 'A10.1.1');
});

test('A10.1.2 empty and malformed leave request bodies are rejected safely', {
  skip: skipReason('USER_A'),
}, async (t) => {
  const cases = [
    { label: 'empty object', body: {} },
    { label: 'invalid JSON', body: '{"startDate": }', contentType: 'application/json' },
  ];

  for (const testCase of cases) {
    await t.test(testCase.label, async () => {
      const { status, text } = await apiRequest('/api/v1/leave-requests', {
        role: 'USER_A',
        method: 'POST',
        headers: testCase.contentType ? { 'Content-Type': testCase.contentType } : {},
        body: testCase.body,
      });
      assert.equal(status, 400);
      assertNoInternalError(status, text, 'A10.1.2');
    });
  }
});
