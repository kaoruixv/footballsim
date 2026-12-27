// Run one registered legacy nightly check, or all of them locally.
import {spawnSync} from 'node:child_process';
import {nightlyLegacyPlan} from './qaPlan.mjs';
const [id,...extra]=process.argv.slice(2);
const checks=id?nightlyLegacyPlan.filter(([name])=>name===id):nightlyLegacyPlan;
if(extra.length||!checks.length)throw Error('Unknown nightly check: '+id);
for(const [name,command,...args] of checks){
  console.log('Nightly legacy QA: '+name);
  const result=spawnSync(command,args,{stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exitCode=1;
}
