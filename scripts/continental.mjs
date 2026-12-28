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
 const {resolveContinentalAccess}=await server.ssrLoadModule('/src/engine/club/global/continental.ts')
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
   const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
   assert.equal(resolveSelection({'CONM.lib':'detailed'},start)['CONM.sud'],'background')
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
     assert(e.complete&&!e.deferred,c)
   }
   for(const [c,n] of Object.entries({'CONM.lib':155,'CONM.sud':157,'CONM.rec':2,'OFC.pro':72,'CCAF.cc':51,'CAF.cl':62,'CAF.cc':62}))assert.equal(edition(c).fixtures.length,n,c)
   if(july)assert.equal(edition('CONM.rec').clubs[edition('CONM.rec').champion].name,'Lanús')
   const central=edition('CCAF.central'),caribbean=edition('CCAF.caribbean'),ofc=edition('OFC.cl')
   assert.deepEqual([central,caribbean,ofc].map(e=>e.splits.flat().length),[20,10,8])
   assert.equal(caribbean.fixtures.filter(f=>f.stage.startsWith('Shield')).length,21)
   assert.equal(ofc.fixtures.filter(f=>f.stage==='Qualifying').length,6)
   const packFor=c=>packs.find(p=>p.competition===c).continental
   if(!july){
     const fixed=packFor('CCAF.central').january.fixed
     for(const a of ['NCA','CRC','GUA','SLV','PAN'])assert(fixed[a].every(id=>central.clubs[id]))
     assert(caribbean.splits.flat().includes(packFor('CCAF.caribbean').january.fixed.DOM[0]))
     assert(packFor('OFC.cl').field.every(id=>ofc.splits.flat().includes(id)))
     assert.equal(packFor('OFC.cl').field.length,7)
     assert(!packFor('OFC.cl').games.ofc)
   }else{
     assert.deepEqual(central.splits.flat(),packFor('CCAF.central').field)
     assert(!packFor('CCAF.caribbean').january)
   }
   const rec=which(done,'CONM.rec','2027')
   assert.deepEqual(new Set(Object.keys(rec.clubs)),new Set([edition('CONM.lib').champion,edition('CONM.sud').champion]))
   const ocean=which(api.apply(done,{type:'advance',through:'2027-09-30'}),'OFC.cl','2027')
   assert(ocean.complete)
   assert.equal(ocean.fixtures.length,21)
   assert.equal(ocean.globalQualification.length,11)
   assert.equal(ocean.fixtures.at(-1).date,'2027-09-11')
   assert(!Object.values(ocean.clubs).some(c=>c.name.includes('Reserves')))
   if(july)assert(Object.values(ocean.clubs).some(c=>c.name==='AS Tefana'))
   const championsCup=which(done,'CCAF.cc','2027')
   assert(championsCup.complete)
   assert.equal(championsCup.fixtures.length,51)
   assert.equal(championsCup.fixtures.at(-1).date,'2027-06-05')
   const ledger=championsCup.globalQualification
   assert.equal(new Set(ledger.map(q=>q.club)).size,27)
   assert.equal(ledger.filter(q=>q.route==='round_of_16').length,5)
   for(const [regional,count] of [[central,6],[caribbean,3]]){
     const earned=regional.movements.filter(m=>m.target==='CCAF.cc')
     assert.equal(earned.length,count)
     for(const {club} of earned)assert(ledger.some(q=>q.club===club&&q.route===(club===regional.champion?'round_of_16':'round_one')))
   }
   const mex=packFor('CCAF.cc').north.mex
   assert.equal(mex.length,july?9:2)
   assert(mex.slice(0,july?6:2).every(id=>championsCup.clubs[id]))
   const checkSouth=state=>{
     audit(state)
     const l=which(state,'CONM.lib','2027'),s=which(state,'CONM.sud','2027')
     assert(l.complete&&s.complete)
     assert.deepEqual([l.fixtures.length,s.fixtures.length],[155,173])
     assert.equal(s.fixtures.filter(f=>f.stage==='First stage').length,32)
     assert(s.fixtures.filter(f=>f.stage==='First stage').every(f=>s.clubs[f.home].association===s.clubs[f.away].association))
     assert.equal(new Set([...l.globalQualification,...s.globalQualification].map(q=>q.club)).size,91)
     assert.equal(l.movements.filter(m=>m.target==='CONM.sud'&&s.clubs[m.club]).length,12)
     for(const c of ['CONM.lib','CONM.sud'])assert(l.globalQualification.slice(0,2).some(q=>q.club===which(state,c,'2026').champion))
     return [l,s]
   }
   const south=packs.filter(p=>p.competition.startsWith('CONM.'))
   const toEnd=state=>api.apply(state,{type:'advance',through:'2027-12-31'})
   for(let seed=1;seed<=8;seed++)checkSouth(toEnd(api.create(south,seed,Object.fromEntries(south.map(p=>[p.competition,'background'])),{})))
   if(process.argv.includes('--domestic')){
     const options={eloPolicy:saves.currentEloPolicy,domesticVersion:api.defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
     for(const mode of ['detailed','background']){
       const selected=resolveSelection({'BRA.1':mode,'CONM.rec':'background'},start)
       const loaded=await db.load(start,selected)
       const init=api.create(loaded,625,selected,options)
       const end=toEnd(init)
       audit(end)
       const league=which(end,'BRA.1','2026')
       if(july){
         assert(league.deferred)
         for(const c of ['CONM.lib','CONM.sud']){
           const e=which(end,c,'2027')
           assert(e.deferred&&!e.fixtures.length)
         }
       }else{
         assert(league.complete)
         const [l,s]=checkSouth(end)
         const order=league.table.map(r=>r.club).filter(id=>!l.globalQualification.slice(0,2).some(q=>q.club===id))
         const brazil=e=>e.globalQualification.filter(q=>q.source.includes('BRA.1/2026')).map(q=>q.club)
         assert.deepEqual(brazil(l),order.slice(0,7))
         assert.deepEqual(brazil(s),order.slice(7,13))
       }
       assert.deepEqual(toEnd(api.apply(init,{type:'advance',through:'2026-12-31'})).editions,end.editions)
     }
     if(july){
       const selected=resolveSelection({'FIJ.1':'background','OFC.cl':'detailed'},start)
       const init=api.create(await db.load(start,selected),321,selected,options)
       const end=toEnd(init)
       audit(end)
       const fiji=which(end,'FIJ.1','2026'),cup=which(end,'OFC.cl','2027')
       assert.equal(fiji.fixtures.filter(f=>f.source==='historical').length,55)
       assert(cup.complete&&cup.globalQualification.some(q=>q.club===fiji.champion&&q.source.includes('FIJ.1/2026')))
       assert(cup.fixtures.every(f=>f.date>='2027-02-06'))
       const fixed=which(end,'OFC.cl','2026').fixtures.filter(f=>f.stage.startsWith('Group '))
       assert.deepEqual(fixed.map(f=>f.date).sort(),packFor('OFC.cl').games.ofc.map(r=>r[0]).sort())
       console.log('I3 Fiji champion and July history PASS')
     }
     console.log(start,'I3 Brazil detailed and background PASS')
   }
   const r=edition('CONM.lib').movements.filter(m=>m.target==='CONM.sud')
   assert.equal(r.length,july?8:12)
   assert(r.every(m=>edition('CONM.sud').clubs[m.club]))
   if(july){
     for(const [code,n] of [['AFC.elite',36],['AFC.two',35],['AFC.challenge',29]]){
       const e=which(done,code,'2026-27')
       assert(e.complete,code)
       assert.equal(e.fixtures.at(-1).date,{'AFC.elite':'2027-05-01','AFC.two':'2027-05-15','AFC.challenge':'2027-05-08'}[code])
       assert.equal(Object.keys(e.clubs).length,n)
       assert(e.movements.every(m=>which(done,m.target,'2026-27').clubs[m.club]))
     }
     const asian=packs.filter(p=>p.competition.startsWith('AFC.'))
     for(let seed=1;seed<=16;seed++){
       const season=api.apply(api.create(asian,seed,Object.fromEntries(asian.map(p=>[p.competition,'background'])),{}),{type:'advance',through:'2027-06-01'})
       for(const pack of asian)assert(api.current(season,pack.competition).complete,pack.competition+' draw '+seed)
       const e=api.current(season,'AFC.elite')
       for(const f of e.fixtures.filter(f=>['West','East'].includes(f.stage)))assert.notEqual(e.clubs[f.home].association,e.clubs[f.away].association)
     }
     assert.equal(edition('CCAF.central').movements.length,6)
     assert.equal(edition('CCAF.caribbean').movements.length,3)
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
   const testTable={competition:'TEST.1',season:'2026',table:members.map(club=>({club})),complete:false}
   const cal={editions:[testTable],clubs,input:{seed:2}}
   plan.slots[0].passDown=true
   const linked={...plan,competition:'CONM.lib',domestic:{league:{competition:'TEST.1',season:'2026',result:'table'}},licensed:members.slice(1),excluded:[members[1]]}
   assert.equal(resolveContinentalAccess(cal,packs[0],linked),undefined)
   testTable.complete=true
   assert.deepEqual(resolveContinentalAccess(cal,packs[0],linked).map(x=>x.club),members.slice(2))
   // Stress both preliminary rounds and the byes on an explicit test field.
   const caf=structuredClone(packs.find(p=>p.competition==='CAF.cl'))
   const cafIds=Object.keys(caf.clubs).filter(id=>caf.global.confederations[id]==='CAF')
   const counts={}
   const participants=cafIds.filter(id=>{
     const a=caf.clubs[id].association
     counts[a]=(counts[a]??0)+1
     return counts[a]<=6
   }).slice(0,34)
   assert.equal(participants.length,34)
   caf.continental.access=[{competition:'CAF.cl',year:2027,confederation:'CAF',policy:'explicit-frozen-scenario',
     expected:34,ruleSource:'QA only',pools:[{id:'test',kind:'regional',members:participants,expected:34,source:'QA only',complete:true,settledOrder:participants}],
     slots:participants.map((_,i)=>({pool:'test',rank:i+1,source:'QA only',passDown:false,stage:i<4?'preliminary':'second'}))}]
   const africa=toEnd(api.create([caf],81,{'CAF.cl':'background'},{}))
   audit(africa)
   const final=which(africa,'CAF.cl','2026-27')
   assert.equal(final.fixtures.filter(f=>f.stage==='First preliminary').length,4)
   assert.equal(final.fixtures.filter(f=>f.stage==='Second preliminary').length,32)
   assert(final.complete)
   const pro=structuredClone(packs.find(p=>p.competition==='OFC.pro'))
   const licensed=Object.keys(edition('OFC.pro').clubs)
   pro.continental.access=[2027,2028].map(year=>({
     competition:'OFC.pro',year,confederation:'OFC',policy:'explicit-frozen-scenario',expected:8,ruleSource:'QA only',
     pools:[{id:'pros',kind:'licensed',members:licensed,expected:8,source:'QA only',complete:true,settledOrder:licensed}],
     slots:licensed.map((_,i)=>({rank:i+1,pool:'pros',stage:'league_stage',source:'QA only',passDown:false}))
   }))
   const multi=api.apply(api.create([pro],11,{'OFC.pro':'background'},{}),{type:'advance',through:'2028-06-30'})
   audit(multi)
   assert.deepEqual(multi.editions.map(e=>e.fixtures.length),[72,63,63])
   assert(multi.editions.every(e=>e.complete))
   const timeline=saves.create('Continental',start,packs,settings,19,saves.currentEloPolicy)
   const live=await saves.startSimulation(timeline,db,false)
   const played=saves.change(live,{type:'advance',through:'2026-12-31'})
   saves.validate(played)
   audit(played.snapshot.simulation.state)
   console.log(start,'calendar, access, brackets, independent play, save replay and rollover PASS')
   db.close()
 }
}finally{globalThis.fetch=old;await server.close()}
