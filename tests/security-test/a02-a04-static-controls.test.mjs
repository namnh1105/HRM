import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

function readRepositoryFile(path) {
  return readFileSync(resolve(repositoryRoot, path), 'utf8');
}

function propertyValue(source, name) {
  const line = source.split(/\r?\n/).find((value) => value.startsWith(`${name}=`));
  return line?.slice(name.length + 1);
}

test('A02.4.1 hardened application profile disables SQL and debug logging', () => {
  const profile = readRepositoryFile('HRM_BE/src/main/resources/application-production.properties');
  assert.equal(propertyValue(profile, 'spring.jpa.show-sql'), 'false');
  assert.equal(propertyValue(profile, 'logging.level.root'), 'ERROR');
  assert.doesNotMatch(profile, /logging\.level\.(?:org\.hibernate|com\.hainam\.worksphere)=DEBUG/i);
  assert.equal(propertyValue(profile, 'server.error.include-stacktrace'), 'never');
  assert.equal(propertyValue(profile, 'server.error.include-message'), 'never');
});

test('A04.3.3 JWT configuration has no built-in fallback secret', () => {
  const properties = readRepositoryFile('HRM_BE/src/main/resources/application.properties');
  const jwtProperties = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/auth/config/JwtProperties.java');
  assert.doesNotMatch(properties, /^jwt\.secret=.*\$\{JWT_SECRET:[^}]+\}/m);
  assert.doesNotMatch(jwtProperties, /@Value\("\$\{JWT_SECRET:[^}]+\}"\)/);
});

test('A02.1.1 Swagger is not globally public', () => {
  const securityConfig = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/auth/config/SecurityConfig.java');
  const publicEndpoints = readRepositoryFile('HRM_BE/src/main/resources/application.properties');
  assert.doesNotMatch(securityConfig, /"\/swagger-ui\/\*\*"|"\/v3\/api-docs\/\*\*"|"\/h2-console\/\*\*"/);
  assert.doesNotMatch(publicEndpoints, /\/swagger-ui\/\*\*|\/v3\/api-docs\/\*\*/);
});

test('A02.1.3 H2 console is not globally public', () => {
  const securityConfig = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/auth/config/SecurityConfig.java');
  assert.doesNotMatch(securityConfig, /"\/h2-console\/\*\*"/);
});

test('A02.2.3 CORS does not combine wildcard origins with credentials', () => {
  const securityConfig = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/auth/config/SecurityConfig.java');
  assert.doesNotMatch(securityConfig, /setAllowedOriginPatterns\(List\.of\("\*"\)\)/);
  assert.doesNotMatch(securityConfig, /setAllowCredentials\(true\)/);
});

test('A07.1.2 rate limiting is enabled by default', () => {
  const properties = readRepositoryFile('HRM_BE/src/main/resources/application.properties');
  assert.equal(propertyValue(properties, 'app.rate-limit.enabled'), '${RATE_LIMIT_ENABLED:true}');
});

test('A04.3.2 refresh-token persistence does not keep a reusable raw token', () => {
  const domain = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/auth/domain/RefreshToken.java');
  assert.doesNotMatch(domain, /private\s+String\s+token\s*;/);
});

test('A07.1.5 browser token storage does not persist a plaintext password', () => {
  const tokenStorage = readRepositoryFile('HRM_FE_WEB/src/utils/tokenStorage.ts');
  assert.doesNotMatch(tokenStorage, /localStorage\.setItem\([^,\n]*password/i);
  assert.doesNotMatch(tokenStorage, /localStorage\.setItem\([^,\n]*,\s*password\b/i);
});

test('A07.1.4 web login uses a configured HTTPS API origin', {
  skip: process.env.NEXT_PUBLIC_API_BASE_URL ? false : 'NEXT_PUBLIC_API_BASE_URL is not configured for this run.',
}, () => {
  const baseQuery = readRepositoryFile('HRM_FE_WEB/src/store/api/baseQuery.ts');
  const authApi = readRepositoryFile('HRM_FE_WEB/src/store/api/authApi.ts');

  assert.equal(new URL(process.env.NEXT_PUBLIC_API_BASE_URL).protocol, 'https:');
  assert.match(baseQuery, /baseUrl:\s*process\.env\.NEXT_PUBLIC_API_BASE_URL/);
  assert.doesNotMatch(baseQuery, /http:\/\/[^'"\s]+/i);
  assert.match(authApi, /url:\s*'auth\/login',\s*method:\s*'POST',\s*body/);
});

test('A02.2.1 mobile API configuration uses HTTPS and does not enable cleartext traffic', () => {
  const appConfig = JSON.parse(readRepositoryFile('HRM_FE_APP/app.json'));
  const apiBaseUrl = appConfig.expo?.extra?.apiBaseUrl;

  assert.equal(new URL(apiBaseUrl).protocol, 'https:');
  assert.notEqual(appConfig.expo?.android?.usesCleartextTraffic, true);
});

test('A07.4.4 mobile authentication tokens are stored with SecureStore', () => {
  const tokenStorage = readRepositoryFile('HRM_FE_APP/src/services/tokenStorage.ts');
  assert.match(tokenStorage, /import \* as SecureStore from 'expo-secure-store'/);
  assert.match(tokenStorage, /SecureStore\.setItemAsync\(SECURE_KEYS\.ACCESS_TOKEN/);
  assert.match(tokenStorage, /SecureStore\.setItemAsync\(SECURE_KEYS\.REFRESH_TOKEN/);
  assert.doesNotMatch(tokenStorage, /AsyncStorage\.(?:getItem|setItem|removeItem)/);
  assert.doesNotMatch(tokenStorage, /localStorage\.(?:getItem|setItem|removeItem)/);
});

test('A01.1.3 and A01.9.5 frontend layouts guard protected role pages', () => {
  const authProvider = readRepositoryFile('HRM_FE_WEB/src/providers/AuthProvider.tsx');
  const adminLayout = readRepositoryFile('HRM_FE_WEB/src/app/admin/layout.tsx');
  const hrLayout = readRepositoryFile('HRM_FE_WEB/src/app/hr/layout.tsx');

  assert.match(authProvider, /!isAuthenticated\s*&&\s*isProtectedPage[\s\S]*?router\.replace\('\/login'\)/);
  assert.match(adminLayout, /hasRole\(roleCodes,\s*'ADMIN'\)/);
  assert.match(hrLayout, /hasRole\(roleCodes,\s*'HR'\)/);
});

test('A01.8.1 and A01.11.2 profile request does not accept role or employment-sensitive fields', () => {
  const profileRequest = readRepositoryFile(
    'HRM_BE/src/main/java/com/hainam/worksphere/user/dto/request/UpdateProfileRequest.java',
  );
  assert.doesNotMatch(profileRequest, /\b(role|roleId|salary|position|employeeCode|status)\b/i);
});

test('A04.3.1 frontend sends bearer tokens in headers rather than URL parameters', () => {
  const baseQuery = readRepositoryFile('HRM_FE_WEB/src/store/api/baseQuery.ts');
  assert.match(baseQuery, /headers\.set\('Authorization',\s*`Bearer \$\{token\}`\)/);
  assert.doesNotMatch(baseQuery, /[?&](?:access_token|token)=/i);
});

