import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 for(const start of ['2026-01-01','2026-07-01']){
  const hosts=start.endsWith('01-01')?['KSA','JOR','SGP','HKG','MAS','VIE','IDN','IRQ','IRN']:['KSA','VIE','IDN','IRQ']
  const codes=['AFC.elite','AFC.two','AFC.challenge',...hosts.map(h=>h+'.1')]
  const settings=resolveSelection(Object.fromEntries(codes.map(c=>[c,'background'])),start)
  const packs=await new ClubDatabase().load(start,settings)
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const state=apply(create(packs,61,settings,opts),{type:'advance',through:'2029-06-30'})
  const ed=(code,season)=>state.editions.find(e=>e.competition===code&&e.season===season)
  for(const host of hosts){
   const e=ed(host+'.1','2026-27')
   assert(e.complete)
   const routes=codes.slice(0,3).flatMap(c=>ed(c,'2027-28').globalQualification??[])
   const linked=routes.filter(r=>r.source.includes(host+'.1/2026-27'))
   assert(linked.length,host+' missing played source')
   assert(linked.every(r=>e.clubs[r.club]&&e.clubs[r.club].association===host),host+' incorrect eligible affiliation')
  }
  const cup=ed('KSA.Cup','2026-27')
  if(cup.complete){
   const access=ed('AFC.two','2027-28').globalQualification.filter(q=>q.source.includes('KSA.Cup/2026-27'))
   if(ed('KSA.1','2026-27').clubs[cup.champion])assert(access.length,'missing Saudi senior cup priority')
  }
  clubEngine.validate(JSON.parse(JSON.stringify(state)),state.start,state.settings)
  console.log('PASS',start,hosts.join(','),'played top-flight access, guest exclusion, senior cup priority and save')
 }
 {
  const start='2026-07-01'
  const settings=resolveSelection({'KOR.1':'background','KOR.Cup':'background','AFC.elite':'background','AFC.two':'background','AFC.challenge':'background'},start)
  const packs=await new ClubDatabase().load(start,settings)
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const state=apply(create(packs,61,settings,opts),{type:'advance',through:'2029-06-30'})
  const league=state.editions.find(e=>e.competition==='KOR.1'&&e.season==='2027')
  const cup=state.editions.find(e=>e.competition==='KOR.Cup'&&e.season==='2027-28')
  assert(league.complete&&cup.complete)
  const routes=state.editions.filter(e=>['AFC.elite','AFC.two'].includes(e.competition)&&e.season==='2028-29').flatMap(e=>e.globalQualification??[])
  const korean=routes.filter(q=>q.source.includes('KOR.1/2027'))
  assert(korean.length&&korean.every(q=>league.clubs[q.club]&&league.clubs[q.club].name!=='Gimcheon Sangmu'))
  if(league.clubs[cup.champion])assert(korean.some(q=>q.source.includes('KOR.Cup/2027-28')))
  clubEngine.validate(JSON.parse(JSON.stringify(state)),state.start,state.settings)
  console.log('PASS Korea Cup priority and military club licensing exclusion from played I5 access')
 }
}finally{await server.close()}
