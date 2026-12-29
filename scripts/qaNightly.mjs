// Retain the legacy nightly checks and execute all current release gates
// across independently built shards. Nightly runs are not deploy receipts.
import {spawnSync} from 'node:child_process';
import {nightlyLegacyPlan,plan} from './qaPlan.mjs';
import {nightlyShardPlan} from './qaImpact.mjs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const [id,...extra]=process.argv.slice(2);
let checks;
if(id==='--full')checks=plan;
else if(/^--shard=\d+\/\d+$/.test(id??'')){
  const [shard,shards]=id.slice(8).split('/').map(Number);
  checks=nightlyShardPlan(shard,shards);
}else checks=id?nightlyLegacyPlan.filter(([name])=>name===id):nightlyLegacyPlan;
if(extra.length||!checks.length)throw Error('Unknown nightly check: '+id);
process.env.QA_DIR??=mkdtempSync(join(tmpdir(),'footballsim-nightly-'));
for(const [name,command,...args] of checks){
  console.log('Nightly QA: '+name);
  const result=spawnSync(command,args,{stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0){
    process.exitCode=1;
    if(name==='build')break;
  }
}
