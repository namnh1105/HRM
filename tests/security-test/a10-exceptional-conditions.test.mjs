import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  assertResponseUnchanged,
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
  const controlBefore = await apiRequest('/api/v1/leave-requests/me?page=0&size=10', { role: 'USER_A' });
  assert.ok(controlBefore.status >= 200 && controlBefore.status < 300, 'USER leave-list positive control failed.');

  const cases = [
    { label: 'empty object', body: {} },
    { label: 'invalid JSON', body: '{"startDate": }', contentType: 'application/json' },
    {
      label: 'wrong field types',
      body: { leaveType: 42, startDate: 12345, endDate: 'not-a-date', reason: ['not', 'text'] },
    },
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

      const controlAfter = await apiRequest('/api/v1/leave-requests/me?page=0&size=10', { role: 'USER_A' });
      assertResponseUnchanged(
        controlBefore.text,
        controlAfter.text,
        'Rejected malformed input changed the disposable leave data.',
      );
    });
  }
});
