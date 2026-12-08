import assert from 'node:assert/strict';
import { loadSecurityConfig } from './security-test-config.mjs';

export const config = loadSecurityConfig();
const { baseUrl: rawBaseUrl, environment } = config;
let suiteSkipReason;

if (!rawBaseUrl) {
  suiteSkipReason = 'Set BASE_URL to an explicitly approved local or staging API.';
} else if (!['local', 'staging'].includes(environment)) {
  suiteSkipReason = 'Set SECURITY_TEST_ENV to "local" or "staging".';
} else if (!config.approved) {
  suiteSkipReason = 'Set SECURITY_TEST_APPROVED=YES only after confirming the target and test data.';
}

export let baseUrl;
if (!suiteSkipReason) {
  baseUrl = new URL(rawBaseUrl);
  assert.equal(baseUrl.username, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.password, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.search, '', 'BASE_URL must not contain query parameters.');
  assert.equal(baseUrl.hash, '', 'BASE_URL must not contain a fragment.');
  assert.ok(baseUrl.pathname === '/' || baseUrl.pathname === '', 'BASE_URL must be an API origin.');

  const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(baseUrl.hostname);
  if (environment === 'local') assert.ok(isLoopback, 'Local target must use loopback.');
  else assert.equal(baseUrl.protocol, 'https:', 'Staging target must use HTTPS.');
}

export function skipReason(role) {
  if (suiteSkipReason) return suiteSkipReason;
  if (role && !config.roles[role]) return `No ${role} token; run "npm run setup".`;
  return false;
}

export async function apiRequest(path, options = {}) {
  const { role, method = 'GET', headers = {}, body } = options;
  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };
  if (role) requestHeaders.Authorization = `Bearer ${config.roles[role]}`;

  const requestBody = body !== undefined && typeof body !== 'string'
    ? JSON.stringify(body)
    : body;
  if (requestBody !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${baseUrl.origin}${path}`, {
    method,
    headers: requestHeaders,
    body: requestBody,
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
  const text = await response.text();
  assert.ok(Buffer.byteLength(text, 'utf8') <= 1_000_000, `Response from ${path} exceeded the 1 MB test limit.`);

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { response, status: response.status, text, json };
}

export function assertNoInternalError(status, text, testcase) {
  assert.ok(status < 500, `${testcase}: unexpected HTTP ${status}.`);
  assert.doesNotMatch(
    text,
    /stacktrace|traceback|org\.hibernate|SQLException|PSQLException|syntax error at or near|at com\.hainam\./i,
    `${testcase}: response exposed internal error details.`,
  );
}
