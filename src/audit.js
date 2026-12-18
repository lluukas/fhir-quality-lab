// An intentionally small, explicit ingestion contract, not a FHIR validator.
const statuses = new Set(['registered','preliminary','final','amended','corrected','cancelled','entered-in-error','unknown']);
const units = new Map([
  ['8867-4', new Set(['/min'])], // heart rate
  ['8310-5', new Set(['Cel','[degF]'])], // body temperature
  ['29463-7', new Set(['kg','g','[lb_av]'])] // body weight
]);
const UCUM = 'http://unitsofmeasure.org';
const LOINC = 'http://loinc.org';
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const arr = value => Array.isArray(value) ? value : [];
const idPattern = /^[A-Za-z0-9.-]{1,64}$/;

export const rules = Object.freeze({
  BUNDLE_FORMAT: 'Invalid collection Bundle',
  RESOURCE_FORMAT: 'Missing resource or resource type',
  RESOURCE_ID: 'Missing or invalid local resource ID',
  FULL_URL: 'Missing fullUrl',
  DUPLICATE_ID: 'Duplicate local identity',
  DUPLICATE_URL: 'Duplicate fullUrl',
  OBS_STATUS: 'Invalid observation status',
  OBS_CODE: 'Missing LOINC coding',
  OBS_SUBJECT: 'Unresolved or ambiguous patient reference',
  OBS_VALUE: 'Missing numeric value or absence reason',
  OBS_ABSENT: 'Value and absence reason both present',
  OBS_UNIT: 'Missing UCUM code or system',
  OBS_UNIT_MISMATCH: 'Unexpected unit for supported LOINC code'
});

// Policy affects the gate decision, never the severity or number of findings.
export function audit(bundle, {strict = false} = {}) {
  const issues = [];
  const flagged = new Set();
  const add = (code, severity, index, path) => {
    issues.push({code, severity, index, path, message: rules[code]});
    if (index !== null) flagged.add(index);
  };
  if (!object(bundle) || bundle.resourceType !== 'Bundle' || bundle.type !== 'collection' || !Array.isArray(bundle.entry)) {
    add('BUNDLE_FORMAT','error',null,'Bundle');
    return {accepted:false, total:0, clean:0, patients:0, observations:0, issues};
  }
  const entries = bundle.entry;
  const identities = new Map();
  const urls = new Map();
  const patients = new Set();
  let observations = 0;
  function indexKey(map, key, i, code) {
    if (map.has(key)) {
      if (map.get(key).length === 1) add(code,'error',map.get(key)[0],code === 'DUPLICATE_URL' ? 'fullUrl' : 'resource.id');
      add(code,'error',i,code === 'DUPLICATE_URL' ? 'fullUrl' : 'resource.id');
      map.get(key).push(i);
    } else map.set(key,[i]);
  }
  // Pass 1: index identities before checking any references.
  entries.forEach((entry,i) => {
    const r = entry?.resource;
    if (!object(r) || !nonempty(r.resourceType)) {
      add('RESOURCE_FORMAT','error',i,'resource'); return;
    }
    if (!idPattern.test(typeof r.id === 'string' ? r.id : '')) add('RESOURCE_ID','error',i,'resource.id');
    else indexKey(identities,`${r.resourceType}/${r.id}`,i,'DUPLICATE_ID');
    if (!nonempty(entry.fullUrl)) add('FULL_URL','error',i,'fullUrl');
    else indexKey(urls,entry.fullUrl,i,'DUPLICATE_URL');
    if (r.resourceType === 'Patient') patients.add(i);
    if (r.resourceType === 'Observation') observations++;
  });
  // Pass 2: resolve references and check the project's numeric observation contract.
  entries.forEach((entry,i) => {
    const r = entry?.resource;
    if (r?.resourceType !== 'Observation') return;
    if (!statuses.has(r.status)) add('OBS_STATUS','error',i,'resource.status');
    const coding = arr(r.code?.coding).find(c => c?.system === LOINC && nonempty(c.code));
    if (!coding) add('OBS_CODE','warning',i,'resource.code.coding');
    const ref = r.subject?.reference;
    // Only exact fullUrl or unversioned relative Patient/id is in scope.
    const local = identities.get(ref) ?? [];
    const absolute = urls.get(ref) ?? [];
    const match = local[0] ?? absolute[0];
    const ambiguous = local.length > 1 || absolute.length > 1 ||
      (local.length === 1 && absolute.length === 1 && local[0] !== absolute[0]);
    if (ambiguous || !patients.has(match)) {
      add('OBS_SUBJECT','error',i,'resource.subject.reference');
    }
    const valueFields = Object.keys(r).filter(k => /^value[A-Z]/.test(k) && r[k] !== undefined);
    const q = r.valueQuantity;
    const absent = object(r.dataAbsentReason) && (
      nonempty(r.dataAbsentReason.text) || arr(r.dataAbsentReason.coding).some(c => nonempty(c?.code))
    );
    if (valueFields.length && r.dataAbsentReason !== undefined) add('OBS_ABSENT','error',i,'resource.dataAbsentReason');
    if (!absent && (!object(q) || !Number.isFinite(q.value) || valueFields.length !== 1)) {
      add('OBS_VALUE','error',i,'resource.valueQuantity');
    }
    if (object(q)) {
      if (q.system !== UCUM || !nonempty(q.code)) add('OBS_UNIT','warning',i,'resource.valueQuantity');
      else if (coding && units.has(coding.code) && !units.get(coding.code).has(q.code)) {
        add('OBS_UNIT_MISMATCH','warning',i,'resource.valueQuantity.code');
      }
    }
  });
  const accepted = strict ? issues.length === 0 : !issues.some(issue => issue.severity === 'error');
  return {accepted, total:entries.length,
    clean:entries.length-flagged.size, patients:patients.size, observations, issues};
}
