// Isolates relative Patient reference lookup, not the complete FHIR audit.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';

function syntheticReferences(size) {
  const patients = Array.from({length: size}, (_, i) => ({resourceType: 'Patient', id: 'demo-' + i}));
  // Reverse order so lookups cover the entire list; every tenth reference is missing.
  const refs = patients.map((_, i) => i % 10 === 0 ? 'Patient/missing-' + i : 'Patient/demo-' + (size - 1 - i));
  return {patients, refs};
}

function scan({patients, refs}) {
  return refs.reduce((count, ref) => count + Number(patients.some(p => 'Patient/' + p.id === ref)), 0);
}

function indexed({patients, refs}) {
  const map = new Map(patients.map(p => ['Patient/' + p.id, p]));
  return refs.reduce((count, ref) => count + Number(map.has(ref)), 0);
}

function medianTime(fn, data, expected, repetitions = 5) {
  const samples = [];
  for (let i = 0; i < repetitions; i++) {
    const start = performance.now();
    const result = fn(data);
    samples.push(performance.now() - start);
    assert.equal(result, expected);
  }
  return samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)];
}

console.log('Synthetic relative Patient reference lookup (median of 5 runs)');
console.log('Map timing includes index construction; results vary by machine.');
console.log('Patients | References | Matches | Scan ms | Map ms');
for (const size of [100, 1000, 5000]) {
  const data = syntheticReferences(size);
  const expected = size - Math.ceil(size / 10);
  // Warm up both implementations before measuring.
  assert.equal(scan(data), expected);
  assert.equal(indexed(data), expected);
  const scanMs = medianTime(scan, data, expected);
  const mapMs = medianTime(indexed, data, expected);
  console.log([size, size, expected, scanMs.toFixed(3), mapMs.toFixed(3)].join(' | '));
}
