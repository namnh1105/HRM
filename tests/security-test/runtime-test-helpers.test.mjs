import assert from 'node:assert/strict';
import test from 'node:test';
import { assertResponseUnchanged } from './runtime-test-helpers.mjs';

test('response stability check ignores the generated top-level timestamp only', () => {
  assert.doesNotThrow(() => assertResponseUnchanged(
    '{"data":{"id":"fixture-1"},"timestamp":"2026-12-11T00:00:00Z"}',
    '{"data":{"id":"fixture-1"},"timestamp":"2026-12-11T00:00:01Z"}',
    'unchanged fixture',
  ));

  assert.throws(() => assertResponseUnchanged(
    '{"data":{"id":"fixture-1"},"timestamp":"2026-12-11T00:00:00Z"}',
    '{"data":{"id":"fixture-2"},"timestamp":"2026-12-11T00:00:01Z"}',
    'fixture changed',
  ));
});
