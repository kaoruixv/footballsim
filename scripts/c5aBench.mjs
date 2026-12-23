// Run with node --expose-gc. Pass a checkout root to compare the same workload.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {createServer} from 'vite';

const flags=process.argv.slice(2).filter(arg=>arg.startsWith('--'));
const [rootArg='.', start='2026-01-01', seedArg='19', through='2029-06-30', level='background', management='automatic', cadence='one'] = process.argv.slice(2).filter(arg=>!arg.startsWith('--'));
const root=resolve(rootArg);
const seed=Number(seedArg);

async function loadEngine(){
  const cacheDir=mkdtempSync(join(tmpdir(),'footballsim-c5a-bench-'));
  let server;
  try {
    // A comparison checkout is an input. Keep all Vite cache writes in scratch space.
    server=await createServer({root,cacheDir,configFile:false,envFile:false,base:'./',
      server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',
      optimizeDeps:{noDiscovery:true,include:[]}});
    const {clubEngine:engine}=await server.ssrLoadModule('/src/engine/club/index.ts');
    const database=await server.ssrLoadModule('/src/club/database.ts');
    return {engine,...database};
  } finally {
    try {await server?.close()} finally {rmSync(cacheDir,{recursive:true,force:true})}
  }
}
const {engine,ClubDatabase,generatedEntries,databaseVersion,supportsDatabase}=await loadEngine();

const database=flags.find(arg=>arg.startsWith('--database='))?.split('=')[1]??databaseVersion;
const requestedVersion=flags.find(arg=>arg.startsWith('--domestic-version='))?.split('=')[1];
assert(database===databaseVersion || ['c0-5','c0-6','c0-7'].includes(database),'Expected the current database or a C0.5–C0.7 replay input');
assert(requestedVersion===undefined || ['2','3','4','5'].includes(requestedVersion),'Expected --domestic-version=2, 3, 4 or 5');
// Keep the complete C0.7 catalogue order for the original nine replay workloads.
const catalogueVersion=database!==databaseVersion && supportsDatabase?.('c0-7')?'c0-7':databaseVersion;
const datePath=version=>'/clubs/'+databaseVersion+'/'+(version===databaseVersion?'':'legacy/'+version+'/')+start+'/';
const cataloguePath=datePath(catalogueVersion);
const dataPath=datePath(database);
const db=new ClubDatabase();
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>{
  const path=new URL(url,'https://local.invalid/').pathname;
  assert(path===cataloguePath+'index.json' || path.startsWith(dataPath));
  return new Response(readFileSync(join(root,'public',path)),{headers:{'content-type':'application/json'}});
};
let settings,packs,reserve;
try {
  const entries=[...(await db.index(start,catalogueVersion)).competitions,...generatedEntries(start)];
  settings=Object.fromEntries(entries.map(p=>[p.competition,level]));
  packs=await db.load(start,settings,database);
  reserve=await db.reserve(start,settings,database);
} finally {
  globalThis.fetch=originalFetch;
  db.close();
}
const options=requestedVersion?{reserve,domesticVersion:Number(requestedVersion)}:{reserve};
let state=engine.create(packs,seed,settings,options);
const {version:engineVersion,options:{domesticVersion}}=state;
if(requestedVersion){
  assert.equal(domesticVersion,Number(requestedVersion));
  assert.equal(engineVersion,({'2':'club-c4.1','3':'club-c45.1','4':'club-c45.2','5':'club-c45.3'})[requestedVersion]);
}

const inputs=createHash('sha256').update(JSON.stringify({databaseVersion:database,start,seed,settings,reserve}));
for(const pack of packs) inputs.update(JSON.stringify(pack));
const inputDigest=inputs.digest('hex');
if(management!=='automatic'){
  const club=Object.keys(engine.current(state,'ENG.1').clubs).sort()[0];
  state=engine.apply(state,{type:'manage',club,enabled:management==='enabled',selection:{roster:[],plan:{}}});
}

