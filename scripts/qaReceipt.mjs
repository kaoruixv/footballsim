// A receipt belongs to an exact checkout, toolchain, settings and dist tree.
// No previous-generation summaries (without an identity/artifact hash) count.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,statSync,existsSync,copyFileSync,realpathSync,renameSync,readlinkSync} from 'node:fs';
import {join,resolve,dirname,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import {hostname} from 'node:os';
import {plan} from './qaPlan.mjs';
import {checkoutImpact,releaseGates} from './qaImpact.mjs';

const sha=value=>createHash('sha256').update(value).digest('hex');
const fileHash=path=>existsSync(path)?sha(readFileSync(path)):null;
export function treeHash(root,modules=false){
  if(!existsSync(root)||!statSync(root).isDirectory())return null;
  const hash=createHash('sha256');
  const active=new Set();
  function visit(dir,prefix=''){
    const actual=realpathSync(dir);
    if(active.has(actual))throw Error('Cyclic dependency directory: '+dir);
    active.add(actual);
    for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      if(modules&&!prefix&&entry.name.startsWith('.vite'))continue;
      const path=join(dir,entry.name),relative=prefix+entry.name;
      if(entry.isDirectory())visit(path,relative+'/');
      else if(entry.isFile())hash.update(JSON.stringify([relative,fileHash(path)])+'\n');
      else if(modules&&entry.isSymbolicLink()){
        const target=statSync(path);
        if(target.isDirectory()){
          hash.update(JSON.stringify([relative,readlinkSync(path),'directory'])+'\n');
          visit(path,relative+'/');
        }else if(target.isFile())hash.update(JSON.stringify([relative,readlinkSync(path),fileHash(path)]));
        else throw Error('Unsupported dependency link: '+path);
      }
      else throw Error('Unsupported artifact entry: '+path);
    }
    active.delete(actual);
  }
  visit(root);
  return hash.digest('hex');
}
function executable(path){
  const actual=realpathSync(path),s=statSync(actual);
  return {actual,size:s.size,mtime:s.mtimeMs,sha:fileHash(actual)};
}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
export function identity(){
  if(git('status','--porcelain'))throw Error('QA requires a clean worktree');
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>
    /^(VITE_|FOOTBALLSIM_QA_CACHE_DIR$|npm_config_|PLAYWRIGHT_|CHROME_|NODE_|TZ$|LANG$|LC_|CI$|CHECK_PERFORMANCE$|ALL_SEEDS$|SEED$|THROUGH$|START_YEAR$|END_YEAR$|SHARD(S)?$|QUAL_ONLY$|MATCH_MODEL$|BASELINE_DIST$|BENCH_ROOT$|.*_QA_PORT$)/i.test(k)
  ).sort().map(([k,v])=>[k,sha(v)]));
  const playwright=realpathSync(process.env.PLAYWRIGHT_MODULE);
  const chrome=realpathSync(process.env.CHROME_BIN);
  const packageRoot=dirname(playwright);
  return {schema:2,candidate:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),
    cwd:realpathSync('.'),host:hostname(),platform:process.platform,arch:process.arch,
    node:process.version,nodeBinary:executable(process.execPath),npm:execFileSync('npm',['--version'],{encoding:'utf8'}).trim(),
    lock:fileHash('package-lock.json'),modules:treeHash('node_modules',true),
    playwright:executable(playwright),playwrightPackage:existsSync(join(packageRoot,'package.json'))?treeHash(packageRoot,true):null,
    chrome:executable(chrome),chromeBundle:fileHash(join(dirname(chrome),'../Info.plist')),
    baseline:process.env.BASELINE_DIST?treeHash(resolve(process.env.BASELINE_DIST)):null,env,
    settings:['.env','.env.local','.env.production','.env.production.local','.npmrc'].map(fileHash),plan,releaseScope:checkoutImpact()};
}
export function save(path,value){
  writeFileSync(path+'.tmp',JSON.stringify(value,null,2)+'\n');
  renameSync(path+'.tmp',path);
}
export function load(path){
  try{return JSON.parse(readFileSync(path,'utf8'))}
  catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return null;throw e}
}
export function classify(log){
  if(/AssertionError|ERR_ASSERTION/.test(log))return 'assertion';
  if(/\b(EPERM|EACCES|EADDRINUSE|ENOENT|ENOSPC|ENOMEM|EMFILE|ERR_MODULE_NOT_FOUND)\b|browserType\.launch:|executable doesn't exist/i.test(log))return 'environment';
  return 'test';
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// The runner, proof verifier and wrapper execute outside individual gates.
// These exact paths may change without altering a gate's application inputs.
// Never treat an arbitrary test/helper or package/registry change as policy.
const orchestrationPaths=new Set(['scripts/qaReceipt.mjs','scripts/qaReceiptTest.mjs',
  'scripts/qaRun.mjs','scripts/qaRunnerTest.mjs','scripts/qaParallelTest.mjs',
  'scripts/qaImpact.mjs','scripts/qaImpactTest.mjs','scripts/clubIntegratedBrowserQa.sh',
  'TESTING.md','STATUS.md']);
const changedPaths=(before,after)=>git('diff','--no-renames','--name-only','-z',before,after).split('\0').filter(Boolean);
function orchestrationOnly(previous,current){
  const before=previous?.identity,after=current?.identity;
  if(!before||!after||before.candidate===after.candidate)return false;
  const {candidate:a,tree:at,releaseScope:as,...ac}=before;
  const {candidate:b,tree:bt,releaseScope:bs,...bc}=after;
  if(!same(ac,bc)||before.schema!==2||!Array.isArray(ac.plan))return false;
  // The successful full receipt of an already-published parent can be reused
  // on its QA-only child, even if origin/main advanced to that parent.
  if(!same(as,bs)&&!(previous.mode==='full'&&previous.state==='passed'&&current.mode==='full'&&bs?.base===a))return false;
  try{
    return git('rev-parse',a+'^{tree}')===at&&git('rev-parse',b+'^{tree}')===bt&&git('rev-parse','HEAD')===b&&
      git('merge-base','--is-ancestor',a,b)===''&&changedPaths(a,b).every(path=>orchestrationPaths.has(path));
  }catch{return false;}
}

// Reviewed V3 projected-round repair ONLY. Source tests in this list either
// do not invoke the club calendar, or construct their state with no V3
// schedule pin (including specifically pinned older Elo saves). The exact
// commands, original tree and repaired tree are bound below. All V3/current
// save tests, changed test scripts, built-output/browser/package checks and
// any unreviewed dependency changes must execute on the new candidate.
const v3RepairBefore='0da5a35f967c8e5228b8738fb401a2aeb588826c';
const v3RepairAfter='29ada914e93c55f22332fc4f5c6c290eb4f28e00';
const v3RepairUnchanged=new Set([
  // Source-only data/rules/national tests and direct older/unpinned state creation.
  'qa-ports','domestic-160','domestic-inventory','r3-registry','r4-reserve-framework',
  'r5-qualification','r5-regulations','r5-rollover','r5-real-rollover','venue-replay',
  'world-cup-qualification','global-clubs','global-club-integration','continental-fifa-integration',
  'opening-fixtures','league-audit','league-engine','club-domestic-mexico-profile',
  'club-north-american-cup-continental','club-domestic-north-american-cups','club-domestic-mls',
  'club-domestic-continental','club-domestic-regional','club-afc-i5-more','club-east-depth-161',
  'club-survival-race','club-depth-west-161','club-portugal-districts-161','club-italy-eccellenza-regions-161',
  'club-italy-feeders-161','club-spain-feeders-161','club-austria-161','club-belgium-161','club-portugal-161',
  'club-france-feeders-161','club-netherlands-feeders-161','club-uefa-feeder-pools','club-uefa-i5-opening',
  'club-domestic-afc-more','club-domestic-afc','club-domestic-caf','caf-national-160','caf-july-archives-160',
  'caf-angola-cup-160','caf-morocco-cup-160','caf-nigeria-prior-160','caf-rsa-opening-160',
  'caf-tanzania-cup-160','caf-tunisia-cup-160','club-americas-161','club-domestic-nz-i5','club-domestic-uefa-july',
  'club-federations','club-european-playoffs','club-russian-cup','club-russian-pyramid','club-phase-catalogue',
  'club-federation-followup','club-association-rules','club-oberliga','club-gamma','club-scoring',
  'shared-match-dynamics','unl','concacaf-nations-league','combined-catalogue','national-calendar',
  'temporal-engine','temporal-save','temporal-club','temporal-club-effects','temporal-club-calendar',
  'temporal-club-season','temporal-readers','combined-worker-protocol','european-cup-results','uefa-linked',
  'national-season-starts','standalone-national-dates','historical-club','national-replay','reserve-catalogue',
  'elo-v8-replay-hash','elo-v9-global','elo-v10-snapshots','elo-v7-replay','elo-v6-replay',
  // The command arguments pin pre-V13 policies, not the current-policy default.
  'elo-v8-legacy-compat','elo-v8-selective-v9','elo-v9-selective-v9','elo-v11-selective-v9','elo-v12-selective-v9',
  'match-worker-protocol','match-worker-protocol-jan',
]);
const repairMemo=new Map();
export function reviewedV3RepairMatch(previous,current,name){
  if(!v3RepairUnchanged.has(name)||!previous||!current)return false;
  const {candidate:a,tree:at,releaseScope:as,...ac}=previous;
  const {candidate:b,tree:bt,releaseScope:bs,...bc}=current;
  if(a!==v3RepairBefore||!as?.base||as.base!==bs?.base||previous.schema!==2||!same(ac,bc)||
    !Array.isArray(ac.plan)||!ac.plan.some(row=>row[0]===name&&row[1]==='node'))return false;
  const key=[a,at,b,bt].join(':');
  if(!repairMemo.has(key)){
    let safe=false;
    try{
      const reviewedPlan=git('show',v3RepairBefore+':scripts/qaPlan.mjs');
      safe=git('rev-parse',a+'^{tree}')===at&&git('rev-parse',b+'^{tree}')===bt&&git('rev-parse','HEAD')===b&&
        git('merge-base','--is-ancestor',v3RepairAfter,b)===''&&
        git('show',b+':scripts/qaPlan.mjs')===reviewedPlan&&
        changedPaths(v3RepairAfter,b).every(path=>orchestrationPaths.has(path));
    }catch{}
    repairMemo.set(key,safe);
  }
  return repairMemo.get(key);
}
const completedFull=r=>r?.mode==='full'&&['passed','failed'].includes(r.state)&&typeof r.finished==='string';
// A direct policy-only reduction or isolated test-only correction may transfer
// unchanged evidence. Shared gate commands must match exactly.
const policyPaths=new Set(['scripts/qaPlan.mjs','scripts/qaReceipt.mjs',
  'scripts/qaReceiptTest.mjs','scripts/qaRunnerTest.mjs','scripts/qaNightly.mjs',
  '.github/workflows/editions.yml','scripts/clubLauncherBrowser.mjs','TESTING.md','STATUS.md']);
function policyOnlyReduction(previous,current,name){
  if(!previous||!current)return false;
  const {candidate:before,tree:oldTree,plan:oldPlan,...oldConfig}=previous;
  const {candidate:after,tree:newTree,plan:newPlan,...newConfig}=current;
  if(!same(oldConfig,newConfig)||!Array.isArray(oldPlan)||!Array.isArray(newPlan)||
     !/^[0-9a-f]{40,64}$/.test(before??''))return false;
  const unchangedPlan=same(oldPlan,newPlan);
  if(!/^[0-9a-f]{40,64}$/.test(after??'')||(!unchangedPlan&&oldPlan.length<=newPlan.length))return false;
  const names=new Set(newPlan.map(([name])=>name));
  const oldNames=new Set(oldPlan.map(([name])=>name));
  // A replacement must have a new name and be executed; a changed command
  // under an existing name blocks transfer. Preserve relative shared order.
  if(names.size!==newPlan.length||oldNames.size!==oldPlan.length||
     !same(oldPlan.filter(([name])=>names.has(name)),newPlan.filter(([name])=>oldNames.has(name))))return false;
  try{
    if(git('rev-list','--parents','-n','1',after)!==after+' '+before||git('rev-parse',before+'^{tree}')!==oldTree||
       git('rev-parse',after+'^{tree}')!==newTree||git('rev-parse','HEAD')!==after)return false;
    const changed=git('diff','--no-renames','--name-only','-z',before,after).split('\0').filter(Boolean);
    // Explicit isolated test corrections only. Every invocation of the changed
    // standalone script must rerun; all other commands and app output stay exact.
    if(unchangedPlan){
      // A receipt-policy implementation update cannot change any gate's
      // command or application bytes. Preserve exact-artifact evidence while
      // the wrapper reruns the policy regressions on every invocation.
      const receiptPolicy=new Set(['scripts/qaReceipt.mjs','scripts/qaReceiptTest.mjs','scripts/qaRunnerTest.mjs','TESTING.md','STATUS.md']);
      if(changed.includes('scripts/qaReceipt.mjs')&&changed.every(path=>receiptPolicy.has(path)))return true;
      const isolated=[
        ['scripts/combinedCalendarBrowser.mjs',[
          ['combinedCalendarBrowser','node','scripts/combinedCalendarBrowser.mjs'],
          ['combined-full','node','scripts/combinedCalendarBrowser.mjs','--full-scope']]],
        ['scripts/clubBrowser.mjs',[['clubBrowser','node','scripts/clubBrowser.mjs']]],
        ['scripts/drawChoiceBrowser.mjs',[['international-browser','npm','run','test:international:browser']]]
      ];
      return isolated.some(([test,affected])=>{
        const allowed=new Set([test,'scripts/qaReceipt.mjs','scripts/qaRunnerTest.mjs','STATUS.md']);
        // This standalone browser script is executed inside the npm gate.
        // Prove the package/registry mapping before preserving unrelated
        // exact-artifact evidence; never transfer the corrected gate itself.
        if(test==='scripts/drawChoiceBrowser.mjs'&&changed.includes(test)){
          const scripts=JSON.parse(git('show',after+':package.json')).scripts??{};
          const references=Object.entries(scripts).filter(([,cmd])=>cmd.includes(test));
          const target='test:international:browser';
          if(references.length!==1||references[0][0]!==target||
             !scripts[target].split(' && ').includes('node '+test)||
             Object.entries(scripts).some(([key,cmd])=>key!==target&&cmd.includes(target))||
             newPlan.some(row=>row[0]!=='international-browser'&&row.some(arg=>arg===target||arg===test)))return false;
        }
        return changed.includes(test)&&changed.every(path=>allowed.has(path))&&
          affected.every(gate=>newPlan.some(row=>same(row,gate)))&&!affected.some(([id])=>id===name);
      });
    }
    if(!changed.includes('scripts/qaPlan.mjs')||!changed.every(path=>policyPaths.has(path)))return false;
    // This standalone test is referenced only by its own gate. Its correction
    // must invalidate that gate even if a previous run claimed a pass.
    if(changed.includes('scripts/clubLauncherBrowser.mjs')){
      const launcher=['clubLauncherBrowser','node','scripts/clubLauncherBrowser.mjs'];
      if(name===launcher[0]||!oldPlan.some(gate=>same(gate,launcher))||!newPlan.some(gate=>same(gate,launcher)))return false;
    }
    return true;
  }catch{return false;}
}

// A full local receipt can survive an isolated CI-only audit or legacy-upgrade test fix
// after its exact candidate was pushed to main but Pages failed. The complete
// local command registry and all app/test inputs for that registry are still
// identical; CI will independently execute the corrected audit on the new SHA.
// This is not cross-artifact or partial-scope reuse.
function ciOnlyFullCorrection(previous,current){
  if(previous?.mode!=='full'||previous.state!=='passed'||current.mode!=='full')return false;
  const {candidate:before,tree:oldTree,releaseScope:oldScope,...oldConfig}=previous.identity??{};
  const {candidate:after,tree:newTree,releaseScope:newScope,...newConfig}=current.identity??{};
  if(!same(oldConfig,newConfig)||!Array.isArray(oldConfig.plan)||
     !/^[0-9a-f]{40}$/.test(before??'')||!/^[0-9a-f]{40}$/.test(after??''))return false;
  // A failed publish's head may now be origin/main. Never allow an unrelated
  // baseline change; a still-unmoved baseline is equally safe for full QA.
  if(!same(oldScope,newScope)&&newScope?.base!==before)return false;
  try{
    if(git('rev-list','--parents','-n','1',after)!==after+' '+before||
       git('rev-parse',before+'^{tree}')!==oldTree||git('rev-parse',after+'^{tree}')!==newTree||
       git('rev-parse','HEAD')!==after)return false;
    const changed=git('diff','--no-renames','--name-only','-z',before,after).split('\0').filter(Boolean);
    const common=['scripts/qaReceipt.mjs','scripts/qaRunnerTest.mjs','TESTING.md','STATUS.md'];
    const cases=[['scripts/auditInputs.mjs','test:editions'],['scripts/nationalUpgrade.mjs','test:upgrade']];
    return cases.some(([test,npmTask])=>{
      const allowed=new Set([test,...common]);
      if(!changed.includes(test)||!changed.every(path=>allowed.has(path))||
         oldConfig.plan.some(row=>row.some(arg=>typeof arg==='string'&&(arg.includes(test.split('/').at(-1))||arg.includes(npmTask)))))return false;
      if(test==='scripts/nationalUpgrade.mjs'){
        // Confirm the CI-only command remains registered in the unchanged
        // package/workflow; no local gate or other npm script may invoke it.
        const scripts=JSON.parse(git('show',after+':package.json')).scripts??{};
        if(scripts[npmTask]!=='node '+test||
           Object.entries(scripts).some(([key,cmd])=>key!==npmTask&&(cmd.includes(test)||cmd.includes(npmTask)))||
           !git('show',after+':.github/workflows/deploy.yml').includes('npm run test:upgrade --'))return false;
      }
      return true;
    });
  }catch{return false;}
}

// Audited source-only gates. These load checked-in simulation/fixture/save
// inputs through Vite SSR (or isolated Vite port fixtures), never the built UI
// or artwork. A change to ANY tracked path outside the narrow exclusions below
// invalidates these gates, including their scripts, imports, config and data.
// This is intentionally a conservative complement manifest, not a guess based
// on filenames of changed engine modules or on the release impact groups.
const sourceOnlyGates=new Map([
  ['qa-ports',['node','scripts/qaPortTest.mjs']],
  ['fixture-replay',['node','scripts/clubFixtureReplay.mjs']],
  ['club-150-integration',['node','scripts/club150Integration.mjs']],
  ['club-scoring-saves',['node','scripts/clubScoringSaves.mjs']],
  ['club-lightweight',['node','scripts/clubLightweight.mjs']],
  ['combined-feature-policies',['node','scripts/combinedFeaturePolicies.mjs']],
  ['season-recovery',['node','scripts/seasonRecovery.mjs']],
  ['combined-catalogue',['node','scripts/combinedFullCatalogue.mjs']],
  ['national-shared-session',['node','scripts/combinedNationalSession.mjs']],
  ['combined-worker-protocol',['node','scripts/combinedWorkerProtocol.mjs']],
  ['historical-club',['node','scripts/allHistoricalClubFixtures.mjs']],
  ['historical-national',['node','scripts/strictHistoricalFixtures.mjs']],
  ['elo-v8-replay-hash',['node','scripts/clubEloLegacyHash.mjs']],
  ['elo-v8-legacy-compat',['node','scripts/clubAdvance.mjs','half-year-v8','2028-07-01','selective','19','selective-v4']],
  ['elo-v9-selective-v9',['node','scripts/clubAdvance.mjs','half-year-v9','2030-07-01','selective','19']],
]);
// Only reviewed non-inputs of the above gates. In particular do not exclude
// all UI, all JSON, a whole scripts directory, or the database manifest itself.
const sourceOnlyExcluded=new Set([
  'STATUS.md','TESTING.md','PERFORMANCE.md',
  'scripts/qaReceipt.mjs','scripts/qaReceiptTest.mjs','scripts/qaRunnerTest.mjs',
  'scripts/clubArtwork.mjs','scripts/clubCrestRendering.mjs','scripts/releaseCheck.mjs',
  'scripts/clubTableInsights.mjs','scripts/clubUiBrowser.mjs',
  'src/club/Competition.tsx','src/club/clubShell.css','src/club/selection.css',
  'src/club/profiles/EntityDetails.tsx','src/club/profiles/context.tsx','src/club/tableInsights.ts',
  'src/data/clubCrestAliases.json','src/data/competitionArtworkPending.json','src/data/competitionLogos.json',
  'public/THIRD-PARTY-NOTICES.txt',
]);
const artworkOnlyPath=path=>/^(?:club-data\/[^/]+\/crests\/|public\/competition-logos\/|research\/artwork152\/)/.test(path);
const dependencyDiffCache=new Map();
function unchangedSourceInputs(before,after){
  const key=before+':'+after;
  if(dependencyDiffCache.has(key))return dependencyDiffCache.get(key);
  const changed=git('diff','--no-renames','--name-only','-z',before,after).split('\0').filter(Boolean);
  const manifest='src/club/release.json';
  let valid=changed.every(path=>sourceOnlyExcluded.has(path)||artworkOnlyPath(path)||path===manifest);
  if(valid&&changed.includes(manifest)){
    const normalized=commit=>{
      const value=JSON.parse(git('show',commit+':'+manifest));
      // ClubDatabase consumes the version and snapshot/legacy data, not the
      // crest aggregate. Only that one field may differ in a source-only gate.
      if(!value.sha256||typeof value.sha256.crests!=='string')throw Error('Missing crest digest');
      delete value.sha256.crests;
      return value;
    };
    valid=same(normalized(before),normalized(after));
  }
  dependencyDiffCache.set(key,valid);
  return valid;
}
export function sourceDependencyMatch(previous,current,name){
  const command=sourceOnlyGates.get(name);
  if(!command||!previous||!current)return false;
  const {candidate:before,tree:oldTree,releaseScope:oldScope,...oldConfig}=previous;
  const {candidate:after,tree:newTree,releaseScope:newScope,...newConfig}=current;
  // The toolchain, environment, cwd, module tree, package lock and complete
  // command registry must still be identical. Scope changes may add gates;
  // no new gate has evidence unless its own authoritative source passed.
  if(before===after||!same(oldConfig,newConfig)||previous.schema!==2||
     !Array.isArray(previous.plan)||!previous.plan.some(row=>same(row,[name,...command]))||
     !/^[0-9a-f]{40,64}$/.test(before??'')||!/^([0-9a-f]{40}|[0-9a-f]{64})$/.test(after??''))return false;
  // This optimization is for a patch iteration against the same published
  // baseline. Never transfer through a different baseline or a full fallback.
  if(oldScope?.mode!=='impact'||newScope?.mode!=='impact'||!oldScope.base||oldScope.base!==newScope.base||
     !Array.isArray(oldScope.checks)||!oldScope.checks.includes(name)||!Array.isArray(newScope.checks)||!newScope.checks.includes(name))return false;
  try{
    return git('rev-parse',before+'^{tree}')===oldTree&&git('rev-parse',after+'^{tree}')===newTree&&
      git('rev-parse','HEAD')===after&&unchangedSourceInputs(before,after);
  }catch{return false;}
}

export function result(dir,name,status,extra={}){
  return {status,log:name+'.log',sha256:fileHash(join(dir,name+'.log')),...extra};
}
function valid(dir,name,check){
  return check?.status==='pass'&&check.exit===0&&check.log===name+'.log'&&
    !!check.sha256&&check.sha256===fileHash(join(dir,check.log));
}
function validDependencyEvidence(dir,current,name,check){
  const proof=check?.dependencyReuse;
  if(!proof)return true;
  if(!/^browser-[a-zA-Z0-9]+$/.test(proof.source??''))return false;
  const origin=join(dirname(dir),proof.source),prior=load(join(origin,'receipt.json'));
  const original=prior?.checks?.[name];
  if(prior?.artifact!==proof.artifact||prior?.identity?.candidate!==proof.candidate||
    !valid(origin,name,original)||original.sha256!==check.sha256)return false;
  if(proof.kind==='reviewed-v3-round-repair')return completedFull(prior)&&!original.dependencyReuse&&
    reviewedV3RepairMatch(prior.identity,current,name);
  return !proof.kind&&prior.state==='passed'&&prior.mode==='impact'&&sourceDependencyMatch(prior.identity,current,name);
}
// One authoritative pointer per check. Never scan past a failure or interruption.
export function reuse(dir,receipt,name,source){
  if(!plan.some(([id])=>id===name))throw Error('Unknown check');
  if(!receipt.artifact||!/^browser-[a-zA-Z0-9]+$/.test(source??''))return null;
  const prior=join(dirname(dir),source);
  const previous=load(join(prior,'receipt.json'));
  const check=previous?.checks?.[name];
  if(!previous?.artifact||previous.state==='invalid'||!valid(prior,name,check))return null;
  const exact=previous.artifact===receipt.artifact&&
    (same(previous.identity,receipt.identity)||policyOnlyReduction(previous.identity,receipt.identity,name)||ciOnlyFullCorrection(previous,receipt)||orchestrationOnly(previous,receipt));
  // Cross-artifact reuse is only possible after a successful new build and
  // only from a completed release-scope receipt. Build/package/UI/browser
  // evidence never enters this branch. The current receipt remains exact.
  const dependencies=!exact&&receipt.mode==='impact'&&previous.state==='passed'&&previous.mode==='impact'&&
    valid(dir,'build',receipt.checks?.build)&&sourceDependencyMatch(previous.identity,receipt.identity,name);
  const reviewed=!exact&&receipt.mode==='full'&&completedFull(previous)&&!check.dependencyReuse&&
    valid(dir,'build',receipt.checks?.build)&&reviewedV3RepairMatch(previous.identity,receipt.identity,name);
  if(!exact&&!dependencies&&!reviewed)return null;
  const proof=dependencies||reviewed?{dependencyReuse:{source,candidate:previous.identity.candidate,artifact:previous.artifact,
    ...(reviewed?{kind:'reviewed-v3-round-repair'}:{})}}:{};
  const transferred={...check,reusedFrom:source,...proof};
  if(!validDependencyEvidence(dir,receipt.identity,name,transferred))return null;
  copyFileSync(join(prior,check.log),join(dir,check.log));
  return transferred;
}
// A smaller scope must not hide a known failure/interruption on this exact
// candidate. The last pointer is authoritative even when a fresh run is requested.
export function outsideFailures(dir,index,current,required){
  const selected=new Set(required.map(([id])=>id));
  return plan.filter(([name])=>{
    if(selected.has(name))return false;
    const source=index?.sources?.[name];
    if(!/^browser-[a-zA-Z0-9]+$/.test(source??''))return false;
    const priorDir=join(dirname(dir),source),prior=load(join(priorDir,'receipt.json'));
    return prior?.identity?.candidate===current.candidate&&prior?.identity?.tree===current.tree&&
      (prior.state==='invalid'||!valid(priorDir,name,prior.checks?.[name]));
  }).map(([id])=>id);
}
export function verify(dir,index,current,artifact,requireFull=false){
  const receipt=load(join(dir,'receipt.json'));
  // An explicitly restricted --only run can never authorize a release.
  const mode=receipt?.mode??'full';
  if(!['full','impact'].includes(mode)||requireFull&&mode!=='full')
    throw Error('Incomplete or non-full QA scope');
  const required=releaseGates(current,mode);
  if(!artifact||!same(receipt?.identity,current)||receipt.artifact!==artifact||
    receipt.state!=='passed'||index?.latest!==basename(dir)||Object.keys(receipt.checks).length!==required.length)
    throw Error('Incomplete, failing or stale QA evidence');
  if(mode==='impact'&&outsideFailures(dir,index,current,required).length)throw Error('Known out-of-scope failure requires full QA');
  for(const [name] of required){
    if(index.sources[name]!==basename(dir)||!valid(dir,name,receipt.checks[name])||
       !validDependencyEvidence(dir,current,name,receipt.checks[name]))
      throw Error('Missing or invalid evidence for '+name);
  }
  return required.length;
}
