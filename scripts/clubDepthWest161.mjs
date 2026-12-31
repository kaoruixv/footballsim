import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {validatePack,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {reserveIdentity}=await server.ssrLoadModule('/src/engine/club/reserveIdentity.ts')
  assert.equal(reserveIdentity('west-FRA-e6e78931e04000940ab6').parent,'6455a41308b88989fe9a')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const start='2026-07-01', jan='2026-01-01'
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v9',reservePolicy:'reserves-v2',eligibilityPolicy:'final-parent-v1'}
  for(const [host,count,sizes,exchange] of [['FRA',3,[16,16,17],3],['ITA',9,Array(9).fill(18),9],['NED',2,[18,18],2]]){
    const added=expansionEntries(start).filter(e=>e.competition.startsWith(host+'.4.')).sort((a,b)=>a.competition.localeCompare(b.competition))
    assert.equal(added.length,count);assert.deepEqual(added.map(e=>e.teams),sizes)
    for(const {competition:c} of added){
      assert.equal(generatedEntries(start,true).filter(e=>e.competition===c).length,1)
      assert(!expansionPack(jan,c),'Existing January core pack must not be replaced')
      const p=validatePack(expansionPack(start,c),start,c)
      assert.equal(p.status,'retrospective_membership_only');assert.equal(p.results.length,0)
      assert(p.rules.sources.length>0)
      if(c==='ITA.4.g'){
        const club=p.clubs['west-ITA-82cf6aab2b230fde16c9'];assert.equal(club.elo,null);assert.equal(club.estimate,1336);assert.equal(club.expansionPrior,'peer-v1')
      }
    }
    const requested=Object.fromEntries(added.map(e=>[e.competition,'detailed']))
    const settings=Object.fromEntries(Object.entries(resolveSelection(requested,start)).filter(([c])=>c.startsWith(host+'.')&&/^\w{3}\.[1-4](?:\.|$)/.test(c)))
    assert(added.every(e=>settings[e.competition]==='detailed'))
    const packs=Object.keys(settings).map(c=>validatePack(expansionPack(start,c)??JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${c}.json`)),start,c))
    const all=packs.flatMap(p=>Object.keys(p.clubs))
    assert.equal(new Set(all).size,all.length,'Duplicate opening membership '+host)
    const initial=create(packs,73,settings,options)
    const end=apply(initial,{type:'advance',through:'2028-07-01'})
    const edition=(code,y)=>end.editions.find(e=>e.competition===code&&e.season===`${y}-${String(y+1).slice(-2)}`)
    for(const y of [2026,2027]){
      const low=added.map(e=>edition(e.competition,y)), high=end.editions.filter(e=>e.competition.startsWith(host+'.3')&&e.season===`${y}-${String(y+1).slice(-2)}`)
      const up=low.flatMap(e=>e.movements.filter(m=>m.kind==='promotion'&&m.target.startsWith(host+'.3')))
      const down=high.flatMap(e=>e.movements.filter(m=>m.kind==='relegation'&&m.target.startsWith(host+'.4')))
      assert(low.every((e,i)=>e.complete&&e.table?.length===sizes[i]),'Incomplete played league '+host+' '+y+' '+JSON.stringify(low.map(e=>({code:e.competition,complete:e.complete,rows:e.table?.length,clubs:Object.keys(e.clubs).length}))))
      const final=low.flatMap(e=>e.fixtures).filter(f=>f.stage==='regional-final')
      if(host==='NED'){
        assert.equal(final.length,2,'Dutch senior playoff final must be played')
        assert(up.length===exchange||up.length===exchange+1,'Dutch two direct places plus possible playoff winner')
        assert.equal(down.length,up.length,'Dutch reciprocal movement')
      }else{assert.equal(up.length,exchange,host+' promoted count');assert.equal(down.length,exchange,host+' relegated count')}
      for(const m of [...up,...down])assert(edition(m.target,y+1)?.table?.some(r=>r.club===m.club)??!!edition(m.target,y+1)?.clubs[m.club],`Missing next-season ${m.target} ${m.club}`)
      const next=end.editions.filter(e=>Object.hasOwn(settings,e.competition)&&e.season===`${y+1}-${String(y+2).slice(-2)}`).flatMap(e=>e.table?.map(r=>r.club)??Object.keys(e.clubs))
      assert.equal(new Set(next).size,next.length,'Duplicate rollover membership '+host)
    }
    const replay=apply(apply(initial,{type:'advance',through:'2027-07-01'}),{type:'advance',through:'2028-07-01'})
    assert.deepEqual(replay.editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    console.log('PASS',host,`${count} restored fields, ${sizes.reduce((a,b)=>a+b)} placements; two reciprocal rollovers and deterministic replay`)
  }
}finally{await server.close()}
