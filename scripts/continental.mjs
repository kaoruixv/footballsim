import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFile} from 'node:fs/promises'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const old=globalThis.fetch
globalThis.fetch=async url=>{
 const path=String(url).split('/clubs/')[1]
 assert(path&&!path.includes('..'))
 return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)))
}
try{
 const {cups}=await server.ssrLoadModule('/src/engine/club/global/catalogue.ts')
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const saves=await server.ssrLoadModule('/src/club/saves.ts')
 const api=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {playMatch}=await server.ssrLoadModule('/src/engine/club/match.ts')
 const {futureAccess}=await server.ssrLoadModule('/src/engine/club/global/access.ts')
 const audit=(state)=>{
   const used=new Map()
   for(const e of state.editions){
     if(e.complete)assert(e.champion&&e.clubs[e.champion])
     for(const f of e.fixtures){
       assert(f.home!==f.away&&e.clubs[f.home]&&e.clubs[f.away])
       if(f.source==='historical')assert(f.score&&f.date<state.start)
       else assert(f.date>=state.start)
       for(const id of [f.home,f.away]){
         const key=f.date+'/'+id
         assert(!used.has(key),key+' '+used.get(key)+' '+e.competition+' '+e.clubs[id].name)
         used.set(key,e.competition)
       }
     }
   }
 }
 for(const start of ['2026-01-01','2026-07-01']){
   const july=start==='2026-07-01'
   const settings=Object.fromEntries(Object.keys(cups).map(c=>[c,'background']))
   const db=new ClubDatabase()
   const packs=await db.load(start,settings)
   const initial=api.create(packs,12345,settings,{})
   audit(initial)
   const which=(state,c,season)=>state.editions.find(e=>e.competition===c&&e.season===season)
   const lib=api.current(initial,'CONM.lib')
   assert.equal(lib.fixtures.filter(f=>f.score).length,july?126:0)
   assert.equal(lib.fixtures.filter(f=>!f.score).length,july?16:6)
   const manual=api.apply(initial,{type:'simulateCompetition',competition:'CONM.lib',season:'2026'})
   assert.equal(manual.date,start)
   assert.equal(api.current(manual,'CONM.lib').complete,true)
   assert.deepEqual(api.current(manual,'CAF.cl'),api.current(initial,'CAF.cl'))
   const done=api.apply(initial,{type:'advance',through:'2027-06-29'})
   audit(done)
   assert.deepEqual(done.editions,api.apply(api.apply(initial,{type:'advance',through:'2026-11-30'}),{type:'advance',through:'2027-06-29'}).editions)
   const edition=c=>which(done,c,/^(AFC|CAF)/.test(c)?'2025-26':'2026')
   for(const c of Object.keys(cups)){
     const e=edition(c)
     if(!july&&['NCA.central','NCA.caribbean','OFC.cl'].includes(c))assert(e.deferred)
     else assert(e.complete,c)
   }
   for(const [c,n] of Object.entries({'CONM.lib':155,'CONM.sud':157,'CONM.rec':2,'OFC.pro':72,'NCA.cc':51,'CAF.cl':62,'CAF.cc':62}))assert.equal(edition(c).fixtures.length,n,c)
   if(july)assert.equal(edition('CONM.rec').clubs[edition('CONM.rec').champion].name,'Lanús')
   const rec=which(done,'CONM.rec','2027')
   assert.deepEqual(new Set(Object.keys(rec.clubs)),new Set([edition('CONM.lib').champion,edition('CONM.sud').champion]))
   const r=edition('CONM.lib').movements.filter(m=>m.target==='CONM.sud')
   assert.equal(r.length,july?8:12)
   assert(r.every(m=>edition('CONM.sud').clubs[m.club]))
   if(july){
     for(const [code,n] of [['AFC.elite',36],['AFC.two',35],['AFC.challenge',29]]){
       const e=which(done,code,'2026-27')
       assert(e.complete,code)
       assert.equal(Object.keys(e.clubs).length,n)
       assert(e.movements.every(m=>which(done,m.target,'2026-27').clubs[m.club]))
     }
     assert.equal(edition('NCA.central').movements.length,6)
     assert.equal(edition('NCA.caribbean').movements.length,3)
   }
   const clubs=edition('CONM.lib').clubs
   const [home,away]=Object.keys(clubs)
   const first={id:'1',home:away,away:home,score:{hg:1,ag:2}}
   const f={home,away,firstLeg:'1',deciding:true,directKicks:true,awayGoalsRule:true}
   const second=playMatch(f,clubs,1,'test',{},false,first,{hg:0,ag:1})
   assert.equal(second.winner,home)
   assert(!second.score.kicks)
   const members=Object.keys(clubs).slice(0,4)
   const plan={year:2027,confederation:'CONMEBOL',policy:'verified',ruleSource:'test',expected:2,
     pools:[{id:'league',kind:'league',members,settledOrder:members,expected:4,source:'test',complete:true}],
     slots:[1,1].map(rank=>({rank,stage:'group',pool:'league',source:'test',passDown:true}))}
   const access=()=>futureAccess(plan,clubs,packs[0].global.confederations,2,id=>id!==members[0])
   assert.deepEqual(access().entries.map(x=>x.club),members.slice(1,3))
   plan.slots[0].passDown=false
   assert(!access().complete)
   const timeline=saves.create('Continental',start,packs,settings,19,saves.currentEloPolicy)
   const live=await saves.startSimulation(timeline,db,false)
   const played=saves.change(live,{type:'advance',through:'2026-12-31'})
   saves.validate(played)
   audit(played.snapshot.simulation.state)
   console.log(start,'calendar, access, brackets, independent play, V8 save replay and rollover PASS')
   db.close()
 }
}finally{globalThis.fetch=old;await server.close()}
