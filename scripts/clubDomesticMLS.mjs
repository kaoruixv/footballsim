import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {create,apply,clubEngine,defaultDomesticVersion,seasonBoundary,current}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {mlsGroups}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {mlsSchedule,mlsContinentalOrder}=await server.ssrLoadModule('/src/engine/club/mls.ts')
 const code='USA.1'
 const options={domesticPolicy:'selective-v9',domesticVersion:defaultDomesticVersion,fixturePolicy:'future-template-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
  const settings={[code]:'background'}
  const packs=await new ClubDatabase().load(start,settings)
  const ids=Object.keys(packs[0].clubs)
  assert.equal(ids.length,30)
  assert.equal(ids.filter(id=>packs[0].clubs[id].association==='CAN').length,3)
  const initial=create(packs,381,settings,options)
  const end=apply(initial,{type:'advance',through:'2029-07-01'})
  assert.deepEqual(end.editions.map(e=>e.season),['2026','2027','2027-28','2028-29','2029-30'])
  for(const e of end.editions.slice(0,-1)){
   if(start==='2026-07-01'&&e.season==='2026')assert.equal(e.fixtures.filter(f=>f.source==='historical').length,218)
   assert(e.complete,e.season+' incomplete');assert(e.champion&&e.supportersShield)
   assert.equal(e.supportersShield,e.table[0].club)
   assert.deepEqual(mlsContinentalOrder(e,'champion'),[e.champion])
   assert.deepEqual(mlsContinentalOrder(e,'shield'),[e.supportersShield])
   assert.deepEqual(mlsContinentalOrder(e,'table'),e.table.map(r=>r.club))
   const other=mlsContinentalOrder(e,'conference-winner')
   if(e.season.includes('-'))assert.equal(other,undefined)
   else assert(other?.length===1&&other[0]!==e.supportersShield)
   assert.equal(e.movements.length,0)
   const winter=e.season.includes('-'),sprint=e.season==='2027',n=sprint?14:34
   const groups=Object.values(mlsGroups(start,winter))
   const regular=e.fixtures.filter(f=>f.stage==='league')
   assert.equal(regular.length,15*n)
   assert.equal(new Set(regular.map(f=>f.home+'/'+f.away)).size,regular.length)
   for(const row of e.table){
    const id=row.club,g=groups.find(g=>g.includes(id))
    const host=regular.filter(f=>f.home===id),away=regular.filter(f=>f.away===id)
    assert.equal(host.length,n/2,e.season+' home '+id);assert.equal(away.length,n/2)
    assert.equal(host.filter(f=>g.includes(f.away)).length,sprint?7:winter?5:14)
    assert.equal(away.filter(f=>g.includes(f.home)).length,sprint?7:winter?5:14)
    if(winter)for(const other of groups.filter(x=>x!==g)){assert.equal(host.filter(f=>other.includes(f.away)).length,3);assert.equal(away.filter(f=>other.includes(f.home)).length,3)}
    assert.equal(row.played,n)
    const dates=e.fixtures.filter(f=>f.home===id||f.away===id).map(f=>f.date)
    assert.equal(new Set(dates).size,dates.length)
   }
   if(winter){
    const qualifiers=new Set(e.fixtures.filter(f=>f.stage==='R16').flatMap(f=>[f.home,f.away]))
    assert.equal(qualifiers.size,16)
    for(const t of Object.values(e.phaseTables))assert(qualifiers.has(t[0].club))
    assert.equal(e.fixtures.filter(f=>f.stage==='R16').length,16)
    assert.equal(e.fixtures.filter(f=>f.stage==='QF').length,8)
   }else if(sprint){
    assert.equal(e.fixtures.filter(f=>f.stage==='QF').length,8)
    assert.equal(e.fixtures.filter(f=>f.stage==='wild-card'||f.stage==='round-one').length,0)
   }else{
    assert.equal(e.fixtures.filter(f=>f.stage==='wild-card').length,2)
    const series=e.fixtures.filter(f=>f.stage==='round-one')
    assert(series.length>=16&&series.length<=24&&series.every(f=>f.directKicks&&f.winner))
   }
  }
  const [a,b]=[2027,2028].map(y=>mlsSchedule(Object.values(mlsGroups(start,true)),y,true).flat())
  const groupOf=id=>Object.values(mlsGroups(start,true)).findIndex(g=>g.includes(id))
  const reversed=new Set(b.map(f=>f.away+'/'+f.home))
  assert(a.filter(f=>groupOf(f.home)!==groupOf(f.away)).every(f=>reversed.has(f.home+'/'+f.away)))
  const sprintState=apply(initial,{type:'advance',through:'2027-06-01'})
  assert.equal(seasonBoundary(current(sprintState,code)),'2027-07-01')
  const advanced=apply(sprintState,{type:'advanceSeason',competition:code,season:'2027'})
  assert.equal(current(advanced,code).season,'2027-28')
  assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,end.editions)
  clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  console.log('PASS',start,'MLS multi-season / schedule / closed league / save')
 }
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const all=['USA.2','USA.3','USA.3.nextpro']
 for(const start of ['2026-01-01','2026-07-01']){
  for(const [i,code] of all.entries()){
   assert.deepEqual(resolveSelection({[code]:'background'},start),{[code]:'background'})
   const settings={[code]:'background'}
   const initial=create(await new ClubDatabase().load(start,settings),473,settings,options)
   const end=apply(initial,{type:'advance',through:'2028-12-01'})
   const count=[30,32,28][i]
   for(const e of end.editions){
    if(start==='2026-07-01'&&e.season==='2026'){assert(e.deferred&&!e.champion&&!e.table);continue}
    assert(e.complete,e.competition+' '+e.season)
    assert(e.regularSeasonWinner&&e.champion)
    assert.equal(e.movements.length,0)
    for(const row of e.table){
     assert.equal(row.played,count,e.competition+' '+row.club)
     for(const side of ['home','away'])assert.equal(e.fixtures.filter(f=>f.stage==='league'&&f[side]===row.club).length,count/2)
    }
    if(i===2){
     const tied=e.fixtures.filter(f=>f.stage==='league'&&f.score.hg===f.score.ag)
     assert(tied.length&&tied.every(f=>f.score.kicks&&f.winner))
     assert.equal(e.table.reduce((s,r)=>s+r.points,0),e.fixtures.filter(f=>f.stage==='league').length*3)
     assert.equal(e.fixtures.filter(f=>f.stage==='play-in').length,2)
     assert.equal(Object.values(e.clubs).filter(c=>c.association==='CAN').length,2)
    }
   }
   clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
   console.log('PASS',start,code,'independent league / schedule / save')
  }
 }
}finally{await server.close()}
