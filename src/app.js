import {audit} from './audit.js';
import {sample} from './fixtures.js';
const $=id=>document.getElementById(id);
let bundle, report, selectedIndex=null;
const el=(tag, text, className)=>{
  const item=document.createElement(tag); item.textContent=text;
  if(className) item.className=className; return item;
};
function inspect(index) {
  selectedIndex=index;
  $('selected').textContent=index===null?'Collection Bundle':`Bundle.entry[${index}]`;
  $('json').textContent=JSON.stringify(index===null?bundle:bundle.entry[index],null,2);
  document.querySelectorAll('tbody tr[data-index]').forEach(row=>{
    row.classList.toggle('selected-row',Number(row.dataset.index)===index);
  });
}
function renderFindings() {
  const filter=$('severity').value;
  const rows=report.issues.filter(i=>filter==='all'||i.severity===filter);
  $('count').textContent=`${rows.length} of ${report.issues.length} findings`;
  $('findings').replaceChildren();
  if(!rows.length) {
    const row=el('tr',''); const cell=el('td','No findings match this filter.'); cell.colSpan=4; row.append(cell); $('findings').append(row);
  }
  for(const finding of rows) {
    const row=el('tr','');
    row.dataset.index=finding.index;
    const severity=el('td',''); severity.append(el('span',finding.severity,'pill '+finding.severity));
    const message=el('td',finding.message); message.append(el('span',finding.path,'path'));
    const action=el('td','');
    const button=el('button','View','inspect');
    button.setAttribute('aria-label',`View entry ${finding.index}: ${finding.message}`);
    button.addEventListener('click',()=>inspect(finding.index));
    action.append(button);
    row.append(severity,message,el('td',String(finding.index ?? '—')),action);
    $('findings').append(row);
  }
  inspect(selectedIndex);
}
function updateDecision() {
  const strict = $('policy').value === 'strict';
  report = audit(bundle, {strict});
  const errors = report.issues.filter(issue => issue.severity === 'error').length;
  const warnings = report.issues.length - errors;
  $('errors').textContent = errors;
  $('warnings').textContent = warnings;
  $('status').classList.toggle('blocked', !report.accepted);
  if (errors) {
    $('status').textContent = 'Blocked — resolve all errors before ingestion.';
  } else if (warnings) {
    $('status').textContent = strict
      ? 'Blocked — strict policy also blocks warnings. No errors were found.'
      : 'Passed with warnings — standard policy allows these findings. Review them before use.';
  } else {
    $('status').textContent = 'Passed — no findings under the implemented checks.';
  }
}

function run() {
  bundle = sample($('scenario').value);
  selectedIndex = null;
  updateDecision();
  const pct=report.total?Math.round(report.clean/report.total*100):0;
  $('score').textContent=pct+'%'; $('fill').style.width=pct+'%';
  $('scoreDetail').textContent=`${report.clean} / ${report.total} entries without findings`;
  $('total').textContent=report.total; $('breakdown').textContent=`${report.patients} Patients · ${report.observations} Observations`;
  $('severity').value='all'; renderFindings();
}
$('scenario').addEventListener('change',run);
// Keep the selected JSON and severity filter in place when only the policy changes.
$('policy').addEventListener('change',updateDecision);
$('severity').addEventListener('change',renderFindings);
$('reset').addEventListener('click',()=>inspect(null));
$('export').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({scenario:$('scenario').value,policy:$('policy').value,...report},null,2)],{type:'application/json'}));
  const a=document.createElement('a'); a.href=url; a.download=`fhir-${$('scenario').value}-${$('policy').value}.json`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
});
run();
