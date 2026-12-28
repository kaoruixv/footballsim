import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const api=await server.ssrLoadModule('/src/engine/club/index.ts')
 for(const start of ['2026-01-01','2026-07-01']){
   const settings=resolveSelection({'NZL.1':'detailed','OFC.cl':'background','OFC.pro':'background'},start)
   const packs=await new ClubDatabase().load(start,settings)
   const initial=api.create(packs,428,settings,{domesticVersion:api.defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'})
   const end=api.apply(initial,{type:'advance',through:'2029-12-31'})
   for(const y of [2027,2028,2029]){
     const nz=end.editions.find(e=>e.competition==='NZL.1'&&e.season===String(y-1))
     const cl=end.editions.find(e=>e.competition==='OFC.cl'&&e.season===String(y))
     const prof=end.editions.find(e=>e.competition==='OFC.pro'&&e.season===String(y))
     assert(nz.complete&&cl.complete&&!cl.deferred,`${start}/${y} missing OFC amateur edition`)
     const nzEntries=cl.globalQualification.filter(q=>cl.clubs[q.club]?.association==='NZL')
     assert.deepEqual(nzEntries.map(q=>q.club),[nz.champion])
     assert(!cl.clubs[nz.champion].name.includes('Reserves'))
     if(prof?.complete)assert.equal(Object.keys(prof.clubs).length,8)
     console.log(start,y,'OFC.cl',cl.clubs[nz.champion].name,'Pro',prof?.complete)
   }
   api.clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
   assert.deepEqual(api.apply(api.apply(initial,{type:'advance',through:'2027-12-31'}),{type:'advance',through:'2029-12-31'}).editions,end.editions)
 }
 console.log('PASS I3/I5 NZ both anchors, three future amateur slots, professional field, save replay')
}finally{await server.close()}
