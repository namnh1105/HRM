import assert from 'node:assert/strict';
import { allowedTestOrigins, loadSecurityConfig } from './security-test-config.mjs';
export { allowedTestOrigins };

export const config = loadSecurityConfig();
const { baseUrl: rawBaseUrl, environment } = config;
let suiteSkipReason;

if (!rawBaseUrl) {
  suiteSkipReason = 'Set BASE_URL to an origin in the test allowlist.';
} else if (environment !== 'test') {
  suiteSkipReason = 'Set SECURITY_TEST_ENV to "test".';
} else if (!config.approved) {
  suiteSkipReason = 'Set SECURITY_TEST_APPROVED=YES only after confirming the target and test data.';
} else if (config.disposableDatabase !== true || config.teardown !== 'discard-database') {
  suiteSkipReason = 'Runtime tests require a disposable test database that will be discarded after the run.';
}

export let baseUrl;
if (!suiteSkipReason) {
  baseUrl = new URL(rawBaseUrl);
  assert.ok(allowedTestOrigins.has(baseUrl.origin), 'BASE_URL must exactly match an origin in the test allowlist.');
  assert.equal(baseUrl.username, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.password, '', 'BASE_URL must not contain credentials.');
  assert.equal(baseUrl.search, '', 'BASE_URL must not contain query parameters.');
  assert.equal(baseUrl.hash, '', 'BASE_URL must not contain a fragment.');
  assert.ok(baseUrl.pathname === '/' || baseUrl.pathname === '', 'BASE_URL must be an API origin.');
}

export function skipReason(role, requiredVariables = []) {
  if (suiteSkipReason) return suiteSkipReason;
  if (role && !config.roles[role]) return `No ${role} token; run "npm run setup" for generated test accounts.`;
  const missing = requiredVariables.filter((name) => !config.fixtures[name]);
  return missing.length
    ? `Missing disposable fixture(s): ${missing.join(', ')}; supply their UUIDs as documented in README.md.`
    : false;
}

export function assertResponseUnchanged(before, after, message) {
  const stableResponse = (body) => {
    try {
      const parsed = JSON.parse(body);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        delete parsed.timestamp;
      }
      return JSON.stringify(parsed);
    } catch {
      return body;
    }
  };

  assert.equal(stableResponse(after), stableResponse(before), message);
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
