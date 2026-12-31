import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {italianFeederCodes,italianFeederDirectory,italianFeederRegion,italianCommittee}=await server.ssrLoadModule('/src/engine/club/italyFeederData161.ts')
 const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
 const upperCodes=Array.from({length:9},(_,i)=>'ITA.4.'+'abcdefghi'[i])
 for(const start of ['2026-01-01','2026-07-01']){
  const settings=Object.fromEntries(Object.entries(resolveSelection({'ITA.4.a':'detailed'},start)).filter(([c])=>/^ITA\.\d/.test(c)))
  assert(italianFeederCodes.every(c=>settings[c]==='database-only'))
  const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+c+'.json')),start,c))
  const pools=packs.filter(p=>italianFeederCodes.includes(p.competition)),directory=italianFeederDirectory(start)
  assert.equal(pools.length,28);assert(pools.every(p=>Object.keys(p.clubs).length===3&&!p.results.length))
  assert.equal(directory.length,87)
  const initialIds=packs.flatMap(p=>Object.keys(p.clubs))
  assert.equal(new Set([...initialIds,...directory.map(c=>c.id)]).size,initialIds.length+directory.length)
  for(const p of pools)for(const id of Object.keys(p.clubs))assert.equal(italianFeederRegion(id),italianCommittee(p.competition))
  for(const id of initialIds)assert(italianFeederRegion(id),id)
  assert.equal(expansionEntries(start).filter(e=>italianFeederCodes.includes(e.competition)).length,28)
  const initial=create(packs,74,settings,options),end=apply(initial,{type:'advance',through:'2029-07-01'})
  const get=(state,c,y)=>state.editions.find(e=>e.competition===c&&e.season===y+'-'+String(y+1).slice(-2))
  if(start==='2026-01-01')assert(italianFeederCodes.every(c=>get(end,c,2025)?.deferred&&!get(end,c,2025)?.movements.length))
  let replenished=0
  for(const y of [2026,2027,2028]){
   const upper=upperCodes.map(c=>get(end,c,y)),lower=italianFeederCodes.map(c=>get(end,c,y)),nextU=upperCodes.map(c=>get(end,c,y+1)),nextL=italianFeederCodes.map(c=>get(end,c,y+1))
   const up=lower.flatMap(e=>e?.movements.filter(m=>m.kind==='promotion')??[])
   const down=end.editions.filter(e=>e.season===y+'-'+String(y+1).slice(-2)&&/^ITA\.[34]\./.test(e.competition)).flatMap(e=>e.movements.filter(m=>m.kind==='relegation'&&italianFeederCodes.includes(m.target)))
   const fixtures=upper.flatMap(e=>e?.fixtures??[])
   assert.equal(up.length,36,JSON.stringify(upper.map(e=>e.warnings)));assert.equal(down.length,36)
   assert.equal(fixtures.filter(f=>f.stage==='eccellenza-cup-triangle').length,9)
   assert.equal(fixtures.filter(f=>f.stage==='eccellenza-cup-first').length,10)
   assert.equal(fixtures.filter(f=>f.stage==='eccellenza-cup-quarter').length,8)
   assert.equal(fixtures.filter(f=>f.stage==='eccellenza-cup-semi').length,4)
   assert.equal(fixtures.filter(f=>f.stage==='eccellenza-cup-final').length,1)
   assert.equal(fixtures.filter(f=>f.stage==='eccellenza-runner-first').length,28)
   assert.equal(fixtures.filter(f=>f.stage==='eccellenza-runner-final').length,14)
   const cup=fixtures.find(f=>f.stage==='eccellenza-cup-final')
   const champions=lower.map(g=>g.movements.find(m=>m.kind==='promotion').club)
   const runnerWinners=fixtures.filter(f=>f.stage==='eccellenza-runner-final'&&f.leg===2).map(f=>f.winner)
   const cupAdmission=champions.includes(cup.winner)?(cup.winner===cup.home?cup.away:cup.home):cup.winner
   assert.equal(new Set([...champions,...runnerWinners,cupAdmission]).size,36)
   assert.deepEqual(up.map(m=>m.club).sort(),[...champions,...runnerWinners,cupAdmission].sort())
   assert(cup.neutral&&!cup.directKicks)
   assert(fixtures.filter(f=>/^eccellenza-cup-(first|quarter|semi)$/.test(f.stage)&&f.leg===2).every(f=>f.directKicks))
   assert(fixtures.filter(f=>/^eccellenza-runner-/.test(f.stage)&&f.leg===2).every(f=>!f.directKicks&&!f.awayGoalsRule))
   assert(lower.every(e=>e.fixtures.length===0&&!e.table&&!e.champion&&e.movements.some(m=>m.kind==='promotion')))
   for(const g of upper){
    const relegated=g.feederDecision.relegated
    assert.equal(relegated.length,4)
    assert(g.table.slice(-2).every(r=>relegated.includes(r.club)))
    for(const [a,b] of [[12,15],[13,14]]){
     const [high,low]=[g.table[a],g.table[b]],f=g.fixtures.find(f=>f.tie?.startsWith('eccellenza-retention.')&&f.home===high.club&&f.away===low.club)
     if(high.points-low.points>=8){assert(!f);assert(relegated.includes(low.club))}
     else{assert(f&&f.drawWinner===high.club&&!f.noExtraTime);assert(relegated.includes(f.winner===high.club?low.club:high.club))}
    }
   }
   assert(nextU.every(e=>e.table.length===18))
   for(const m of up){assert(nextU.find(e=>e.competition===m.target).table.some(r=>r.club===m.club));assert(!nextL.some(e=>e.clubs[m.club]))}
   for(const m of down){assert.equal(italianFeederRegion(m.club),italianCommittee(m.target));assert(nextL.find(e=>e.competition===m.target).clubs[m.club]);assert(!nextU.some(e=>e.table.some(r=>r.club===m.club)))}
   for(const e of nextL){assert(Object.keys(e.clubs).length>=3,start+' '+y+' '+e.competition);replenished+=Object.keys(e.clubs).filter(id=>directory.some(c=>c.id===id)).length;for(const id of Object.keys(e.clubs))assert.equal(italianFeederRegion(id),italianCommittee(e.competition))}
   const all=[...nextL.flatMap(e=>Object.keys(e.clubs)),...nextU.flatMap(e=>e.table.map(r=>r.club))];assert.equal(all.length,new Set(all).size)
  }
  assert(replenished>0,'At least one historically staged directory member must replenish its own pool')
  if(start==='2026-07-01'){
   const held=apply(create(packs,73,settings,options),{type:'advance',through:'2027-07-01'})
   const upper=upperCodes.map(c=>get(held,c,2026)),lower=italianFeederCodes.map(c=>get(held,c,2026))
   assert(upper.every(e=>e.warnings.some(w=>w.includes('both cup finalists are league champions'))))
   assert(lower.every(e=>!e.movements.length))
   assert.equal(upper.flatMap(e=>e.fixtures).filter(f=>f.stage==='eccellenza-runner-final').length,14)
  }
  assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2029-07-01'}).editions,end.editions)
  clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
  console.log('PASS Italy',start,'regional pools, Cup and runner routes, playout/waiver, geographic identity and replay')
 }
}finally{await server.close()}
