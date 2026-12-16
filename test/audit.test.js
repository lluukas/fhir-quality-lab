import test from 'node:test';
import assert from 'node:assert/strict';
import {audit} from '../src/audit.js';
import {sample} from '../src/fixtures.js';
test('clean synthetic collection passes all scoped checks',()=>{
  const report=audit(sample('clean'));
  assert.equal(report.accepted,true);
  assert.equal(report.total,16);
  assert.equal(report.clean,16);
  assert.deepEqual(report.issues,[]);
});
test('mixed fixture catches six independent quality failures',()=>{
  const r=audit(sample());
  assert.equal(r.accepted,false);
  assert.equal(r.clean,10);
  assert.equal(r.issues.length,6);
  assert.deepEqual(new Set(r.issues.map(i=>i.code)),new Set(['OBS_SUBJECT','OBS_CODE','OBS_UNIT_MISMATCH','OBS_VALUE','OBS_STATUS','OBS_UNIT']));
});
test('duplicate identities flag both copies and ambiguous references',()=>{
  const r=audit(sample('duplicate'));
  assert.equal(r.accepted,false);
  assert.equal(r.issues.filter(i=>i.code==='DUPLICATE_ID').length,4);
  assert.equal(r.issues.filter(i=>i.code==='DUPLICATE_URL').length,4);
  assert.ok(r.issues.some(i=>i.code==='OBS_SUBJECT'));
});
test('references resolve independent of entry order',()=>{
  const b=sample('clean'); b.entry.reverse();
  assert.equal(audit(b).accepted,true);
});
test('exact fullUrl patient references resolve',()=>{
  const b=sample('clean'); b.entry[1].resource.subject.reference=b.entry[0].fullUrl;
  assert.equal(audit(b).accepted,true);
});
test('a reference to an Observation is not a Patient reference',()=>{
  const b=sample('clean'); b.entry[1].resource.subject.reference=b.entry[2].fullUrl;
  assert.ok(audit(b).issues.some(i=>i.code==='OBS_SUBJECT'));
});
test('zero is a valid numeric value, not missing',()=>{
  const b=sample('clean'); b.entry[1].resource.valueQuantity.value=0;
  assert.equal(audit(b).accepted,true);
});
test('absence reason is accepted without numeric value',()=>{
  const b=sample('clean'); delete b.entry[1].resource.valueQuantity;
  b.entry[1].resource.dataAbsentReason={coding:[{code:'unknown'}]};
  assert.equal(audit(b).accepted,true);
});
test('value and absence reason cannot coexist',()=>{
  const b=sample('clean'); b.entry[1].resource.dataAbsentReason={text:'unknown'};
  assert.ok(audit(b).issues.some(i=>i.code==='OBS_ABSENT'));
});
test('malformed entries produce findings instead of throwing',()=>{
  const b=sample('clean'); b.entry.push(null,{}, {resource:{resourceType:'Observation',id:5,code:{coding:{}}}});
  assert.equal(audit(b).accepted,false);
});
test('invalid input is rejected rather than scored as clean',()=>{
  for(const b of [null,[],{}, {resourceType:'Bundle',type:'transaction',entry:[]}]) {
    assert.equal(audit(b).accepted,false);
    assert.equal(audit(b).issues[0].code,'BUNDLE_FORMAT');
  }
});
test('warnings do not block ingestion; they still mark affected entries',()=>{
  const b=sample('clean'); b.entry[1].resource.valueQuantity.code='cm';
  const r=audit(b); assert.equal(r.accepted,true); assert.equal(r.clean,15);
});
test('audit neither mutates input nor includes raw patient values in findings',()=>{
  const b=sample(); b.entry[1].resource.valueQuantity.value=12345678;
  const original=JSON.stringify(b); const r=audit(b);
  assert.equal(JSON.stringify(b),original);
  assert.ok(!JSON.stringify(r).includes('12345678'));
});

test('three copies of the same identity flag each entry exactly once per duplicate rule', () => {
  const bundle = sample('clean');
  bundle.entry.push(structuredClone(bundle.entry[0]), structuredClone(bundle.entry[0]));
  const report = audit(bundle);
  for (const code of ['DUPLICATE_ID', 'DUPLICATE_URL']) {
    assert.deepEqual(report.issues.filter(issue => issue.code === code).map(issue => issue.index), [0, 16, 17]);
  }
});

test('relative identity and conflicting fullUrl cannot silently resolve to different patients', () => {
  const bundle = sample('clean');
  bundle.entry[4].fullUrl = 'Patient/demo-1';
  const report = audit(bundle);
  assert.ok(report.issues.some(issue => issue.code === 'OBS_SUBJECT' && issue.index === 1));
  assert.equal(report.accepted, false);
});

test('unsupported value type does not pass the numeric ingestion contract', () => {
  const bundle = sample('clean');
  delete bundle.entry[1].resource.valueQuantity;
  bundle.entry[1].resource.valueString = 'synthetic';
  assert.ok(audit(bundle).issues.some(issue => issue.code === 'OBS_VALUE' && issue.index === 1));
});

test('two value choices cannot pass as a single numeric observation', () => {
  const bundle = sample('clean');
  bundle.entry[1].resource.valueString = 'synthetic';
  assert.ok(audit(bundle).issues.some(issue => issue.code === 'OBS_VALUE' && issue.index === 1));
});

test('repeated audits produce identical structured reports', () => {
  assert.deepEqual(audit(sample('duplicate')), audit(sample('duplicate')));
});
