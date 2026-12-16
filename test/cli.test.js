import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sample} from '../src/fixtures.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8'});

function withFile(t, contents) {
  const dir = mkdtempSync(join(tmpdir(), 'fhir-quality-test-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const path = join(dir, 'fixture.json');
  writeFileSync(path, contents);
  return path;
}

test('CLI default mixed demo reports a blocking result as JSON', () => {
  const result = run();
  assert.equal(result.status, 1);
  assert.equal(result.stderr, '');
  assert.equal(JSON.parse(result.stdout).accepted, false);
});

test('CLI returns zero for a clean synthetic JSON file', t => {
  const result = run(withFile(t, JSON.stringify(sample('clean'))));
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).clean, 16);
});

test('CLI returns zero for warnings without blocking errors', t => {
  const bundle = sample('clean');
  bundle.entry[1].resource.valueQuantity.code = 'cm';
  const result = run(withFile(t, JSON.stringify(bundle)));
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).issues[0].severity, 'warning');
});

test('CLI separates parse failures from rejected collections', t => {
  const invalid = run(withFile(t, '{invalid JSON'));
  assert.equal(invalid.status, 2);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /Unable to read or parse input JSON/);
  const rejected = run(withFile(t, '{}'));
  assert.equal(rejected.status, 1);
  assert.equal(JSON.parse(rejected.stdout).issues[0].code, 'BUNDLE_FORMAT');
});

test('CLI reports unreadable files without exposing their paths', t => {
  const path = withFile(t, '{}');
  const result = run(path + '.missing');
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.ok(!result.stderr.includes(path));
});
