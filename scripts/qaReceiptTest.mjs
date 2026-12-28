import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {plan,clubUpdatePlan,clubUpdateDeferred,optionalLegacyPlan,nightlyLegacyPlan} from './qaPlan.mjs';
import {treeHash,reuse,save,result,verify,classify} from './qaReceipt.mjs';

const root=mkdtempSync(join(tmpdir(),'footballsim-qa-receipts-'));
try{
  const dist=join(root,'dist');
  mkdirSync(dist);
  const app=join(dist,'index.html');
  writeFileSync(app,'original');
  const artifact=treeHash(dist);
  writeFileSync(app,'changed!');
  assert.notEqual(treeHash(dist),artifact);
  writeFileSync(app,'original');
  assert.equal(treeHash(dist),artifact);
  assert.equal(treeHash(join(root,'missing')),null);

  const identity={candidate:'commit-A',modules:'lock-A',env:{SEED:'123'},plan};
  const dir=join(root,'browser-first'),next=join(root,'browser-next');
  mkdirSync(dir);
  mkdirSync(next);
  const file=join(dir,'receipt.json');
  const receipt={identity,artifact,state:'passed',checks:{}};
  const index={latest:'browser-first',sources:{}};
  for(const [name] of plan){
    writeFileSync(join(dir,name+'.log'),name);
    receipt.checks[name]=result(dir,name,'pass',{exit:0});
    index.sources[name]=index.latest;
  }
  assert.equal(Object.keys(receipt.checks).length,plan.length);
  assert.equal(new Set(clubUpdateDeferred).size,clubUpdateDeferred.length);
  assert.ok(clubUpdateDeferred.every(id=>plan.some(([name])=>name===id)));
  assert.equal(clubUpdatePlan.length+clubUpdateDeferred.length,plan.length);
  const focused=new Set(clubUpdatePlan.map(([id])=>id));
  for(const id of ['build','public-package','club-domestic-expansion','club-domestic-regional',
    'club-domestic-mexico-profile','club-domestic-mls','club-domestic-afc','club-domestic-caf','club-domestic-continental','continental-access','continental-fifa-integration','club-150-integration',
    'club-geography','r4-reserve-seasons','r5-real-rollover','elo-v8-replay-hash','elo-v8-legacy-compat',
    'elo-v9-global','elo-v9-balance','elo-v9-selective-v9','club-scoring-saves',
    'clubMatchBrowser','clubCompetitionBrowser','clubBrowser','club-table-insights','combined-full',
    'national-shared-session','combined-worker-protocol','concacaf-nations-league','historical-national','national-replay',
    'world-cup-qualification','international-browser','timelines-browser','mobile','performance','full-save-browser']){
    assert.ok(focused.has(id),'Club update must retain '+id);
  }
  assert.equal(new Set(plan.map(([, ...command]) => JSON.stringify(command))).size,plan.length);
  for (const id of ["continental-access","continental-views"]) assert.ok(receipt.checks[id]);
  assert.deepEqual(plan.find(([id])=>id==='world-cup-qualification'),['world-cup-qualification','node','scripts/worldCupQualification.mjs']);
  const scripts=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).scripts;
  const international=scripts['test:international:browser'].split(' && ');
  for(const duplicate of ['test:5c:public','test:worker'])
    assert.ok(international.includes(scripts[duplicate]),duplicate+' must remain covered by international-browser');
  assert.equal(optionalLegacyPlan.length,11);
  assert.deepEqual(nightlyLegacyPlan,[
    ['elo-v7-balance','node','scripts/clubEloV7.mjs'],
    ['elo-v8-selective','node','scripts/clubAdvance.mjs','half-year-v8','2030-07-01','selective','19','selective-v4'],
  ]);
  assert.deepEqual(plan.find(([id])=>id==='elo-v8-legacy-compat'),
    ['elo-v8-legacy-compat','node','scripts/clubAdvance.mjs','half-year-v8','2028-07-01','selective','19','selective-v4']);
  assert.ok(nightlyLegacyPlan.every(([id])=>!plan.some(([name])=>id===name)));
  const workflow=readFileSync(new URL('../.github/workflows/editions.yml',import.meta.url),'utf8');
  assert.ok(workflow.includes('check: ['+nightlyLegacyPlan.map(([id])=>id).join(', ')+']'));
  assert.ok(workflow.includes('node scripts/qaNightly.mjs'));
  assert.ok(optionalLegacyPlan.every(([name])=>!plan.some(([id])=>id===name)));
  save(file,receipt);
  verify(dir,index,identity,artifact);
  assert.throws(()=>reuse(next,receipt,'../bad',index.latest));
  assert.equal(reuse(next,receipt,'build',index.latest).reusedFrom,index.latest);
  assert.equal(readFileSync(join(next,'build.log'),'utf8'),'build');
  for(const change of [{candidate:'B'},{modules:'other'},{env:{}},{plan:plan.slice(1)}]){
    const changed={...identity,...change};
    assert.throws(()=>verify(dir,index,changed,artifact));
    assert.equal(reuse(next,{identity:changed,artifact},'mobile',index.latest),null);
  }
  for(const changed of ['other',null]){
    assert.throws(()=>verify(dir,index,identity,changed));
    assert.equal(reuse(next,{identity,artifact:changed},'build',index.latest),null);
  }
  const mobile=receipt.checks.mobile;
  for(const status of ['assertion','environment','running',undefined]){
    receipt.checks.mobile=status?{...mobile,status}:undefined;
    save(file,receipt);
    assert.throws(()=>verify(dir,index,identity,artifact));
    assert.equal(reuse(next,receipt,'mobile',index.latest),null);
    assert.ok(reuse(next,receipt,'build',index.latest));
  }
  receipt.checks.mobile=mobile;
  receipt.state='running';
  save(file,receipt);
  assert.throws(()=>verify(dir,index,identity,artifact));
  receipt.state='passed';
  save(file,receipt);
  assert.throws(()=>verify(dir,{...index,latest:'browser-newer'},identity,artifact));
  writeFileSync(join(dir,'mobile.log'),'edited');
  assert.throws(()=>verify(dir,index,identity,artifact));
  assert.equal(reuse(next,receipt,'mobile',index.latest),null);
  assert.equal(classify('Error: listen EPERM'),'environment');
  assert.equal(classify('AssertionError: expected ENOENT'),'assertion');
  assert.equal(classify('locator.click: Timeout 45000ms exceeded'),'test');
  console.log('PASS receipt and release guard regression');
}finally{rmSync(root,{recursive:true,force:true})}
