import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
try{
 const load=p=>server.ssrLoadModule('/src/'+p)
 const {ClubDatabase}=await load('club/database.ts')
 const {create,apply,defaultDomesticVersion,clubEngine}=await load('engine/club/index.ts')
 const {resolveSelection}=await load('club/bridge.ts')
 const {currentEloPolicy}=await load('club/saves.ts')
 const {continentalRanking,continentalSeasonScores,coefficientAccess}=await load('engine/club/global/coefficients.ts')
 const {centralPerformance,centralQuotas}=await load('engine/club/global/january.ts')
 const {GlobalCoefficients,CentralAccess}=await load('club/GlobalCoefficients.tsx')
 const club=(association)=>({association})
 const clubs={a:club('AAA'),b:club('BBB')}
 const central={complete:true,clubs:{x:club('CRC'),y:club('CRC'),z:club('HON'),w:club('GUA')},fixtures:[{stage:'final',home:'x',away:'y',score:{hg:1,ag:0}},{stage:'SF',home:'x',away:'z',score:{hg:1,ag:0}},{stage:'SF',home:'y',away:'w',score:{hg:2,ag:0}}]}
 assert.deepEqual(centralPerformance(central),['CRC','HON'])
 assert.equal(Object.values(centralQuotas(['CRC','HON'])).reduce((a,b)=>a+b),20)
 const e={competition:'AFC.elite',clubs,fixtures:[{home:'a',away:'b',stage:'West',score:{hg:2,ag:1,regulation:[1,1]}},{home:'a',away:'b',stage:'West',score:{hg:1,ag:0}}]}
 assert.deepEqual(continentalSeasonScores('AFC',[e]),{AAA:7,BBB:4})
 assert.deepEqual(continentalSeasonScores('AFC',[{competition:'AFC.challenge',clubs,fixtures:[{home:'a',away:'b',stage:'West preliminary',score:{hg:1,ag:0}}]}]),{AAA:.6,BBB:.5})
 const caf={competition:'CAF.cl',clubs,champion:'a',fixtures:[{home:'a',away:'b',stage:'final',score:{hg:1,ag:0}}]}
 assert.deepEqual(continentalSeasonScores('CAF',[caf]),{AAA:6,BBB:5})
 assert.equal(continentalRanking('AFC','2026-01-01',[],2025,['KSA']).rows[0].points,119.957)
 assert.equal(continentalRanking('AFC','2026-07-01',[],2026,['KSA']).rows[0].points,132.545)
 assert.equal(continentalRanking('CAF','2026-01-01',[],2025,['EGY']).rows[0].points,190.5)
 assert(!continentalRanking('AFC','2026-01-01',[],2026,['KSA']).complete)
 for(const start of ['2026-01-01','2026-07-01']){
  const db=new ClubDatabase()
  const settings=resolveSelection({'AFC.elite':'background','AFC.two':'background','AFC.challenge':'background','CAF.cl':'background','CAF.cc':'background','CCAF.central':'background'},start)
  const packs=await db.load(start,settings)
  const initial=create(packs,31,settings,{domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:currentEloPolicy})
  const advance=(s,through)=>apply(s,{type:'advance',through})
  const end=advance(initial,'2030-06-30')
  for(const region of ['AFC','CAF']){
   const p=packs.find(p=>p.competition.startsWith(region+'.'))
   const base=p.continental.regional
   const year=region==='AFC'?2029:2028
   const dynamic=coefficientAccess(base,start,end.editions,year)
   assert(dynamic.dynamic,region+' dynamic policy not active')
   const original=coefficientAccess({...base,coefficientPolicy:undefined},start,end.editions,year)
   // A season may legitimately leave the same top 12 after the latest I2
   // calibration. Verify the actual ranked set and exercise a contrasting
   // pinned allocation, not an incidental difference for a single seed.
   if(region==='CAF'){
    const ranked=dynamic.groups[0].rows.filter(r=>Object.values(base.caf).every(v=>v[r.host])&&base.pools[r.host]?.length>=4).slice(0,12).map(r=>r.host).sort()
    for(const code of ['CAF.cl','CAF.cc'])assert.deepEqual(Object.keys(dynamic.caf[code]).filter(h=>dynamic.caf[code][h]===2).sort(),ranked)
    const alternate=structuredClone(base)
    const top=ranked[0],outside=dynamic.groups[0].rows.find(r=>!ranked.includes(r.host)&&Object.values(base.caf).every(v=>v[r.host])&&base.pools[r.host]?.length>=4)?.host
    assert(outside)
    for(const code of ['CAF.cl','CAF.cc']){
     alternate.caf[code]={...dynamic.caf[code],[top]:1,[outside]:2}
    }
    assert.notDeepEqual(alternate.caf,dynamic.caf)
    assert.deepEqual(coefficientAccess(alternate,start,end.editions,year).caf,dynamic.caf)
   }else assert.notDeepEqual(dynamic.allocation,original.allocation,region+' no changes')
   if(region==='CAF')for(const code of ['CAF.cl','CAF.cc']){
    assert.equal(Object.values(dynamic.caf[code]).filter(n=>n===2).length,12)
    assert.equal(Object.values(dynamic.caf[code]).reduce((a,b)=>a+b),Object.values(original.caf[code]).reduce((a,b)=>a+b))
    const e=end.editions.find(e=>e.competition===code&&e.season==='2027-28')
    const counts={}
    for(const id of e.globalQualification.map(q=>q.club)){const host=e.clubs[id].association;counts[host]=(counts[host]??0)+1}
    assert.deepEqual(counts,dynamic.caf[code])
   }else for(const zone of ['West','East']){
    const total=alloc=>Object.values(alloc[zone]).reduce((sum,row)=>sum.map((n,i)=>n+row[i]),[0,0,0,0,0,0])
    assert.deepEqual(total(dynamic.allocation),total(original.allocation))
   }
   for(const edition of end.editions.filter(e=>e.competition.startsWith(region+'.')&&Number(e.season.slice(0,4))>=year-1&&Number(e.season.slice(0,4))<2030)){
    assert(edition.complete&&!edition.deferred,[start,edition.competition,edition.season,...edition.warnings].join(' '))
    const ids=edition.globalQualification.map(q=>q.club)
    assert.equal(ids.length,new Set(ids).size)
    assert(edition.globalQualification.some(q=>q.source.includes('association coefficients')),edition.competition+' missing provenance')
   }
   const html=renderToStaticMarkup(createElement(GlobalCoefficients,{region,packs,state:end}))
   assert(html.includes(region+' association coefficients')&&html.includes('Weighted total'))
   if(region==='AFC')assert(html.includes('Elite playoff')&&html.includes('West'))
   else assert(html.includes('>CL<')&&html.includes('>CC<'))
  }
  for(let year=2027;year<=2029;year++){
   const previous=end.editions.find(e=>e.competition==='CCAF.central'&&e.season===String(year-1))
   const current=end.editions.find(e=>e.competition==='CCAF.central'&&e.season===String(year))
   const extras=centralPerformance(previous)
   assert(current.complete&&extras)
   const counts={}
   for(const q of current.globalQualification){const host=current.clubs[q.club].association;counts[host]=(counts[host]??0)+1}
   assert.deepEqual(counts,centralQuotas(extras))
  }
  assert(renderToStaticMarkup(createElement(CentralAccess,{packs,state:end})).includes('CONCACAF regional access'))
  const stepped=advance(advance(advance(initial,'2027-06-30'),'2028-06-30'),'2030-06-30')
  assert.deepEqual(stepped.editions,end.editions)
  clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  const legacyPacks=structuredClone(packs)
  for(const p of legacyPacks)if(p.continental?.regional)delete p.continental.regional.coefficientPolicy;else if(p.continental)delete p.continental.centralPerformance
  const legacy=advance(create(legacyPacks,31,settings,initial.options),'2030-06-30')
  assert(legacy.editions.every(e=>!e.globalQualification?.some(q=>q.source.includes('association coefficients'))))
  assert.deepEqual(end.editions.filter(e=>e.season==='2025-26'),legacy.editions.filter(e=>e.season==='2025-26'))
  db.close()
  console.log('PASS',start,'archive, ranking, changing slots, qualification, SSR, both replay paths and legacy opt-out')
 }
}finally{await server.close()}
