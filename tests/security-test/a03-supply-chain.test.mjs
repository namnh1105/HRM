import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

function readRepositoryFile(path) {
  return readFileSync(resolve(repositoryRoot, path), 'utf8');
}

test('A03.1.2 frontend dependency manifests have committed npm lockfiles', () => {
  for (const directory of ['HRM_FE_WEB', 'HRM_FE_APP']) {
    const packagePath = resolve(repositoryRoot, directory, 'package.json');
    const lockPath = resolve(repositoryRoot, directory, 'package-lock.json');
    assert.ok(existsSync(packagePath), `${directory}/package.json is missing.`);
    assert.ok(existsSync(lockPath), `${directory}/package-lock.json is missing.`);

    const manifest = JSON.parse(readFileSync(packagePath, 'utf8'));
    const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
    assert.equal(lock.packages?.['']?.name, manifest.name, `${directory} lockfile belongs to another package.`);
    assert.deepEqual(lock.packages?.['']?.dependencies, manifest.dependencies);
    assert.deepEqual(lock.packages?.['']?.devDependencies, manifest.devDependencies);
  }
});

test('A03.1.3 face service direct dependencies are version-pinned', () => {
  const requirements = readRepositoryFile('HRM_FACE_SERVICE/requirements.txt');
  const dependencies = requirements
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  const unpinned = dependencies.filter((dependency) => !/==\d/.test(dependency));

  assert.deepEqual(unpinned, [], `Unpinned face service dependencies: ${unpinned.join(', ')}`);
});

test('A03.3.1 container base images do not use latest tags', () => {
  for (const path of ['HRM_BE/Dockerfile', 'HRM_FACE_SERVICE/Dockerfile']) {
    const dockerfile = readRepositoryFile(path);
    const images = dockerfile.match(/^FROM\s+\S+/gim) ?? [];
    assert.ok(images.length > 0, `${path} must declare a base image.`);
    for (const image of images) {
      assert.doesNotMatch(image, /:latest(?:\s|$)/i, `${path} uses a floating latest image.`);
    }
  }
});

test('A03.3.3 application containers run as non-root users', () => {
  for (const path of ['HRM_BE/Dockerfile', 'HRM_FACE_SERVICE/Dockerfile']) {
    const dockerfile = readRepositoryFile(path);
    const runtimeStage = dockerfile.split(/^FROM\b.*$/gim).at(-1) ?? '';
    assert.match(runtimeStage, /^USER\s+(?!root\b)\S+/im, `${path} runtime stage must set a non-root USER.`);
  }
});
