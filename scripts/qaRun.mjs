import {mkdtempSync,mkdirSync,readFileSync,appendFileSync,openSync,closeSync,existsSync} from 'node:fs';
import {join,basename} from 'node:path';
import {spawnSync} from 'node:child_process';
import {plan} from './qaPlan.mjs';
import {releaseGates} from './qaImpact.mjs';
import {identity,treeHash,save,load,reuse,result,classify,verify,outsideFailures} from './qaReceipt.mjs';

const [root,key,...args]=process.argv.slice(2);
const pointer=join(root,key+'.json');
const index=load(pointer)??{sources:{}};
const artifact=()=>existsSync('dist/index.html')?treeHash('dist'):null;
const only=new Set();
let fresh=false,verifyOnly=false,full=false;
for(const arg of args){
  if(arg==='--fresh')fresh=true;
  else if(arg==='--verify')verifyOnly=true;
  else if(arg==='--full')full=true;
  else if(arg.startsWith('--only=')){
    for(const name of arg.slice(7).split(',')){
      if(!plan.some(([id])=>id===name))throw Error('Unknown check: '+name);
      only.add(name);
    }
  }else if(!['--resume','--retry-failed'].includes(arg))throw Error('Unknown option: '+arg);
}
if(only.size&&(full||verifyOnly))throw Error('--only cannot be combined with --full or --verify');
if(verifyOnly){
  if(!index.latest)throw Error('No QA receipt');
  const count=verify(join(root,index.latest),index,identity(),artifact(),full);
  console.log('Verified all '+count+' required gates at '+index.latest);
}else run();

function run(){
  const dir=mkdtempSync(join(root,'browser-'));
  const id=basename(dir);
  console.log('QA logs '+dir);
  process.env.QA_DIR=join(dir,'screenshots');
  mkdirSync(process.env.QA_DIR);
  const file=join(dir,'receipt.json');
  const receipt={state:'running',started:new Date().toISOString(),checks:{}};
  index.latest=id;
  save(pointer,index);
  let passed=0,reused=0;
  const failures=[];
  try{
    receipt.identity=identity();
    receipt.mode=only.size?'partial':full||receipt.identity.releaseScope?.mode!=='impact'?'full':'impact';
    let gates=only.size?plan.filter(([name])=>only.has(name)||name==='build'):releaseGates(receipt.identity,receipt.mode);
    if(receipt.mode==='impact'){
      const unresolved=outsideFailures(dir,index,receipt.identity,gates);
      if(unresolved.length){
        console.log('Known out-of-scope failure requires full QA: '+unresolved.join(', '));
        receipt.mode='full';
        gates=plan;
      }
    }
    console.log('QA scope: '+receipt.mode+' ('+gates.length+'/'+plan.length+' gates)'+
      (receipt.mode==='full'&&receipt.identity.releaseScope?.reason?' · '+receipt.identity.releaseScope.reason:''));
    receipt.artifact=artifact();
    console.log('Candidate '+receipt.identity.candidate);
    save(file,receipt);
    let permissionBlocked=false;
    for(const [name,cmd,...params] of gates){
      const start=Date.now();
      const cached=!fresh&&reuse(dir,receipt,name,index.sources[name]);
      index.sources[name]=id;
      save(pointer,index);
      if(cached){
        receipt.checks[name]=cached;
        reused++;
      }else{
        console.log('['+(passed+failures.length+1)+'/'+gates.length+'] '+name);
        receipt.checks[name]={status:'running',log:name+'.log'};
        save(file,receipt);
        const path=join(dir,name+'.log');
        const fd=openSync(path,'w');
        const child=spawnSync(cmd,params,{stdio:['ignore',fd,fd,9]});
        closeSync(fd);
        if(child.error)appendFileSync(path,String(child.error));
        if(name==='build'){
          receipt.artifact=artifact();
          if(!receipt.artifact)appendFileSync(path,'\nMissing production output');
        }
        const ok=child.status===0&&!!receipt.artifact;
        const log=ok?'':readFileSync(path,'utf8');
        const status=ok?'pass':classify(log);
        permissionBlocked=status==='environment'&&/listen (?:EPERM|EACCES).*127\.0\.0\.1/i.test(log);
        receipt.checks[name]=result(dir,name,status,{exit:child.status,signal:child.signal,ms:Date.now()-start});
        if(!ok){
          failures.push(name+' ('+status+')');
          console.error('FAIL '+failures.at(-1));
        }
      }
      save(file,receipt);
      const success=receipt.checks[name].status==='pass';
      appendFileSync(join(dir,'summary.txt'),(success?'PASS ':'FAIL ')+name+'\n');
      if(success)passed++;
      if(permissionBlocked){
        console.error('Localhost permission denied. Stop here and resume in your Mac terminal; unchecked gates remain required.');
        break;
      }
      if(!success&&(name==='build'||receipt.checks[name].signal))break;
    }
    const current=identity();
    const output=artifact();
    if(JSON.stringify(current)!==JSON.stringify(receipt.identity)||output!==receipt.artifact)
      throw Error('Checkout, configuration or output changed during QA');
    receipt.state=failures.length?'failed':only.size?'partial':'passed';
    receipt.finished=new Date().toISOString();
    save(file,receipt);
    if(receipt.state==='passed')verify(dir,load(pointer),current,output,full);
    const unchecked=gates.length-Object.keys(receipt.checks).length;
    console.log([receipt.state,passed+'/'+gates.length+' passed',reused+' reused',...(unchecked?[unchecked+' unchecked']:[]),...failures].join(' · '));
    if(failures.length)process.exitCode=1;
  }catch(error){
    receipt.state='invalid';
    receipt.error=String(error);
    receipt.category=classify(receipt.error);
    save(file,receipt);
    console.error(receipt.category+' · '+receipt.error);
    process.exitCode=1;
  }
}