const heap=()=>{
  global.gc?.();
  return process.memoryUsage().heapUsed;
};
const initialHeap=heap();
const steps=cadence==='annual'?
  Array.from({length:Number(through.slice(0,4))-2027},(_,i)=>(2027+i)+'-06-30').concat(through):[through];
const elapsed=[];
for(const date of steps){
  const before=performance.now();
  state=engine.apply(state,{type:'advance',through:date});
  elapsed.push(Math.round(performance.now()-before));
}
const finalHeap=heap();
const hash=createHash('sha256').update(JSON.stringify(state.options));
const editions=createHash('sha256');
let fixtures=0, simulated=0, managed=0, completed=0, bytes=0;
for(const edition of state.editions){
  const json=JSON.stringify(edition);
  hash.update(json);
  editions.update(json);
  bytes+=Buffer.byteLength(json);
  completed+=Number(edition.complete);
  fixtures+=edition.fixtures.length;
  for(const f of edition.fixtures){
    simulated+=Number(f.source==='simulated');
    managed+=Number(!!f.players);
  }
}
const digest=hash.digest('hex');
const maxRssKiB=process.resourceUsage().maxRSS;
if(flags.includes('--check')){
  const references={
    'c0-7/club-c45.3':{
      '2026-01-01/19/2029-06-30/background/automatic/one':'0abd02eaa660d4d078e6487798c19b519845e6bdeda80bd716e61b055b555fa3',
      '2026-07-01/729/2029-06-30/background/automatic/one':'2366d2c1c821cd25d002bfe44bf48582ccc957421d852b9cb3d7b8b4af2fe6a2',
      '2026-01-01/19/2028-06-30/detailed/enabled/one':'5697901c92bbd6f8d95dddcc4df9bb862c5bcbd1a55f0adbbf6dbced810d7300',
    },
    // Independent C4.5 checkout (585b442) with the recorded venue fix and C0.6 packs.
    'c0-6/club-c45.1':{
      '2026-01-01/19/2029-06-30/background/automatic/one':'dc97f7c56bf411689e546954acf0a97bbcb6ab0f3219fdcaa5d0fdd3d25aeeca',
      '2026-07-01/729/2029-06-30/background/automatic/one':'95b981336a374599b819ea4d341df0962b803d796e9944cb53c4818a8ef6111e',
      '2026-01-01/19/2028-06-30/detailed/enabled/one':'60017ab2d81cb0f8e933869a31bc6b67e879b30535484d2a92c3762f28db91d4',
    },
    // Original C5A reference from 0939534.
    'c0-5/club-c4.1':{
      '2026-01-01/19/2029-06-30/background/automatic/one':'f6d7c3ded9fac4f2cb8f9551cbdbcf43c1d5ff428a7daf3b24eb4a2418305773',
      '2026-01-01/19/2028-06-30/detailed/enabled/one':'deb53abb0d17c84ccc6df580b3b7c81b79bd6025370357478aa0fd38da1c5a2f',
      '2026-07-01/729/2029-06-30/background/automatic/one':'11b5a11a244f8f2a763bf4443185843db5c4eec86dc7bacae26ddb65be6a97d8',
    },
  };
  const ruleset=database+'/'+state.version;
  const expected=references[ruleset]?.[[start,seed,through,level,management,cadence].join('/')];
  assert(expected,'No pinned digest for '+ruleset+' and this workload');
  assert.equal(digest,expected);
}
let validation;
if(flags.includes('--validate')){
  const before=performance.now();
  engine.validate(state,start,settings);
  validation={ms:Math.round(performance.now()-before),maxRssKiB:process.resourceUsage().maxRSS};
}
console.log(JSON.stringify({engineVersion,domesticVersion,databaseVersion:database,inputDigest,editionDigest:editions.digest('hex'),
  start,seed,through,level,management,cadence,competitions:packs.length,completed,fixtures,simulated,managed,
  ms:elapsed.reduce((n,v)=>n+v,0),stepsMs:elapsed,initialHeap,finalHeap,editionJsonBytes:bytes,
  maxRssKiB,digest,validation}));
