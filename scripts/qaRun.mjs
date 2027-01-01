import {mkdtempSync,mkdirSync,readFileSync,appendFileSync,openSync,closeSync,existsSync} from 'node:fs';
import {join,basename} from 'node:path';
import {spawn} from 'node:child_process';
import {plan} from './qaPlan.mjs';
import {releaseGates} from './qaImpact.mjs';
import {identity,treeHash,save,load,reuse,result,classify,verify,outsideFailures} from './qaReceipt.mjs';

const [root,key,...args]=process.argv.slice(2);
const pointer=join(root,key+'.json');
const index=load(pointer)??{sources:{}};
const artifact=()=>existsSync('dist/index.html')?treeHash('dist'):null;
const only=new Set();
let fresh=false,verifyOnly=false,full=false,jobs=1;
for(const arg of args){
  if(arg==='--fresh')fresh=true;
  else if(arg==='--verify')verifyOnly=true;
  else if(arg==='--full')full=true;
  else if(arg==='--parallel=3')jobs=3;
  else if(arg.startsWith('--only=')){
    for(const name of arg.slice(7).split(',')){
      if(!plan.some(([id])=>id===name))throw Error('Unknown check: '+name);
      only.add(name);
    }
  }else if(!['--resume','--retry-failed'].includes(arg))throw Error('Unknown option: '+arg);
}
if(jobs===3&&(!full||verifyOnly||only.size))throw Error('--parallel=3 requires --full and cannot be combined with --verify or --only');
if(only.size&&(full||verifyOnly))throw Error('--only cannot be combined with --full or --verify');
if(verifyOnly){
  if(!index.latest)throw Error('No QA receipt');
  const count=verify(join(root,index.latest),index,identity(),artifact(),full);
  console.log('Verified all '+count+' required gates at '+index.latest);
}else await run();

async function run(){
  const dir=mkdtempSync(join(root,'browser-'));
  const id=basename(dir);
  console.log('QA logs '+dir);
  process.env.QA_DIR=join(dir,'screenshots');
  mkdirSync(process.env.QA_DIR);
  const file=join(dir,'receipt.json');
  const receipt={state:'running',started:new Date().toISOString(),parallelism:jobs,checks:{}};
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
    let stopped=false,started=0;
    async function gate([name,cmd,...params],lane=0){
      if(stopped)return;
      const start=Date.now();
      const cached=!fresh&&reuse(dir,receipt,name,index.sources[name]);
      // The coordinator is the only receipt/index writer. Before a command
      // starts, its old pass is superseded by the new authoritative attempt.
      index.sources[name]=id;
      save(pointer,index);
      let permissionBlocked=false;
      if(cached){
        receipt.checks[name]=cached;
        reused++;
      }else{
        console.log('['+(++started+reused)+'/'+gates.length+'] '+(lane?'[shard '+lane+'] ':'')+name);
        receipt.checks[name]={status:'running',log:name+'.log'};
        save(file,receipt);
        const path=join(dir,name+'.log');
        const env={...process.env};
        if(jobs===3){
          env.QA_DIR=join(dir,'screenshots',name);
          mkdirSync(env.QA_DIR,{recursive:true});
          env.FOOTBALLSIM_QA_CACHE_DIR=join(dir,'vite-cache',name);
        }
        const fd=openSync(path,'w');
        let child;
        try{
          child=await new Promise(resolve=>{
            const proc=spawn(cmd,params,{env,stdio:['ignore',fd,fd,9]});
            proc.once('error',error=>resolve({status:null,signal:null,error}));
            proc.once('close',(status,signal)=>resolve({status,signal}));
          });
        }finally{closeSync(fd)}
        if(child.error)appendFileSync(path,String(child.error));
        if(name==='build'){
          receipt.artifact=artifact();
          if(!receipt.artifact)appendFileSync(path,'\nMissing production output');
        }
        const ok=child.status===0&&!!receipt.artifact;
        const log=ok?'':readFileSync(path,'utf8');
        const status=ok?'pass':classify(log);
        permissionBlocked=status==='environment'&&/listen (?:EPERM|EACCES).*127\.0\.0\.1/i.test(log);
        receipt.checks[name]=result(dir,name,status,{exit:child.status,signal:child.signal,ms:Date.now()-start,...(lane?{shard:lane}:{})});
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
        stopped=true;
      }
      if(!success&&(name==='build'||receipt.checks[name].signal))stopped=true;
    }
    if(jobs===1){
      for(const entry of gates){await gate(entry);if(stopped)break}
    }else{
      // Build once and prove localhost before scheduling. The immutable dist
      // is shared; per-gate logs, screenshots and Vite caches are isolated.
      // Benchmark gates run without other QA processes contaminating timing.
      const prerequisites=new Set(['build','qa-ports','public-package']);
      const exclusive=new Set(['performance','startup-bulk-jul','startup-bulk-jan',
        'match-worker-protocol','match-worker-protocol-jan']);
      for(const entry of gates.filter(([name])=>prerequisites.has(name)))await gate(entry);
      const queue=gates.filter(([name])=>!prerequisites.has(name)&&!exclusive.has(name));
      console.log('Parallel QA: 3 worker shards, '+queue.length+' queued gates');
      let cursor=0,workerError;
      async function worker(lane){
        try{
          while(!stopped&&cursor<queue.length)await gate(queue[cursor++],lane);
        }catch(error){stopped=true;workerError??=error}
      }
      await Promise.all([1,2,3].map(worker));
      if(workerError)throw workerError;
      for(const entry of gates.filter(([name])=>exclusive.has(name)))await gate(entry);
    }
    const current=identity();
    const output=artifact();
    if(JSON.stringify(current)!==JSON.stringify(receipt.identity)||output!==receipt.artifact)
      throw Error('Checkout, configuration or output changed during QA');
    receipt.state=failures.length||passed!==gates.length?'failed':only.size?'partial':'passed';
    receipt.finished=new Date().toISOString();
    save(file,receipt);
    if(receipt.state==='passed')verify(dir,load(pointer),current,output,full);
    const unchecked=gates.length-Object.keys(receipt.checks).length;
    console.log([receipt.state,passed+'/'+gates.length+' passed',reused+' reused',...(unchecked?[unchecked+' unchecked']:[]),...failures].join(' · '));
    if(receipt.state==='failed')process.exitCode=1;
  }catch(error){
    receipt.state='invalid';
    receipt.error=String(error);
    receipt.category=classify(receipt.error);
    save(file,receipt);
    console.error(receipt.category+' · '+receipt.error);
    process.exitCode=1;
  }
}
