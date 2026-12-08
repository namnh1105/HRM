import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiRequest,
  skipReason,
} from './runtime-test-helpers.mjs';

for (const role of ['HR', 'MANAGER', 'USER_A']) {
  test(`A09.3.1 ${role} cannot read audit logs`, {
    skip: skipReason(role),
  }, async () => {
    const { status } = await apiRequest('/api/v1/audit/logs', { role });
    assert.ok([403, 404].includes(status), `Audit log endpoint returned HTTP ${status} for ${role}.`);
  });
}
