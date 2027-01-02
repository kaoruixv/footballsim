// Exercise the real shell entry point with cheap, disposable checks in two worktrees.
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {once} from 'node:events';
import {coreChecks} from './qaImpact.mjs';

const root=mkdtempSync(join(tmpdir(),'footballsim-runner-'));
const cwd=join(root,'first'),other=join(root,'second');
const env={...process.env,CHROME_BIN:process.execPath,PLAYWRIGHT_MODULE:join(root,'pw/index.mjs')};
const git=(...args)=>execFileSync('git',['-c','user.name=QA','-c','user.email=qa@example.invalid',...args],{cwd});
const script='scripts/clubIntegratedBrowserQa.sh';
function run(args=[],expected=0,options={}){
  const child=spawnSync('bash',[script,...args],{cwd,env,encoding:'utf8',...options});
  assert.equal(child.status,expected,child.stdout+child.stderr);
  return child.stdout+child.stderr;
}
const write=(path,text)=>writeFileSync(join(cwd,path),text);
let active;
try{
  mkdirSync(join(cwd,'scripts'),{recursive:true});
  mkdirSync(join(root,'pw'));
  writeFileSync(env.PLAYWRIGHT_MODULE,'');
  for(const name of [script,'scripts/qaRun.mjs','scripts/qaReceipt.mjs','scripts/qaImpact.mjs'])
    cpSync(name,join(cwd,name));
  write('scripts/qaReceiptTest.mjs','// fixture only');
  write('scripts/qaImpactTest.mjs','// fixture only');
  write('scripts/qaPlan.mjs',`export const plan=[['build','node','build.mjs'],['probe','node','probe.mjs']];`);
  write('build.mjs',`import fs from 'node:fs';fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','built');`);
  write('probe.mjs',`import fs from 'node:fs';
    if(fs.existsSync('fail'))throw Error('AssertionError');
    if(fs.existsSync('pause')){fs.writeFileSync('pid',String(process.pid));setTimeout(()=>{},30000)}`);
  write('.gitignore','dist/\npause\npid\nfail\nnode_modules/\n');
  git('init','-q');
  git('add','.');
  git('commit','-qm','initial fixture');
  git('worktree','add','-q','--detach',other);
  assert.match(run(),/2\/2 passed · 0 reused/);
  run(['--verify']);
  assert.match(run(),/2 reused/);
  write('fail','');
  assert.match(run(['--fresh','--only=probe'],1),/probe \(assertion\)/);
  run(['--verify'],1);
  rmSync(join(cwd,'fail'));
  assert.match(run(['--retry-failed']),/1 reused/);
  write('pause','');
  active=spawn('bash',[script,'--fresh'],{cwd,env,detached:true,stdio:'ignore'});
  const exited=once(active,'exit');
  for(let n=0;n<150&&!existsSync(join(cwd,'pid'));n++)await delay(100);
  assert.ok(existsSync(join(cwd,'pid')));
  assert.match(run([],1),/already running/);
  assert.match(run([],0,{cwd:other}),/0 reused/);
  process.kill(-active.pid,'SIGKILL');
  await exited;
  active=null;
  rmSync(join(cwd,'pause'));
  run(['--verify'],1);
  assert.match(run(['--resume']),/1 reused/);
  write('dist/index.html','modified');
  run(['--verify'],1);
  assert.match(run(),/1 reused/); // rebuilt identical output
  assert.match(run([],0,{env:{...env,START_YEAR:'1999'}}),/0 reused/);
  assert.match(run(),/0 reused/);
  assert.match(run(),/2 reused/);
  mkdirSync(join(cwd,'node_modules'));
  write('node_modules/dependency.js','changed');
  assert.match(run(),/0 reused/);
  write('data.json','{}');
  git('add','data.json');
  git('commit','-qm','change data');
  assert.match(run(),/0 reused/);
  write('probe.mjs','// changed');
  run(['--verify'],1);
  git('commit','-qam','change test dependency');
  run(['--verify'],1);
  assert.match(run(),/0 reused/);
  run(['--only=probe']);
  run(['--verify'],1);
  assert.match(run(['--only=probe','--deploy'],1),/requires the full gate/);
  // A plan-only reduction may carry exact unchanged receipts across one commit.
  const two=`export const plan=[['build','node','build.mjs'],['probe','node','probe.mjs']];`;
  const three=`export const plan=[['build','node','build.mjs'],['probe','node','probe.mjs'],['retired','node','probe.mjs']];`;
  write('scripts/qaPlan.mjs',three);
  git('commit','-qam','expand fixture plan');
  assert.match(run(),/3\/3 passed · 0 reused/);
  write('scripts/qaPlan.mjs',two);
  git('commit','-qam','retire only optional gate');
  run(['--verify'],1); // cannot deploy a stale receipt directly
  assert.match(run(),/2\/2 passed · 2 reused/);
  run(['--verify']);
  // Replacing a retired gate with a new, shorter check may reuse only shared checks.
  const four=three.replace("['retired','node','probe.mjs']", "['retired','node','probe.mjs'],['long','node','probe.mjs']");
  write('scripts/qaPlan.mjs',four);
  git('commit','-qam','expand fixture plan for replacement');
  assert.match(run(),/4\/4 passed · 0 reused/);
  const replacement=three.replace("'retired'","'short-compat'");
  write('scripts/qaPlan.mjs',replacement);
  git('commit','-qam','replace two retired gates by shorter compatibility check');
  const shortened=run();
  assert.match(shortened,/3\/3 passed · 2 reused/);
  assert.match(shortened,/\[3\/3\] short-compat/);
  run(['--verify']);
  // The standalone launcher script correction invalidates only its own gate.
  const launcherOld=`export const plan=[['build','node','build.mjs'],['probe','node','probe.mjs'],['clubLauncherBrowser','node','scripts/clubLauncherBrowser.mjs'],['retired','node','probe.mjs']];`;
  write('scripts/clubLauncherBrowser.mjs','// original launcher');
  write('scripts/qaPlan.mjs',launcherOld);
  git('add','.');git('commit','-qm','fixture launcher gate and optional gate');
  assert.match(run(),/4\/4 passed · 0 reused/);
  write('scripts/clubLauncherBrowser.mjs','// corrected launcher');
  write('scripts/qaPlan.mjs',launcherOld.replace(",['retired','node','probe.mjs']",''));
  git('commit','-qam','policy reduction and isolated launcher test correction');
  const launcherFixed=run();
  assert.match(launcherFixed,/3\/3 passed · 2 reused/);
  assert.match(launcherFixed,/\[3\/3\] clubLauncherBrowser/);
  run(['--verify']);
  // An independent CI-only audit fix after a failed Pages build keeps a
  // completed full local receipt only when exact app bytes and all local
  // commands/configuration match, including a main ref advanced to that SHA.
  write('scripts/qaPlan.mjs',two);
  write('scripts/auditInputs.mjs','// original CI-only audit');
  git('add','.');git('commit','-qm','CI audit fixture');
  assert.match(run(['--full']),/2\/2 passed · 0 reused/);
  git('update-ref','refs/remotes/origin/main','HEAD');
  write('scripts/auditInputs.mjs','// explicit retrospective audit horizon');
  git('commit','-qam','CI-only audit correction after failed Pages push');
  assert.match(run(['--full']),/2\/2 passed · 2 reused/);
  run(['--verify','--full']);
  const auditPlan=`export const plan=[['build','node','build.mjs'],['audit','node','scripts/auditInputs.mjs']];`;
  write('scripts/qaPlan.mjs',auditPlan);git('commit','-qam','audit now covered by local registry');
  assert.match(run(['--full']),/2\/2 passed · 0 reused/);
  write('scripts/auditInputs.mjs','// local gate changed');git('commit','-qam','local audit correction');
  assert.match(run(['--full']),/2\/2 passed · 0 reused/);
  write('scripts/qaPlan.mjs',two);git('commit','-qam','restore original fixture plan');
  // The host can resume an isolated clubBrowser assertion correction without
  // replaying unaffected successful checks or ever reusing the corrected test.
  const clubPlan=`export const plan=[['build','node','build.mjs'],['probe','node','probe.mjs'],['clubBrowser','node','scripts/clubBrowser.mjs']];`;
  write('scripts/clubBrowser.mjs',"throw Error('AssertionError');");
  write('scripts/qaPlan.mjs',clubPlan);
  git('add','.');git('commit','-qm','fixture club browser failure');
  assert.match(run([],1),/clubBrowser \(assertion\)/);
  write('scripts/clubBrowser.mjs','// explicitly select requested cup');
  git('commit','-qam','correct failing club browser selection');
  const clubFixed=run();
  assert.match(clubFixed,/3\/3 passed · 2 reused/);
  assert.match(clubFixed,/\[3\/3\] clubBrowser/);
  run(['--verify']);
  write('scripts/clubBrowser.mjs','// corrected a second time');
  git('commit','-qam','correct previously passing club browser test');
  assert.match(run(),/3\/3 passed · 2 reused/);
  run(['--verify']);
  // A shared standalone test correction reruns both modes; unchanged scope and
  // matching artefact still permit unrelated checks to transfer.
  const sharedPlan=`export const plan=[['build','node','build.mjs'],['probe','node','probe.mjs'],['combinedCalendarBrowser','node','scripts/combinedCalendarBrowser.mjs'],['combined-full','node','scripts/combinedCalendarBrowser.mjs','--full-scope']];`;
  write('scripts/combinedCalendarBrowser.mjs','// original calendar checks');
  write('scripts/qaPlan.mjs',sharedPlan);
  git('add','.');git('commit','-qm','fixture shared calendar gates');
  assert.match(run(),/4\/4 passed · 0 reused/);
  write('scripts/combinedCalendarBrowser.mjs','// corrected catalogue check');
  git('commit','-qam','correct shared calendar test only');
  const calendarFixed=run();
  assert.match(calendarFixed,/4\/4 passed · 2 reused/);
  assert.match(calendarFixed,/\[3\/4\] combinedCalendarBrowser/);
  assert.match(calendarFixed,/\[4\/4\] combined-full/);
  run(['--verify']);
  // Removing a gate AND changing game data must never transfer receipts.
  write('scripts/qaPlan.mjs',three);
  git('commit','-qam','reduce shared fixture plan and introduce a new gate');
  assert.match(run(),/3\/3 passed · 2 reused/);
  write('scripts/qaPlan.mjs',two);
  write('data.json','{"changed":true}');
  git('commit','-qam','retire gate and change game data');
  assert.match(run(),/2\/2 passed · 0 reused/);
  // A removed gate cannot mask a changed command for any retained gate.
  write('scripts/qaPlan.mjs',three);
  git('commit','-qam','expand fixture plan again');
  assert.match(run(),/3\/3 passed · 0 reused/);
  write('scripts/qaPlan.mjs',two.replace("'probe.mjs']","'probe.mjs','changed']"));
  git('commit','-qam','retire gate and change retained test command');
  assert.match(run(),/2\/2 passed · 0 reused/);
  write('scripts/qaPlan.mjs',`export const plan=[['build','node','build.mjs'],['blocked','node','blocked.mjs'],['later','node','probe.mjs']];`);
  write('blocked.mjs',`throw Error('listen EPERM: operation not permitted 127.0.0.1');`);
  git('add','.');
  git('commit','-qm','simulate denied localhost');
  const blocked=run([],1);
  assert.match(blocked,/Localhost permission denied/);
  assert.match(blocked,/1\/3 passed.*1 unchecked/);
  assert.doesNotMatch(blocked,/\[3\/3\] later/);
  run(['--verify'],1);
  // Exercise the real scoped runner with the actual registry IDs but cheap
  // commands. The published baseline is a local ref in this disposable repo.
  const real=await import('./qaPlan.mjs');
  const cheap=real.plan.map(([id])=>[id,'node',id==='build'?'build.mjs':id==='club-domestic-caf'?'blocked.mjs':'probe.mjs']);
  write('scripts/qaPlan.mjs','export const plan='+JSON.stringify(cheap)+';');
  write('blocked.mjs',`import fs from 'node:fs';if(fs.existsSync('fail'))throw Error('AssertionError');`);
  write('package.json',JSON.stringify({version:'1.5.2'}));
  git('add','.');git('commit','-qm','scoped baseline');
  git('update-ref','refs/remotes/origin/main','HEAD');
  write('STATUS.md','documentation patch');git('add','.');git('commit','-qm','scoped patch');
  const coreCount=coreChecks.length,fullCount=real.plan.length;
  assert.ok(run().includes(`impact (${coreCount}/${fullCount} gates)`));
  run(['--verify']);
  run(['--full','--verify'],1);
  write('fail','');
  assert.match(run(['--only=club-domestic-caf'],1),/club-domestic-caf \(assertion\)/);
  rmSync(join(cwd,'fail'));
  const expanded=run();
  assert.match(expanded,/Known out-of-scope failure requires full QA: club-domestic-caf/);
  assert.ok(expanded.includes(`${fullCount}/${fullCount} passed`));
  run(['--full','--verify']);
  git('update-ref','refs/remotes/origin/main','HEAD');
  run(['--verify'],1); // old baseline identity cannot authorize a different one
  // Cross-candidate reuse: the same audited source-only commands and all
  // simulation inputs survive a UI/artwork patch, but the build and every
  // non-audited gate must run on the new artifact. No previous release receipt
  // can directly authorize deployment, even when its source evidence transfers.
  const depPlan=cheap.map(row=>['fixture-replay','qa-ports'].includes(row[0])?real.plan.find(r=>r[0]===row[0]):row);
  write('scripts/qaPlan.mjs','export const plan='+JSON.stringify(depPlan)+';');
  mkdirSync(join(cwd,'src/club'),{recursive:true});
  mkdirSync(join(cwd,'src/engine'),{recursive:true});
  mkdirSync(join(cwd,'club-data/c0-18/crests'),{recursive:true});
  write('src/club/Competition.tsx','old UI');
  write('src/club/release.json',JSON.stringify({version:'c0-18',sha256:{crests:'old','2026-01-01':'same'}}));
  write('src/engine/model.ts','unchanged engine');
  write('club-data/c0-18/crests/logo.png','old crest');
  write('scripts/clubFixtureReplay.mjs','// source fixture');
  write('scripts/qaPortTest.mjs','// isolated port fixture');
  write('build.mjs',`import fs from 'node:fs';fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',fs.readFileSync('src/club/Competition.tsx'));`);
  git('add','.');git('commit','-qm','dependency reuse baseline');
  git('update-ref','refs/remotes/origin/main','HEAD');
  write('STATUS.md','previous patch');git('commit','-qam','previous verified source patch');
  assert.ok(run().includes(`${coreCount}/${coreCount} passed · 0 reused`));
  write('src/club/Competition.tsx','new UI');
  write('src/club/release.json',JSON.stringify({version:'c0-18',sha256:{crests:'new','2026-01-01':'same'}}));
  write('club-data/c0-18/crests/logo.png','new crest');
  git('commit','-qam','presentation and crest-only patch');
  run(['--verify'],1);
  const reusedSource=run();
  assert.match(reusedSource,/passed · \d+\/\d+ passed · 2 reused/);
  assert.match(reusedSource,/\[1\/\d+\] build/);
  assert.match(reusedSource,/\] public-package/);
  assert.match(reusedSource,/\] clubUiBrowser/);
  assert.doesNotMatch(reusedSource,/\] (?:fixture-replay|qa-ports)\n/);
  run(['--verify']);
  // A receipt implementation-only commit with identical artifact/plan can
  // preserve a full exact pass; unrelated test/application edits cannot.
  const policyFile=readFileSync(join(cwd,'scripts/qaReceipt.mjs'),'utf8');
  write('scripts/qaReceipt.mjs',policyFile+'\n// receipt policy-only comment\n');
  git('commit','-qam','receipt policy only');
  const policyRun=run();
  const counts=policyRun.match(/passed · (\d+)\/\d+ passed · (\d+) reused/);
  assert.ok(counts);assert.equal(counts[1],counts[2],policyRun);
  run(['--verify']);
  // The exact current receipt can resume normally. Changing an engine input,
  // a roster manifest digest, or a test itself invalidates cross-tree reuse.
  write('src/engine/model.ts','changed engine');git('commit','-qam','engine change');
  assert.ok(run().includes(`${fullCount}/${fullCount} passed · 0 reused`));
  // A new baseline returns scope to impact for the following checks.
  git('update-ref','refs/remotes/origin/main','HEAD');
  write('STATUS.md','new published baseline');git('commit','-qam','next patch');
  assert.ok(run().includes(`${coreCount}/${coreCount} passed · 0 reused`));
  write('src/club/release.json',JSON.stringify({version:'c0-18',sha256:{crests:'new','2026-01-01':'changed'}}));
  git('commit','-qam','non-artwork manifest change');
  assert.ok(run().includes(`${fullCount}/${fullCount} passed · 0 reused`));
  git('update-ref','refs/remotes/origin/main','HEAD');
  write('STATUS.md','fresh baseline');git('commit','-qam','new verified patch');
  assert.ok(run().includes(`${coreCount}/${coreCount} passed · 0 reused`));
  write('scripts/clubFixtureReplay.mjs','// changed fixture');git('commit','-qam','changed source assertion');
  assert.ok(run().includes(`${coreCount}/${coreCount} passed · 0 reused`));
  // A test-only correction inside the npm international gate transfers
  // already passing partial evidence only on a byte-identical artifact.
  git('update-ref','-d','refs/remotes/origin/main');
  write('package.json',JSON.stringify({version:'1.6.1',scripts:{'test:international:browser':'node scripts/drawChoiceBrowser.mjs'}}));
  write('scripts/qaPlan.mjs',`export const plan=[['build','node','build.mjs'],['probe','node','probe.mjs'],['international-browser','npm','run','test:international:browser']];`);
  write('scripts/drawChoiceBrowser.mjs',"throw Error('AssertionError');");
  git('add','.');git('commit','-qm','partial international gate fixture');
  assert.match(run(['--only=probe,international-browser'],1),/international-browser \(assertion\)/);
  write('scripts/drawChoiceBrowser.mjs','// corrected isolated browser assertion');
  git('commit','-qam','correct test-only international draw assertion');
  const internationalFixed=run(['--full']);
  assert.match(internationalFixed,/3\/3 passed · 2 reused/);
  assert.match(internationalFixed,/\[3\/3\] international-browser/);
  run(['--verify','--full']);
  // Even a previously successful international gate cannot be carried over
  // once its owned test script changes.
  write('scripts/drawChoiceBrowser.mjs',"throw Error('AssertionError: deliberate');");
  git('commit','-qam','change passing browser test');
  assert.match(run(['--full'],1),/2\/3 passed · 2 reused/);
  run(['--verify','--full'],1);
  // A legacy-upgrade CI-only test repair can retain a complete local
  // receipt, even after the verified parent has been pushed to main.
  write('package.json',JSON.stringify({version:'1.6.1',scripts:{'test:upgrade':'node scripts/nationalUpgrade.mjs'}}));
  write('scripts/qaPlan.mjs',two);
  mkdirSync(join(cwd,'.github/workflows'),{recursive:true});
  write('.github/workflows/deploy.yml','steps:\n - run: npm run test:upgrade -- legacy\n');
  write('scripts/nationalUpgrade.mjs','// legacy upgrade previous assertion');
  git('add','.');git('commit','-qm','legacy upgrade CI fixture');
  assert.match(run(['--full']),/2\/2 passed · 0 reused/);
  git('update-ref','refs/remotes/origin/main','HEAD');
  write('scripts/nationalUpgrade.mjs','// corrected CI-only historical draw expectation');
  git('commit','-qam','CI-only legacy upgrade correction');
  assert.match(run(['--full']),/2\/2 passed · 2 reused/);
  run(['--verify','--full']);
  // If the upgrade test is also part of the local registry, rerun all.
  write('scripts/qaPlan.mjs',`export const plan=[['build','node','build.mjs'],['upgrade','npm','run','test:upgrade']];`);
  git('commit','-qam','upgrade now local');
  assert.match(run(['--full']),/2\/2 passed · 0 reused/);
  write('scripts/nationalUpgrade.mjs','// changed locally registered upgrade');
  git('commit','-qam','upgrade local correction');
  assert.match(run(['--full']),/2\/2 passed · 0 reused/);
  // A QA-orchestration-only child changes no actual gate inputs. Keep valid
  // passes from a completed failing full run, never the failed gate itself.
  write('scripts/qaPlan.mjs',two);
  write('probe.mjs',"import fs from 'node:fs';if(fs.existsSync('fail'))throw Error('AssertionError');");
  git('commit','-qam','orchestration resume fixture');
  write('fail','');assert.match(run(['--full','--fresh'],1),/1\/2 passed.*probe \(assertion\)/);
  rmSync(join(cwd,'fail'));
  const runner=readFileSync(join(cwd,'scripts/qaRun.mjs'),'utf8');
  write('scripts/qaRun.mjs',runner+'\n// orchestration only');git('commit','-qam','runner-only improvement');
  assert.match(run(['--full']),/2\/2 passed · 1 reused/);
  run(['--full','--verify']);
  // Main may advance to the already fully tested parent before the QA-only
  // child is released, without changing host, gate commands or application.
  git('update-ref','refs/remotes/origin/main','HEAD');
  write('scripts/qaRun.mjs',runner+'\n// next runner-only improvement');git('commit','-qam','next QA-only child');
  assert.match(run(['--full']),/2\/2 passed · 2 reused/);
  run(['--full','--verify']);
  console.log('PASS dependency reuse across rebuilt artifacts, and rejection of changed engine, manifest, and test inputs');
  console.log('PASS actual scoped runner, known failure escalation, full verification and baseline invalidation');
  console.log('PASS worktree locking, interruption, retry, rebuild, policy-only reuse, invalidation, permission stop and deployment guards');
}finally{
  if(active?.exitCode===null)process.kill(-active.pid,'SIGKILL');
  rmSync(root,{recursive:true,force:true});
}
