import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({cacheDir:'node_modules/.vite-ngaprior160-qa',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {nigeriaPrior160,nigeriaPrior160Clubs}=await server.ssrLoadModule('/src/engine/club/nigeriaPrior160.ts')
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const code='NGA.Cup'
 for(const start of ['2026-01-01','2026-07-01']){
  const p={competition:code,season:'2026',title:'President Federation Cup',start,releaseReady:false,status:'generated',source:'simulation',tier:null,rules:{},clubs:nigeriaPrior160Clubs(start),results:[],estimates:{},details:[]}
  const packs=[p,expansionPack(start,'NGA.1')].filter(Boolean)
  const run=()=>{const cal=new Calendar({start,date:start,seed:73,packs,options:{domesticVersion:7},settings:{[code]:'background'},played:[],edits:{}});return nigeriaPrior160(cal,p)}
  const e=run()
  assert.equal(e.season,'2025')
  assert(e.complete&&!e.deferred)
  assert.equal(Object.keys(e.clubs).length,32)
  assert.equal(e.fixtures.length,29)
  assert(e.fixtures.every(f=>f.source==='historical'&&f.date<start&&f.score))
  for(const [stage,n] of [['R32',14],['R16',8],['QF',4],['SF',2],['final',1]]) assert.equal(e.fixtures.filter(f=>f.stage===stage).length,n)
  assert.equal(e.champion,'73571f239d9c302ddf07')
  assert.deepEqual(e.fixtures.at(-1).score,{hg:0,ag:0,kicks:[3,4]})
  assert(!settledCup(e,start,64),'missing earlier rounds and admin scores must not masquerade as full qualification')
  assert.deepEqual(run(),e)
  console.log('PASS',start,'32 last-32 identities, 29 scores, winner, historical cutoff and hold')
 }
} finally {await server.close()}
