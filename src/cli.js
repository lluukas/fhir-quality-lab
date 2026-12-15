import {readFile} from 'node:fs/promises';
import {audit} from './audit.js';
import {sample} from './fixtures.js';
try {
  const input = process.argv[2] ? JSON.parse(await readFile(process.argv[2],'utf8')) : sample();
  const report = audit(input);
  console.log(JSON.stringify(report,null,2));
  process.exitCode = report.accepted ? 0 : 1;
} catch {
  console.error('Unable to read or parse input JSON.');
  process.exitCode = 2;
}
