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
   const hosts=domestic?['KSA','UAE','THA','QAT','ALG','GHA','NGA','RSA',...(jan?['MAR','TUN']:['JPN'])]:[]
   const codes=['CAF.cl','CAF.cc','AFC.elite','AFC.two','AFC.challenge']
   const settings=resolveSelection(Object.fromEntries([...codes,'OFC.pro',...hosts.map(a=>a+'.1')].map(c=>[c,'background'])),start)
   const db=new ClubDatabase()
   const packs=await db.load(start,settings)
   const challenge=packs.find(p=>p.competition==='AFC.challenge')
   const {pools,licences}=challenge.continental.regional
   for(const [host,names] of [['MNG',['Central Stallions']],['MYA',['Dagon Star United','Mahar United',...(jan?['Dagon Port']:[])]]]){
     for(const name of names){
       const id=pools[host].find(id=>challenge.clubs[id]?.name===name)
       assert(id&&licences[host][id]==='ACGL',name+' Challenge licence')
     }
   }
   for(let seed=1;seed<=(domestic?2:12);seed++){
     const init=create(packs,seed,settings,{domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:currentEloPolicy})
     const advance=(s,through='2029-06-30')=>apply(s,{type:'advance',through})
     const end=advance(init)
     const find=(code,label)=>end.editions.find(e=>e.competition===code&&e.season===label)
     const used=new Set()
     for(const e of end.editions)for(const f of e.fixtures)for(const id of [f.home,f.away]){
       const key=id+'/'+f.date
       assert(!used.has(key),'double booking '+key+' '+e.competition)
       used.add(key)
     }
     for(const label of ['2026-27','2027-28','2028-29'])for(const code of codes){
       const e=find(code,label)
       if(domestic&&jan&&label==='2026-27'){assert(e.deferred);continue}
       assert(e.complete&&!e.deferred,[start,seed,code,label,...e.warnings].join(' '))
       if(code==='CAF.cl'||code==='CAF.cc'||code==='AFC.elite'){
         const previous=find(code,({'2026-27':'2025-26','2027-28':'2026-27','2028-29':'2027-28'})[label])
         if(previous.complete&&label!=='2026-27'&&!(code==='CAF.cc'&&find('CAF.cl',label).clubs[previous.champion]))
           assert(e.globalQualification.some(q=>q.club===previous.champion&&q.source.includes('titleholder')),code+' lost holder '+label)
       }
       if(!domestic&&jan&&label==='2026-27'&&code.startsWith('AFC')){
         const licences=packs.find(p=>p.competition===code).continental.regional.licences
         for(const q of e.globalQualification){
           const list=licences[e.clubs[q.club].association]
           if(list)assert.equal(list[q.club],code==='AFC.challenge'&&e.clubs[q.club].association!=='IDN'?'ACGL':'ACLE_ACL2')
         }
       }
       if(code.startsWith('CAF')){
         const other=find('CAF.cl',label)
         if(code==='CAF.cc')assert(e.globalQualification.every(q=>!other.clubs[q.club]))
         if(label==='2026-27')assert(e.globalQualification.every(q=>/CAF entry recorded|Provisional licence/.test(q.source)))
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
     const end=apply(init,{type:'advance',through:'2029-12-31'})
     const find=(code,label)=>end.editions.find(e=>e.competition===code&&e.season===label)
     for(const host of jan?['BRA']:ocean){
       const next=find(jan?'CONM.lib':'OFC.cl','2029')
       assert(next.complete&&next.clubs[find(host+'.1','2028').champion],host+' 2029')
       const league=find(host+'.1','2027')
       const cup=find(jan?'CONM.lib':'OFC.cl','2028')
       assert(league.complete&&cup.complete&&cup.clubs[league.champion],host+' rollover')
       assert(cup.globalQualification.some(q=>q.source.includes(host+'.1/2027')))
     }
     console.log('PASS 2028 domestic sources',jan?'BRA':ocean.join(','))
   }
   const north=resolveSelection({'CCAF.cc':'background',...(domestic?{'CAN.1':'background',...(jan?{'JAM.1':'background'}:{})}:{})},start)
   const northPacks=await db.load(start,north)
   const original=create(northPacks,29,north,{domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:currentEloPolicy})
   const finish=s=>apply(s,{type:'advance',through:'2029-12-31'})
   if(!domestic){
     const old=structuredClone(northPacks)
     for(const pack of old){
       delete pack.continental.pathways
       delete pack.continental.regionalPools
     }
     const legacy=finish(create(old,29,north,{}))
     assert(legacy.editions.find(e=>e.competition==='CCAF.cc'&&e.season==='2028').deferred)
     clubEngine.validate(JSON.parse(JSON.stringify(legacy)),start,north)
   }
   const final=finish(original)
   const find=(code,year)=>final.editions.find(e=>e.competition===code&&e.season===String(year))
   for(const year of [2027,2028,2029]){
     const cup=find('CCAF.cc',year)
     assert(cup.complete&&!cup.deferred,[year,...cup.warnings].join(' '))
     assert.equal(new Set(cup.globalQualification.map(r=>r.club)).size,27)
     for(const code of ['CCAF.central','CCAF.caribbean']){
       const region=find(code,year-1)
       assert(region.complete&&region.movements.every(m=>cup.clubs[m.club]))
     }
     if(domestic){
       const league=find('CAN.1',year-1)
       assert(league.complete&&cup.clubs[league.champion]&&cup.clubs[league.table[0].club])
       assert.equal(cup.globalQualification.filter(r=>r.source.includes('CAN.1/'+(year-1))).length,2)
       if(!jan)continue // I3 only registers Jamaica at the January start.
       const jam=find('JAM.1',(year-1)+'-'+String(year).slice(-2))
       const title=jam.fixtures.find(f=>f.stage==='title-final')
       const caribbean=find('CCAF.caribbean',year)
       assert.equal(caribbean.globalQualification.filter(q=>q.source.includes('JAM.1/')).length,3)
       assert(caribbean.splits.flat().includes(title.home)&&caribbean.splits.flat().includes(title.away))
     }
   }
   const saved=JSON.parse(JSON.stringify(apply(original,{type:'advance',through:'2027-06-15'})))
   clubEngine.validate(saved,start,north)
   assert.deepEqual(finish(saved).editions,final.editions)
   console.log('PASS',start,'Concacaf 2027-29, duplicate routes and save replay')
   db.close()
 }
}finally{await server.close()}
