import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {plan,clubUpdatePlan,clubUpdateDeferred,optionalLegacyPlan,nightlyLegacyPlan} from './qaPlan.mjs';
import {treeHash,reuse,save,result,verify,classify,outsideFailures,reviewedV3RepairMatch} from './qaReceipt.mjs';

import {classifyImpact,releaseGates} from './qaImpact.mjs';

// In the real reviewed repair lineage, prove the narrow allowlist against
// exact Git trees. Skip this historical fixture in shallow/later checkouts;
// unrelated revisions must never qualify for this reviewed exception.
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
try{
  const before=git('rev-parse','0da5a35f967c8e5228b8738fb401a2aeb588826c^{commit}'),after=git('rev-parse','HEAD');
  const old={schema:2,candidate:before,tree:git('rev-parse',before+'^{tree}'),releaseScope:{base:'reviewed-baseline'},plan,env:{SEED:'19'}};
  const now={...old,candidate:after,tree:git('rev-parse',after+'^{tree}')};
  if(reviewedV3RepairMatch(old,now,'elo-v8-selective-v9')){
    for(const id of ['qa-ports','club-domestic-mls','national-replay','elo-v12-selective-v9'])assert(reviewedV3RepairMatch(old,now,id),id);
    for(const id of ['build','public-package','club-fixture-sync-161','standaloneNationalDatesBrowser','combined-full','elo-v13-selective-v9','startup-bulk-jul'])assert(!reviewedV3RepairMatch(old,now,id),id);
    assert(!reviewedV3RepairMatch(old,{...now,env:{SEED:'20'}},'qa-ports'));
    assert(!reviewedV3RepairMatch(old,{...now,tree:'wrong'},'qa-ports'));
    assert(!reviewedV3RepairMatch(old,{...now,releaseScope:{base:'different'}},'qa-ports'));
    console.log('Reviewed V3 engine-repair proof: exact trees, unaffected commands and negative cases passed');
  }
}catch(error){if(error instanceof assert.AssertionError)throw error;}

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
  // Linked package directories must fingerprint all their target bytes.
  const modules=join(root,'node_modules'),linked=join(root,'linked-package');
  mkdirSync(modules);mkdirSync(linked);
  writeFileSync(join(linked,'index.js'),'first');
  symlinkSync(linked,join(modules,'linked'),'dir');
  const linkedHash=treeHash(modules,true);
  writeFileSync(join(linked,'index.js'),'second');
  assert.notEqual(treeHash(modules,true),linkedHash);
  writeFileSync(join(linked,'index.js'),'first');
  assert.equal(treeHash(modules,true),linkedHash);
  assert.throws(()=>treeHash(modules),/Unsupported artifact entry/);
  symlinkSync(modules,join(linked,'cycle'),'dir');
  assert.throws(()=>treeHash(modules,true),/Cyclic dependency directory/);
  rmSync(join(linked,'cycle'));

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
  // Scope is derived from the exact identity, never from a caller-selected
  // subset of IDs in the receipt. Partial, stale and incomplete scopes fail.
  const scoped=join(root,'browser-scoped'),bad=join(root,'browser-bad');
  mkdirSync(scoped);mkdirSync(bad);
  const scopeIdentity={...identity,tree:'tree-A',releaseScope:classifyImpact({base:'a'.repeat(40),paths:['src/club/CalendarControls.tsx'],beforeVersion:'1.5.2',afterVersion:'1.5.3'})};
  const scopedGates=releaseGates(scopeIdentity);
  const scopedReceipt={identity:scopeIdentity,artifact,state:'passed',mode:'impact',checks:{}};
  const scopedIndex={latest:'browser-scoped',sources:{}};
  for(const [name] of scopedGates){
    writeFileSync(join(scoped,name+'.log'),name);
    scopedReceipt.checks[name]=result(scoped,name,'pass',{exit:0});
    scopedIndex.sources[name]='browser-scoped';
  }
  const scopedFile=join(scoped,'receipt.json');
  save(scopedFile,scopedReceipt);
  assert.equal(verify(scoped,scopedIndex,scopeIdentity,artifact),scopedGates.length);
  assert.throws(()=>verify(scoped,scopedIndex,scopeIdentity,artifact,true));
  assert.throws(()=>verify(scoped,scopedIndex,{...scopeIdentity,releaseScope:{mode:'full'}},artifact));
  const omitted='club-domestic-caf';
  assert(!scopedReceipt.checks[omitted]);
  writeFileSync(join(bad,omitted+'.log'),'AssertionError');
  save(join(bad,'receipt.json'),{identity:scopeIdentity,artifact,state:'failed',checks:{[omitted]:result(bad,omitted,'assertion',{exit:1})}});
  scopedIndex.sources[omitted]='browser-bad';
  assert.deepEqual(outsideFailures(scoped,scopedIndex,scopeIdentity,scopedGates),[omitted]);
  assert.throws(()=>verify(scoped,scopedIndex,scopeIdentity,artifact),/out-of-scope/);
  delete scopedIndex.sources[omitted];
  const scopedBuild=scopedReceipt.checks.build;
  delete scopedReceipt.checks.build;
  save(scopedFile,scopedReceipt);
  assert.throws(()=>verify(scoped,scopedIndex,scopeIdentity,artifact));
  scopedReceipt.checks.build=scopedBuild;
  scopedReceipt.mode='partial';
  save(scopedFile,scopedReceipt);
  assert.throws(()=>verify(scoped,scopedIndex,scopeIdentity,artifact));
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
