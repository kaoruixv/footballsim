import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const read=p=>JSON.parse(readFileSync(p))
 const v6=read('src/engine/club/eloRatingsV6.json'),v7={...v6,...read('src/engine/club/eloRatingsV7.json')},v8=read('src/engine/club/eloRatingsV8.json')
 const exceptions=read('ELO-V8-EXCEPTIONS.json')
 const {calibratedRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
 const {create,apply,current,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {create:createSave,change,branch,storageCopy,validate,playableClubSave,currentEloPolicy}=await server.ssrLoadModule('/src/club/saves.ts')
 const {reserveRulesEnabled}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
 const v8Policy='half-year-v8';assert(reserveRulesEnabled({eloPolicy:v8Policy}));assert(reserveRulesEnabled({eloPolicy:currentEloPolicy}))
 assert.deepEqual(Object.keys(v8).sort(),Object.keys(v7).sort());assert.equal(Object.keys(v8).length,4152)
 assert.equal(exceptions.filter(e=>e.reason.startsWith('owner exception')).length,49)
 assert.equal(exceptions.filter(e=>e.reason.startsWith('owner requested')).length,14)
 for(const e of exceptions){
   assert.deepEqual(v8[e.id],e.approved,e.club)
   if(e.reason.startsWith('owner exception'))assert.deepEqual(e.approved,e.owner_input,e.club)
 }
 assert.equal(v8['43490ce67075bb9ba7c0'][1],1840)
 assert.equal(v8['0de04a28441a0b55d92c'][1],1760)
 assert.deepEqual(v8['ceff73f466a65f331460'],[1800,1730])
 assert(v8['7675657a08058bfbef22'][1]>v8['43490ce67075bb9ba7c0'][1])
 assert(v8['0de04a28441a0b55d92c'][1]>v8['68d17c4fe6a9b8a3d3a0'][1])
 for(const [i,start] of ['2026-01-01','2026-07-01'].entries()){
   for(const [id,rating] of Object.entries(v8)){
     assert(rating.every(n=>Number.isFinite(n)&&n>=500&&n<=2300))
     assert.equal(calibratedRating(id,start,'half-year-v6'),v6[id][i])
     assert.equal(calibratedRating(id,start,'half-year-v7'),v7[id][i])
     assert.equal(calibratedRating(id,start,v8Policy),rating[i])
   }
   for(const code of ['ENG.1','ENG.2','CZE.1','ISL.1']){
     const pack=read('club-data/c0-18/'+start+'/core/'+code+'.json'),settings={[code]:'background'}
     let historic
     for(const policy of ['half-year-v7',v8Policy]){
       const preview=createSave('v8 QA',start,[pack],settings,402,policy)
       validate(preview);assert(playableClubSave(preview))
       const t=change(preview,{type:'begin',realRosters:{}})
       const s=t.snapshot.simulation.state
       assert.equal(s.options.eloPolicy,policy)
       for(const id of Object.keys(s.ratingHistory[0].changes)){
         const rating=calibratedRating(id,start,policy)
         if(rating!==undefined)assert.equal(s.ratingHistory[0].changes[id].before,rating)
         assert(Math.abs(s.ratingHistory[0].changes[id].before-s.ratingHistory[0].changes[id].after)<=20)
       }
       const f=current(s,code).fixtures.filter(f=>f.source==='historical'&&f.score)
       if(policy==='half-year-v7')historic=f;else assert.deepEqual(f,historic)
       const mid=i===0?'2026-02-01':'2026-08-01',end=i===0?'2026-03-01':'2026-09-01'
       const after=change(t,{type:'advance',through:mid})
       const restored=JSON.parse(JSON.stringify(storageCopy(after)))
       validate(restored)
       const continued=change(branch(restored,'Continuation'),{type:'advance',through:end})
       assert.deepEqual(continued.snapshot.simulation.state,change(after,{type:'advance',through:end}).snapshot.simulation.state)
       clubEngine.validate(continued.snapshot.simulation.state,start,settings)
     }
   }
   console.log(start,'4,152 ratings and old policy replay, eight-cell spot checks, historical fixtures and club save continuation passed')
 }
 console.log('PASS v8 exceptions, owner corrections and all 8,304 rating cells')
}finally{await server.close()}
