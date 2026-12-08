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
      'salary',
      'bankaccount',
      'bankaccountnumber',
      'nationalid',
      'citizenid',
      'identitynumber',
    ].includes(normalized)) {
      return true;
    }
    if (typeof nested === 'object' && containsSensitiveField(nested)) return true;
  }
  return false;
}

test('A04.1.1 test API target uses HTTPS', {
  skip: config.baseUrl?.startsWith('https://') !== true ? 'Test HTTPS origin is not configured.' : skipReason(),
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

test('A04.4.1 payroll data is accessible to HR but denied to USER', {
  skip: skipReason('HR')
    || skipReason('USER_A')
    || skipReason(undefined, ['SECURITY_PAYROLL_A_RECORD_ID', 'SECURITY_PAYROLL_B_RECORD_ID']),
}, async () => {
  const hrBefore = await apiRequest('/api/v1/payrolls', { role: 'HR' });
  assert.ok(hrBefore.status >= 200 && hrBefore.status < 300, `HR payroll request returned HTTP ${hrBefore.status}.`);
  assert.ok(
    hrBefore.text.includes(config.fixtures.SECURITY_PAYROLL_B_RECORD_ID),
    'HR positive control did not return USER B payroll fixture.',
  );

  const ownPayslipBefore = await apiRequest('/api/v1/payrolls/me', { role: 'USER_A' });
  assert.ok(ownPayslipBefore.status >= 200 && ownPayslipBefore.status < 300, `USER own payslip returned HTTP ${ownPayslipBefore.status}.`);
  assert.ok(
    ownPayslipBefore.text.includes(config.fixtures.SECURITY_PAYROLL_A_RECORD_ID),
    'USER positive control did not return the user-owned payroll fixture.',
  );

  const user = await apiRequest('/api/v1/payrolls', { role: 'USER_A' });
  assert.ok([403, 404].includes(user.status), `USER payroll request returned HTTP ${user.status}.`);
  assert.equal(containsSensitiveField(user.json), false);

  const hrAfter = await apiRequest('/api/v1/payrolls', { role: 'HR' });
  assert.ok(hrAfter.status >= 200 && hrAfter.status < 300, `HR payroll control returned HTTP ${hrAfter.status}.`);
  assert.equal(hrAfter.text, hrBefore.text, 'Denied USER access changed payroll data in the disposable database.');
  const ownPayslipAfter = await apiRequest('/api/v1/payrolls/me', { role: 'USER_A' });
  assert.equal(ownPayslipAfter.status, ownPayslipBefore.status);
  assert.equal(ownPayslipAfter.text, ownPayslipBefore.text, 'USER own payroll data changed after the denied list request.');
});

test('A04.4.2 manager employee listings omit sensitive financial and identity fields', {
  skip: skipReason('MANAGER'),
}, async () => {
  const { status, json } = await apiRequest('/api/v1/employees?page=0&size=100', { role: 'MANAGER' });
  assert.ok(status >= 200 && status < 300, `Employee listing returned HTTP ${status}.`);
  assert.equal(containsSensitiveField(json), false, 'Employee listing included a sensitive field.');
});

test('A04.4.3 face registration status is not public', {
  skip: skipReason(),
}, async () => {
  for (const path of ['/api/v1/face/status', '/api/v1/face/register/status/security-test-invalid-job']) {
    const { status, text } = await apiRequest(path);
    assert.equal(status, 401, `${path} returned HTTP ${status} without authentication.`);
    assert.doesNotMatch(text, /embedding|face.?vector|biometric/i);
  }
});
