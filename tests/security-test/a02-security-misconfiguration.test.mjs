import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import test from 'node:test';
import {
  apiRequest,
  baseUrl,
  config,
  skipReason,
} from './runtime-test-helpers.mjs';

test('A02.1.2 sensitive actuator endpoints are not exposed', {
  skip: skipReason(),
}, async () => {
  const checks = [
    ['/actuator/env', [401, 403, 404]],
    ['/actuator/heapdump', [401, 403, 404]],
  ];

  for (const [path, allowedStatuses] of checks) {
    const { status, text } = await apiRequest(path);
    assert.ok(allowedStatuses.includes(status), `${path}: expected a denied/not-found response, got ${status}.`);
    assert.doesNotMatch(text, /java\.version|JAVA_HOME|password|datasource|heap dump/i);
  }
});

test('A02.1.3 H2 console is not exposed', {
  skip: skipReason(),
}, async () => {
  const { status } = await apiRequest('/h2-console/');
  assert.ok([401, 403, 404].includes(status), `H2 console returned HTTP ${status}.`);
});

test('A02.1.4 common configuration and repository files are not served', {
  skip: skipReason('ADMIN'),
}, async () => {
  for (const path of ['/.env', '/application.properties', '/.git/config', '/backup.sql']) {
    const { status, text } = await apiRequest(path, { role: 'ADMIN' });
    assert.ok([403, 404].includes(status), `${path}: expected 403/404, got ${status}.`);
    assert.doesNotMatch(text, /BEGIN (RSA |OPENSSH )?PRIVATE KEY|jdbc:postgresql|spring\.datasource\.password/i);
  }
});

test('A02.2.2 common browser security headers are present', {
  skip: skipReason('USER_A'),
}, async () => {
  const { response } = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  assert.ok([200, 401, 403].includes(response.status));
  assert.equal(response.headers.get('x-content-type-options')?.toLowerCase(), 'nosniff');
  assert.ok(
    response.headers.has('x-frame-options') || /frame-ancestors/i.test(response.headers.get('content-security-policy') ?? ''),
    'Expected X-Frame-Options or a CSP frame-ancestors directive.',
  );
});

test('A02.2.3 untrusted CORS origin is not allowed with credentials', {
  skip: skipReason(),
}, async () => {
  const { response } = await apiRequest('/api/v1/users/me', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://evil.example',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization',
    },
  });
  assert.notEqual(response.headers.get('access-control-allow-origin'), 'https://evil.example');
  assert.notEqual(response.headers.get('access-control-allow-credentials')?.toLowerCase(), 'true');
});

test('A02.2.4 TRACE is not accepted', {
  skip: skipReason(),
}, async () => {
  const transport = baseUrl.protocol === 'https:' ? httpsRequest : httpRequest;
  const status = await new Promise((resolve, reject) => {
    const request = transport(new URL('/api/v1/employees', baseUrl), { method: 'TRACE' }, (response) => {
      response.resume();
      response.on('end', () => resolve(response.statusCode));
    });
    request.setTimeout(10_000, () => request.destroy(new Error('TRACE request timed out.')));
    request.on('error', reject);
    request.end();
  });
  assert.ok((status >= 400 && status < 500) || status === 501, `TRACE returned HTTP ${status}.`);
});

test('A02.4.1 production error configuration does not expose stack traces', {
  skip: config.environment !== 'staging' ? 'Production/staging configuration test only.' : skipReason('HR'),
}, async () => {
  const { status, text } = await apiRequest('/api/v1/employees/not-a-uuid', { role: 'HR' });
  assert.ok(status < 500, `Invalid ID returned HTTP ${status}.`);
  assert.doesNotMatch(text, /stacktrace|org\.hibernate|SQLException|at com\.hainam\./i);
  assert.equal(baseUrl.protocol, 'https:');
});
