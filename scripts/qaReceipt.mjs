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
  function visit(dir,prefix=''){
    for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      if(modules&&!prefix&&entry.name.startsWith('.vite'))continue;
      const path=join(dir,entry.name),relative=prefix+entry.name;
      if(entry.isDirectory())visit(path,relative+'/');
      else if(entry.isFile())hash.update(JSON.stringify([relative,fileHash(path)])+'\n');
      else if(modules&&entry.isSymbolicLink())hash.update(JSON.stringify([relative,readlinkSync(path),fileHash(path)]));
      else throw Error('Unsupported artifact entry: '+path);
    }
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
    /^(VITE_|npm_config_|PLAYWRIGHT_|CHROME_|NODE_|TZ$|LANG$|LC_|CI$|CHECK_PERFORMANCE$|ALL_SEEDS$|SEED$|THROUGH$|START_YEAR$|END_YEAR$|SHARD(S)?$|QUAL_ONLY$|MATCH_MODEL$|BASELINE_DIST$|BENCH_ROOT$|.*_QA_PORT$)/i.test(k)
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
      const isolated=[
        ['scripts/combinedCalendarBrowser.mjs',[
          ['combinedCalendarBrowser','node','scripts/combinedCalendarBrowser.mjs'],
          ['combined-full','node','scripts/combinedCalendarBrowser.mjs','--full-scope']]],
        ['scripts/clubBrowser.mjs',[['clubBrowser','node','scripts/clubBrowser.mjs']]]
      ];
      return isolated.some(([test,affected])=>{
        const allowed=new Set([test,'scripts/qaReceipt.mjs','scripts/qaRunnerTest.mjs','STATUS.md']);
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

export function result(dir,name,status,extra={}){
  return {status,log:name+'.log',sha256:fileHash(join(dir,name+'.log')),...extra};
}
function valid(dir,name,check){
  return check?.status==='pass'&&check.exit===0&&check.log===name+'.log'&&
    !!check.sha256&&check.sha256===fileHash(join(dir,check.log));
}
// One authoritative pointer per check. Never scan past a failure or interruption.
export function reuse(dir,receipt,name,source){
  if(!plan.some(([id])=>id===name))throw Error('Unknown check');
  if(!receipt.artifact||!/^browser-[a-zA-Z0-9]+$/.test(source??''))return null;
  const prior=join(dirname(dir),source);
  const previous=load(join(prior,'receipt.json'));
  const check=previous?.checks?.[name];
  if((!same(previous?.identity,receipt.identity)&&!policyOnlyReduction(previous?.identity,receipt.identity,name))||previous.artifact!==receipt.artifact||
     previous.state==='invalid'||!valid(prior,name,check))return null;
  copyFileSync(join(prior,check.log),join(dir,check.log));
  return {...check,reusedFrom:source};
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
    if(index.sources[name]!==basename(dir)||!valid(dir,name,receipt.checks[name]))
      throw Error('Missing or invalid evidence for '+name);
  }
  return required.length;
}
