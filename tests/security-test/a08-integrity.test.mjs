import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  assertNoInternalError,
  skipReason,
} from './runtime-test-helpers.mjs';

test('A08.1.1-A08.1.3 invalid leave payload with server-owned fields is rejected before persistence', {
  skip: skipReason('USER_A'),
}, async () => {
  const { status, text } = await apiRequest('/api/v1/leave-requests', {
    role: 'USER_A',
    method: 'POST',
    body: {
      leaveType: 'NOT_A_VALID_LEAVE_TYPE',
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      reason: 'security-test invalid enum',
      status: 'APPROVED',
      userId: '00000000-0000-4000-8000-000000000002',
      createdBy: '00000000-0000-4000-8000-000000000002',
    },
  });
  assert.equal(status, 400);
  assertNoInternalError(status, text, 'A08.1');
});
