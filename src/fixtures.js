const base = 'https://example.invalid/fhir/';
const LOINC = 'http://loinc.org';
const UCUM = 'http://unitsofmeasure.org';
const codes = [
  ['8867-4','Heart rate','/min',72],
  ['8310-5','Body temperature','Cel',36.8],
  ['29463-7','Body weight','kg',75]
];
export function sample(mode='mixed') {
  const entry = [];
  for(let p=1;p<=4;p++) {
    const id = 'demo-'+p;
    const patient = {resourceType:'Patient',id};
    entry.push({fullUrl:base+'Patient/'+id,resource:patient});
    codes.forEach(([code,display,unit,value],j) => {
      const o = {resourceType:'Observation',id:'obs-'+p+'-'+j,status:'final',
        code:{coding:[{system:LOINC,code,display}]},
        subject:{reference:'Patient/'+id},
        valueQuantity:{value:value+p/10,unit,system:UCUM,code:unit}};
      entry.push({fullUrl:base+'Observation/'+o.id,resource:o});
    });
  }
  if (mode === 'mixed' || mode === 'warnings') {
    delete entry[6].resource.code.coding;
    entry[7].resource.valueQuantity.code='cm';
    entry[15].resource.valueQuantity.system='local';
  }
  if (mode === 'mixed') {
    entry[1].resource.subject.reference='Patient/missing';
    delete entry[9].resource.valueQuantity;
    entry[13].resource.status='complete';
  } else if(mode==='duplicate') {
    entry.push(structuredClone(entry[0]));
    entry.push(structuredClone(entry[1]));
  }
  return {resourceType:'Bundle',type:'collection',entry};
}
