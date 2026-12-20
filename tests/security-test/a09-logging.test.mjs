import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

test('A09.2.1 authentication service does not log submitted credentials', () => {
  const path = resolve(
    repositoryRoot,
    'HRM_BE/src/main/java/com/hainam/worksphere/auth/service/AuthenticationService.java',
  );
  const source = readFileSync(path, 'utf8');

  assert.doesNotMatch(source, /log\.(?:trace|debug|info|warn|error)\([^;\n]*(?:password|refreshToken|accessToken|clientSecret)/i);
});
