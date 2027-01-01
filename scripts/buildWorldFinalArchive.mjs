// Exact projection of the verified calibration archive; do not add results.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const source=new URL('./fixtures/calibration-world.jsonl',import.meta.url);
const target=new URL('../src/data/historical/worldFinalArchive.json',import.meta.url);
const rows=readFileSync(source,'utf8').trim().split('\n').flatMap(line=>{
  if(!line.includes('World Cup group')&&!line.includes('World Cup knockout'))return [];
  const [date,home,away,,,,competition,stage,h,a,extra]=JSON.parse(line);
  return competition==='WORLD_CUP'?[[date,home,away,stage,h,a,extra]]:[];
});
const data=JSON.stringify(rows)+'\n';
if(process.argv.includes('--check'))assert.equal(readFileSync(target,'utf8'),data,'World Cup finals projection drift');
else writeFileSync(target,data);
console.log('PASS',rows.length,'exact projected World Cup finals records');
