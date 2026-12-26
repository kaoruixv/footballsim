// A receipt belongs to an exact checkout, toolchain, settings and dist tree.
// No previous-generation summaries (without an identity/artifact hash) count.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,statSync,existsSync,copyFileSync,realpathSync} from 'node:fs';
import {join,resolve,dirname,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import {hostname} from 'node:os';
import {pathToFileURL} from 'node:url';

const sha=value=>createHash('sha256').update(value).digest('hex');
const fileHash=path=>existsSync(path)?sha(readFileSync(path)):null;
export function treeHash(root){
  if(!existsSync(root)||!statSync(root).isDirectory())return null;
  const hash=createHash('sha256');
  function visit(dir,prefix=''){
    for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      const path=join(dir,entry.name),relative=prefix+entry.name;
      if(entry.isDirectory())visit(path,relative+'/');
      else if(entry.isFile())hash.update(JSON.stringify([relative,fileHash(path)])+'\n');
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
function identity(candidate){
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(VITE_|NODE_OPTIONS$|NODE_ENV$|TZ$|CI$|CHECK_PERFORMANCE$|ALL_SEEDS$|SEED$|THROUGH$|END_YEAR$|SHARD(S)?$|QUAL_ONLY$|MATCH_MODEL$|BASELINE_DIST$|BENCH_ROOT$)/.test(k)).sort(([a],[b])=>a.localeCompare(b)));
  const playwright=realpathSync(process.env.PLAYWRIGHT_MODULE);
  const chrome=realpathSync(process.env.CHROME_BIN);
  return JSON.stringify({schema:1,candidate,cwd:realpathSync('.'),host:hostname(),platform:process.platform,arch:process.arch,
    node:process.version,npm:execFileSync('npm',['--version'],{encoding:'utf8'}).trim(),
    lock:fileHash('package-lock.json'),installedLock:fileHash('node_modules/.package-lock.json'),
    playwright:executable(playwright),playwrightPackage:fileHash(join(dirname(playwright),'package.json')),
    chrome:executable(chrome),chromeBundle:fileHash(join(dirname(chrome),'../Info.plist')),
    baseline:env.BASELINE_DIST?treeHash(resolve(env.BASELINE_DIST)):null,env},null,2)+'\n';
}
function read(path){try{return readFileSync(path,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}}
export function reuse(logs,name){
  if(!/^[a-zA-Z0-9-]+$/.test(name))throw Error('Invalid gate name');
  const id=read(join(logs,'identity.json')),artifact=read(join(logs,'dist.sha256'));
  if(!id||!artifact||artifact.trim()==='missing')return null;
  const root=dirname(logs);
  const receipts=readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name.startsWith('browser-')&&e.name!==basename(logs))
    .map(e=>join(root,e.name)).sort((a,b)=>statSync(join(b)).mtimeMs-statSync(join(a)).mtimeMs);
  for(const prior of receipts){
    if(read(join(prior,'identity.json'))!==id||read(join(prior,'dist.sha256'))!==artifact)continue;
    const result=(read(join(prior,'summary.txt'))??'').split('\n').filter(s=>s==='PASS '+name||s==='FAIL '+name).at(-1);
    if(!result)continue;
    // Never mask a newer failed assertion with an older success.
    if(result!=='PASS '+name||!existsSync(join(prior,name+'.log')))return null;
    copyFileSync(join(prior,name+'.log'),join(logs,name+'.log'));
    return prior;
  }
  return null;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [command,logs,arg]=process.argv.slice(2);
  if(command==='init')writeFileSync(join(logs,'identity.json'),identity(arg));
  else if(command==='artifact')writeFileSync(join(logs,'dist.sha256'),(treeHash('dist')??'missing')+'\n');
  else if(command==='verify'){
    if(read(join(logs,'dist.sha256'))!==(treeHash('dist')??'missing')+'\n'||read(join(logs,'identity.json'))!==identity(arg))process.exitCode=1;
  }else if(command==='reuse'){
    const prior=reuse(logs,arg);
    if(prior)console.log(prior);else process.exitCode=1;
  }else throw Error('Unknown receipt command');
}
