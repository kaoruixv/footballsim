// Regression for the actual 3- and 10-lane release runner using a disposable repo.
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs';
import {spawnSync,execFileSync} from 'node:child_process';
import {tmpdir,totalmem} from 'node:os';
import {join} from 'node:path';

const root=mkdtempSync(join(tmpdir(),'footballsim-parallel-'));
const cwd=join(root,'repo'),script='scripts/clubIntegratedBrowserQa.sh';
const env={...process.env,CHROME_BIN:process.execPath,PLAYWRIGHT_MODULE:join(root,'pw.mjs')};
const git=(...args)=>execFileSync('git',['-c','user.name=QA','-c','user.email=qa@example.invalid',...args],{cwd});
const write=(name,content)=>writeFileSync(join(cwd,name),content);
function run(args,expected=0){
  const child=spawnSync('bash',[script,...args],{cwd,env,encoding:'utf8',timeout:60000});
  assert.equal(child.status,expected,child.stdout+child.stderr+String(child.error??''));
  return child.stdout+child.stderr;
}
try{
  mkdirSync(join(cwd,'scripts'),{recursive:true});
  writeFileSync(env.PLAYWRIGHT_MODULE,'');
  for(const name of [script,'scripts/qaRun.mjs','scripts/qaReceipt.mjs','scripts/qaImpact.mjs'])cpSync(name,join(cwd,name));
  write('scripts/qaReceiptTest.mjs','// fixture');
  write('scripts/qaImpactTest.mjs','// fixture');
  write('scripts/qaPlan.mjs',`export const plan=[
    ['build','node','probe.mjs','build'],
    ['qa-ports','node','probe.mjs','ports'],
    ['public-package','node','probe.mjs','package'],
    ...['a','b','c'].map(name=>[name,'node','probe.mjs',name]),
    ['performance','node','probe.mjs','performance']];`);
  write('.gitignore','dist/\nmarkers/\nfail\n');
  write('probe.mjs',`import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import {setTimeout as delay} from 'node:timers/promises';
    const name=process.argv[2];
    if(name==='build'){
      fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','artifact');
      fs.rmSync('markers',{recursive:true,force:true});fs.mkdirSync('markers');
    }else{
      assert.equal(fs.readFileSync('dist/index.html','utf8'),'artifact');
      if(['a','b','c'].includes(name)){
        assert.ok(process.env.QA_DIR.endsWith('/'+name));
        assert.ok(process.env.FOOTBALLSIM_QA_CACHE_DIR.endsWith('/'+name));
        assert.ok(fs.existsSync('markers/package'));
        fs.writeFileSync('markers/'+name,'started');
        for(let i=0;i<100&&!['a','b','c'].every(n=>fs.existsSync('markers/'+n));i++)await delay(25);
        assert.ok(['a','b','c'].every(n=>fs.existsSync('markers/'+n)), 'all three lanes must overlap');
        if(name==='b'&&fs.existsSync('fail'))throw Error('AssertionError: deliberate failure');
        fs.writeFileSync('markers/'+name+'-done','done');
      }else{
        if(name==='performance')assert.ok(['a','b','c'].every(n=>fs.existsSync('markers/'+n+'-done')));
        fs.writeFileSync('markers/'+name,'done');
      }
    }`);
  git('init','-q');git('add','.');git('commit','-qm','fixture');
  assert.match(run(['--full','--parallel=3']),/7\/7 passed/);
  assert.match(run(['--full','--verify']),/Verified all 7/);
  assert.match(run(['--full','--parallel=3']),/7 reused/);
  write('fail','');
  assert.match(run(['--full','--parallel=3','--fresh'],1),/FAIL b \(assertion\)/);
  run(['--full','--verify'],1);
  rmSync(join(cwd,'fail'));
  // Fresh build and failed gate must be rerun; all other prior successes can
  // be reused, provided their artifact and identity still match.
  assert.match(run(['--full','--parallel=3']),/7\/7 passed/);
  const receipts=join(root,'qa-club-elo-table');
  const index=JSON.parse(readFileSync(join(receipts,readdirSync(receipts).find(n=>n.endsWith('.json'))),'utf8'));
  const receipt=JSON.parse(readFileSync(join(receipts,index.latest,'receipt.json'),'utf8'));
  assert.equal(receipt.parallelism,3);
  assert.equal(Object.keys(receipt.checks).length,7);
  assert.ok(['a','b','c'].every(name=>[1,2,3].includes(receipt.checks[name].shard)));
  writeFileSync(join(receipts,index.latest,'a.log'),'tampered');
  run(['--full','--verify'],1);
  assert.match(run(['--parallel=3'],1),/requires --full/);
  assert.match(run(['--full','--parallel=3','--verify'],1),/cannot be combined/);
  // Ten lightweight gates should overlap up to the memory-admission ceiling.
  // On small hosts the same test verifies the reduced concurrency ceiling.
  const names=Array.from({length:10},(_,i)=>'lane'+(i+1));
  const capacity=Math.min(10,Math.floor(Math.max(5,Math.min(50,Math.floor(totalmem()/2**30*0.65)))/1.5));
  write('scripts/qaPlan.mjs',`export const plan=[['build','node','probe.mjs','build'],...${JSON.stringify(names)}.map(name=>[name,'node','probe.mjs',name]),['performance','node','probe.mjs','performance']];`);
  write('probe.mjs',`import assert from 'node:assert/strict';import fs from 'node:fs';import {setTimeout as delay} from 'node:timers/promises';
    const names=${JSON.stringify(names)},first=names.slice(0,${capacity}),name=process.argv[2];
    if(name==='build'){fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','artifact');fs.rmSync('markers',{recursive:true,force:true});fs.mkdirSync('markers');}
    else if(name==='performance')assert(names.every(n=>fs.existsSync('markers/'+n+'-done')));
    else {assert(process.env.QA_DIR.endsWith('/'+name));fs.writeFileSync('markers/'+name,'started');
      if(first.includes(name)){for(let i=0;i<200&&!first.every(n=>fs.existsSync('markers/'+n));i++)await delay(20);assert(first.every(n=>fs.existsSync('markers/'+n)),'admitted lanes must overlap');}
      await delay(30);fs.writeFileSync('markers/'+name+'-done','done');}`);
  git('commit','-qam','ten-lane fixture');
  assert.match(run(['--full','--parallel=10','--fresh']),/12\/12 passed/);
  const tenIndex=JSON.parse(readFileSync(join(receipts,readdirSync(receipts).find(n=>n.endsWith('.json'))),'utf8'));
  const ten=JSON.parse(readFileSync(join(receipts,tenIndex.latest,'receipt.json'),'utf8'));
  assert.equal(ten.parallelism,10);
  assert.equal(new Set(names.map(n=>ten.checks[n].shard)).size,capacity);
  run(['--full','--verify']);
  assert.match(run(['--full','--parallel=3']),/12 reused/);
  assert.match(run(['--full','--parallel=11'],1),/Unknown option/);
  assert.match(run(['--parallel=10'],1),/requires --full/);
  console.log('Three- and ten-lane overlap, memory-aware admission, barriers, unified verification, failures, resume and tamper rejection passed.');
}finally{rmSync(root,{recursive:true,force:true})}
