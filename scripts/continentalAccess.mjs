import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {create,apply,defaultDomesticVersion,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {currentEloPolicy}=await server.ssrLoadModule('/src/club/saves.ts')
 const domestic=process.argv.includes('--domestic')
 for(const start of ['2026-01-01','2026-07-01']){
   const jan=start==='2026-01-01'
   const hosts=domestic?['KSA','UAE','THA','QAT',...(jan?['MAR','TUN']:['JPN'])]:[]
   const codes=['CAF.cl','CAF.cc','AFC.elite','AFC.two','AFC.challenge']
   const settings=resolveSelection(Object.fromEntries([...codes,'OFC.pro',...hosts.map(a=>a+'.1')].map(c=>[c,'background'])),start)
   const db=new ClubDatabase()
   const packs=await db.load(start,settings)
   for(let seed=1;seed<=(domestic?2:12);seed++){
     const init=create(packs,seed,settings,{domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:currentEloPolicy})
     const advance=(s,through='2028-06-30')=>apply(s,{type:'advance',through})
     const end=advance(init)
     const find=(code,label)=>end.editions.find(e=>e.competition===code&&e.season===label)
     const used=new Set()
     for(const e of end.editions)for(const f of e.fixtures)for(const id of [f.home,f.away]){
       const key=id+'/'+f.date
       assert(!used.has(key),'double booking '+key+' '+e.competition)
       used.add(key)
     }
     for(const label of ['2026-27','2027-28'])for(const code of codes){
       const e=find(code,label)
       if(domestic&&jan&&label==='2026-27'){assert(e.deferred);continue}
       assert(e.complete&&!e.deferred,[start,seed,code,label,...e.warnings].join(' '))
       if(!domestic&&jan&&label==='2026-27'&&code.startsWith('AFC')){
         const licences=packs.find(p=>p.competition===code).continental.regional.licences
         for(const q of e.globalQualification){
           const list=licences[e.clubs[q.club].association]
           if(list)assert.equal(list[q.club],code==='AFC.challenge'?'ACGL':'ACLE_ACL2')
         }
       }
       if(code.startsWith('CAF')){
         assert.equal(e.globalQualification.length,code==='CAF.cl'?61:56)
         assert.equal(e.fixtures.filter(f=>f.stage==='Second preliminary').length,32)
       }
       for(const m of e.movements)assert(find(m.target,label).clubs[m.club],[seed,code,label,m.target,find(m.target,label).warnings.at(-1)].join(' '))
     }
     for(const host of hosts){
       const live=find(host+'.1','2026-27')
       const pool=codes.flatMap(c=>find(c,'2027-28').globalQualification??[])
       const linked=pool.filter(q=>q.source.includes(host+'.1/2026-27'))
       assert(live.complete&&linked.length,host+' missing domestic source')
       assert(linked.every(q=>live.clubs[q.club]))
       assert(pool.some(q=>q.club===live.table[0].club),host+' champion missing')
     }
     const pro=find('OFC.pro','2027')
     assert(pro.complete&&pro.fixtures.length===63)
     const circuit=pro.fixtures.filter(f=>f.stage==='Circuit')
     assert.equal(circuit[0].date,'2027-01-22')
     assert.equal(circuit.at(-1).date,'2027-05-08')
     assert.equal(new Set(circuit.map(f=>f.home+'/'+f.away)).size,56)
     assert(!JSON.stringify(packs.find(p=>p.competition==='OFC.pro').continental).includes('2027-01-22'))
     assert.equal(pro.fixtures.at(-1).date,'2027-06-06')
     assert(pro.globalQualification.length===8&&pro.globalQualification.every(q=>q.status==='confirmed'&&q.knownBy==='2026-10-06'))
     assert(find('OFC.pro','2028').deferred)
     if(seed===1){
       const stepped=advance(advance(advance(advance(init,'2026-08-10'),'2027-06-30'),'2027-08-10'))
       assert.deepEqual(stepped.editions,end.editions)
       clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
     }
   }
   console.log('PASS',start,domestic?'I3 '+hosts.join(','):'12 seeded seasons','AFC/CAF, OFC licences, bookings and replay')
   if(domestic){
     const ocean=['FIJ','NCL','SOL','PNG']
     const selection=resolveSelection(jan?{'BRA.1':'background','CONM.sud':'background'}:
       {'OFC.cl':'background',...Object.fromEntries(ocean.map(host=>[host+'.1','background']))},start)
     const init=create(await db.load(start,selection),912,selection,{domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:currentEloPolicy})
     const end=apply(init,{type:'advance',through:'2028-12-31'})
     const find=(code,label)=>end.editions.find(e=>e.competition===code&&e.season===label)
     for(const host of jan?['BRA']:ocean){
       const league=find(host+'.1','2027')
       const cup=find(jan?'CONM.lib':'OFC.cl','2028')
       assert(league.complete&&cup.complete&&cup.clubs[league.champion],host+' rollover')
       assert(cup.globalQualification.some(q=>q.source.includes(host+'.1/2027')))
     }
     console.log('PASS 2028 domestic sources',jan?'BRA':ocean.join(','))
   }
   db.close()
 }
}finally{await server.close()}
