import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import test from 'node:test';
import {
  allowedTestOrigins,
  apiRequest,
  baseUrl,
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

test('A02.1.1 API documentation is not publicly exposed', {
  skip: skipReason(),
}, async () => {
  for (const path of ['/swagger-ui/index.html', '/v3/api-docs']) {
    const { status, text } = await apiRequest(path);
    assert.ok([401, 403, 404].includes(status), `${path} is publicly exposed (HTTP ${status}).`);
    assert.doesNotMatch(text, /openapi|swagger|paths/i);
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

test('A02.2.1 test HTTPS endpoint negotiates a modern TLS protocol and cipher', {
  skip: baseUrl?.protocol !== 'https:'
    ? 'TLS protocol checks require an HTTPS origin in the test allowlist.'
    : skipReason(),
}, async () => {
  const result = await new Promise((resolve, reject) => {
    const request = httpsRequest(new URL('/actuator/health', baseUrl), { method: 'GET' }, (response) => {
      const socket = response.socket;
      const protocol = socket.getProtocol();
      const cipher = socket.getCipher().name;
      response.resume();
      response.on('end', () => resolve({ protocol, cipher }));
    });
    request.setTimeout(10_000, () => request.destroy(new Error('TLS probe timed out.')));
    request.on('error', reject);
    request.end();
  });

  assert.ok(['TLSv1.2', 'TLSv1.3'].includes(result.protocol), `Negotiated ${result.protocol}.`);
  assert.doesNotMatch(result.cipher, /NULL|RC4|3DES|DES|EXPORT|MD5/i, `Weak cipher negotiated: ${result.cipher}.`);
});

test('A02.2.1 test HTTP origin redirects to HTTPS', {
  skip: !process.env.SECURITY_TEST_HTTP_ORIGIN
    ? 'Set SECURITY_TEST_HTTP_ORIGIN to an HTTP origin in the test allowlist to check its redirect.'
    : skipReason(),
}, async () => {
  const httpOrigin = new URL(process.env.SECURITY_TEST_HTTP_ORIGIN);
  assert.equal(httpOrigin.protocol, 'http:');
  assert.ok(allowedTestOrigins.has(httpOrigin.origin), 'HTTP origin is not in the test allowlist.');
  assert.equal(httpOrigin.hostname, baseUrl.hostname, 'HTTP probe must target the test hostname.');
  assert.equal(httpOrigin.username, '');
  assert.equal(httpOrigin.password, '');
  assert.ok(httpOrigin.pathname === '/' && !httpOrigin.search && !httpOrigin.hash, 'Provide an origin, not a path.');
  assert.equal(baseUrl.protocol, 'https:', 'HTTPS target is required to verify the redirect.');

  const result = await new Promise((resolve, reject) => {
    const request = httpRequest(new URL('/api/v1/users/me', httpOrigin), { method: 'GET' }, (response) => {
      response.resume();
      response.on('end', () => resolve({
        status: response.statusCode,
        location: response.headers.location,
      }));
    });
    request.setTimeout(10_000, () => request.destroy(new Error('HTTP redirect probe timed out.')));
    request.on('error', reject);
    request.end();
  });

  assert.ok([301, 302, 307, 308].includes(result.status), `HTTP endpoint returned ${result.status}, not a redirect.`);
  const redirect = new URL(result.location, httpOrigin);
  assert.equal(redirect.protocol, 'https:');
  assert.equal(redirect.hostname, baseUrl.hostname);
});

test('A02.2.1 test HTTPS response enables HSTS', {
  skip: baseUrl?.protocol !== 'https:'
    ? 'HSTS policy check requires an HTTPS origin in the test allowlist.'
    : skipReason('USER_A'),
}, async () => {
  const { response } = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  const hsts = response.headers.get('strict-transport-security');
  assert.match(hsts ?? '', /max-age=\d+/i);
});

test('A02.3.1 malformed employee ID returns a controlled error', {
  skip: skipReason('HR'),
}, async () => {
  const { status, text } = await apiRequest('/api/v1/employees/not-a-uuid', { role: 'HR' });
  assert.ok([400, 404].includes(status), `Invalid ID returned HTTP ${status}.`);
  assert.doesNotMatch(text, /stacktrace|traceback|org\.hibernate|SQLException| at [\w.$]+\(/i);
});

test('A02.3.2 response headers do not disclose server versions', {
  skip: skipReason('USER_A'),
}, async () => {
  const { response } = await apiRequest('/api/v1/users/me', { role: 'USER_A' });
  for (const header of ['server', 'x-powered-by', 'x-aspnet-version', 'x-runtime']) {
    assert.equal(response.headers.has(header), false, `Response disclosed ${header}.`);
  }
});

test('A02.4.1 test API error responses do not disclose stack traces', {
  skip: skipReason('HR'),
}, async () => {
  const { status, text } = await apiRequest('/api/v1/employees/not-a-uuid', { role: 'HR' });
  assert.ok(status < 500, `Invalid ID returned HTTP ${status}.`);
  assert.doesNotMatch(text, /stacktrace|traceback|org\.hibernate|SQLException|at com\.hainam\./i);
});
