import test from 'node:test';
import assert from 'node:assert/strict';
import {audit} from '../src/audit.js';
import {sample} from '../src/fixtures.js';

test('warnings fixture retains exactly the warnings from the mixed batch', () => {
  const report = audit(sample('warnings'));
  assert.equal(report.total, 16);
  assert.equal(report.clean, 13);
  assert.equal(report.issues.length, 3);
  assert.deepEqual(report.issues, audit(sample('mixed')).issues.filter(i => i.severity === 'warning'));
});

test('strict mode changes only the decision for a warning-only batch', () => {
  const bundle = sample('warnings');
  const standard = audit(bundle);
  assert.equal(standard.accepted, true);
  assert.deepEqual(audit(bundle, {strict: true}), {...standard, accepted: false});
});

test('a clean batch passes under both policies', () => {
  const bundle = sample('clean');
  assert.equal(audit(bundle, {strict: true}).accepted, true);
  assert.deepEqual(audit(bundle), audit(bundle, {strict: true}));
});

test('errors always block, including malformed input', () => {
  for (const bundle of [sample('mixed'), sample('duplicate'), null]) {
    for (const strict of [false, true]) {
      assert.equal(audit(bundle, {strict}).accepted, false);
    }
  }
});
