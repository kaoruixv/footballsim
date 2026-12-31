import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
const ecuadorOpening=JSON.parse(readFileSync('research/americas161/mex-col-ecu/ecuador-opening-results.json','utf8'))
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 const targets={'ARG.2':[36,36],'BRA.3':[20,20],'MEX.2':[15,16],'COL.2':[16,16],'CHI.2':[16,16],'URU.2':[14,14],'ECU.2':[12,12],'PER.2':[17,17]}
 const db=new ClubDatabase()
 for(const [i,start] of ['2026-01-01','2026-07-01'].entries()){
  const catalogue=generatedEntries(start,true)
  for(const [code,sizes] of Object.entries(targets)){
   if(process.argv.slice(2).length&&!process.argv.slice(2).includes(code))continue
   assert.equal(catalogue.find(e=>e.competition===code)?.teams,sizes[i],code)
   const settings=resolveSelection({[code]:'background'},start)
   assert.equal(settings[code],'background',code)
   assert.deepEqual(resolveSelection(settings,start),settings,code+' selection fixed point')
   const packs=await db.load(start,settings)
   const p=packs.find(p=>p.competition===code)
   assert.equal(Object.keys(p.clubs).length,sizes[i],code)
   const state=create(packs,4315,settings,options)
   const end=apply(state,{type:'advance',through:'2028-12-31'})
   const editions=end.editions.filter(e=>e.competition===code)
   assert(editions.some(e=>e.complete&&e.champion&&e.fixtures.length>0),code+' no played edition')
   for(const e of editions){
    assert.equal(new Set(e.fixtures.map(f=>f.id)).size,e.fixtures.length)
    assert(e.fixtures.every(f=>f.date>=start||f.source==='historical'),code+' made-up historical fixture')
    const next=editions.find(n=>Number(n.season.slice(0,4))===Number(e.season.slice(0,4))+1)
    for(const m of e.movements.filter(m=>m.kind!=='qualification')){
     if(next)assert(!next.clubs[m.club],code+' departed club retained')
     const destination=end.editions.find(n=>n.competition===m.target&&Number(n.season.slice(0,4))===Number(e.season.slice(0,4))+1)
     if(destination)assert(destination.clubs[m.club],code+' moved club missing')
    }
   }
   if(code==='ECU.2'&&i===1){
    const actual=editions[0].fixtures.filter(f=>f.source==='historical').map(f=>[f.date,f.home,f.away,f.score.hg,f.score.ag].join('/')).sort()
    const expected=ecuadorOpening.map(f=>[f.date,f.home,f.away,f.hg,f.ag].join('/')).sort()
    assert.equal(expected.length,84);assert.deepEqual(actual,expected)
   }
   if(code==='MEX.2')assert(editions.every(e=>!e.movements.length),'No automatic Mexico promotion')
   clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
   console.log('PASS',start,code,editions.map(e=>[e.season,e.complete,e.fixtures.length,e.movements.length,Object.keys(e.clubs).length]))
  }
 }
}finally{await server.close()}
