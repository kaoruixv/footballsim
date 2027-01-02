import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import delta from '../src/engine/club/datedLeagueScheduleV3.json' with {type:'json'}
import v2 from '../src/engine/club/datedLeagueScheduleV2.json' with {type:'json'}
import stages from '../src/engine/club/datedStageScheduleV3.json' with {type:'json'}

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
  globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {create,apply}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {datedLeagueFixtures,datedStageTemplate}=await server.ssrLoadModule('/src/engine/club/datedLeagueFixtures.ts')
  const db=new ClubDatabase(),start='2026-07-01'
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v8',fixturePolicy:'future-template-v1',schedulePolicy:'published-2027-v3',gapFillPolicy:'deterministic-v2'}
  for(const [key,rows] of Object.entries(delta)){
    const [code,season]=key.split('/')
    const settings={[code]:'background'}
    const packs=await db.load(start,settings)
    const previous=datedLeagueFixtures(start,code,season,{...options,schedulePolicy:'published-2027-v2',historicalCutoff:'2027-01-01'})
    assert.equal(previous.length,(v2[key]??[]).length,key+' V2 pin')
    for(const resultPolicy of ['europe-open-v8','europe-v8'])for(const cutoff of ['2027-01-01','2027-01-02']){
      const state=apply(create(packs,42,settings,{...options,resultPolicy,historicalCutoff:cutoff}),{type:'advance',through:cutoff==='2027-01-01'?'2026-12-31':'2027-01-01'})
      const e=state.editions.find(e=>e.competition===code&&e.season===season)
      assert(e,key)
      const matches=e.fixtures.filter(f=>f.stage==='league'&&f.counts)
      for(const [date,round,home,away,exact] of rows){
        const f=matches.find(f=>f.home===home&&f.away===away&&(f.date===date||f.originalDate===date)&&(round===null||f.round===round))
        assert(f,key+' missing source '+[date,round,home,away])
        assert(f.publishedPairing,key+' missing published pairing')
        if(f.date>=cutoff)assert(!f.score&&!f.historicalUnknown,key+' leaked future result')
        if(f.date===date)assert.equal(!!f.publishedDate,!!exact,key+' exact flag '+date)
      }
      const seen=new Set()
      for(const f of matches){
        assert(!f.historicalUnknown,key+' unresolved match')
        if(f.date>=cutoff){
          assert(!f.score,key+' future result')
          for(const id of [f.home,f.away]){
            const slot=f.date+'/'+id
            assert(!seen.has(slot),key+' double booking '+slot);seen.add(slot)
          }
        }
      }
    }
    console.log('PASS V3',key,rows.length,'source fixtures across dates and policies')
  }
  // In a four-leg league a generated round can share a number with a
  // published meeting of the same home/away pair. IDs and source provenance
  // must remain distinct without losing a match from the league quota.
  const swiss={'SUI.2':'background'},swissPacks=await db.load(start,swiss)
  let collisions=0
  for(const seed of [0,1,2,3,7,11,19,23,42,99])for(const resultPolicy of ['europe-open-v8','europe-v8']){
    const opts={...options,eloPolicy:'half-year-v13',resultPolicy,historicalCutoff:'2027-01-01'}
    const snapshot=()=>create(swissPacks,seed,swiss,opts)
    const state=snapshot(),matches=state.editions.find(e=>e.competition==='SUI.2'&&e.season==='2026-27').fixtures.filter(f=>f.stage==='league'&&f.counts)
    assert.equal(matches.length,180)
    assert.equal(new Set(matches.map(f=>f.id)).size,180)
    const directed=new Map()
    for(const f of matches){const pair=f.home+'/'+f.away;directed.set(pair,(directed.get(pair)??0)+1)}
    assert(directed.size===90&&[...directed.values()].every(n=>n===2),'Swiss four-leg pairing quota')
    for(const f of matches.filter(f=>f.id.endsWith(':projected'))){
      collisions++
      assert(f.projectedMatchday&&!f.publishedPairing&&!f.publishedDate&&!f.score)
      const actual=matches.find(g=>g.id===f.id.slice(0,-':projected'.length))
      assert(actual&&actual.publishedPairing&&actual.round===f.round&&actual.home===f.home&&actual.away===f.away)
      const published=delta['SUI.2/2026-27'].find(([date,round,home,away])=>round===actual.round&&home===actual.home&&away===actual.away)
      assert(published&&(actual.date===published[0]||actual.originalDate===published[0]))
    }
    const replay=snapshot().editions.find(e=>e.competition==='SUI.2'&&e.season==='2026-27').fixtures.filter(f=>f.stage==='league'&&f.counts)
    assert.deepEqual(replay,matches,'Swiss fixture IDs and dates replay exactly')
  }
  assert(collisions>0,'Exercise projected round collision')
  console.log('PASS Swiss four-leg source/projected IDs over 20 seed/policy combinations',collisions,'collisions')
  // Verify complete phase templates and the saved-policy/field guard. A
  // replacement club must remain projected, including against a real club.
  for(const [key,data] of Object.entries(stages)){
    const [code,season]=key.split('/')
    const opts={...options,historicalCutoff:'2027-01-01'}
    assert(!datedStageTemplate(start,code,season,{...opts,schedulePolicy:'published-2027-v2'},data.field))
    assert(!datedStageTemplate(start,code,season,opts,data.field.slice(1)))
    const actual=datedStageTemplate(start,code,season,opts,data.field)
    assert(actual&&actual.substituted===0)
    const substitute='test-alternate-club'
    const replaced=[...data.field.slice(1),substitute]
    const alternate=datedStageTemplate(start,code,season,opts,replaced)
    assert(alternate&&alternate.substituted===1)
    for(const [stage,rows] of Object.entries(data.stages)){
      assert.equal(actual.stages[stage].length,rows.length)
      assert(actual.stages[stage].every(f=>f.published))
      assert(alternate.stages[stage].every(f=>f.published===![f.home,f.away].includes(substitute)))
      assert.equal(alternate.stages[stage].length,rows.length)
      assert.equal(new Set(alternate.stages[stage].flatMap(f=>[f.home,f.away])).size,replaced.length)
    }
    if(alternate.groups)assert.deepEqual(new Set(alternate.groups.flat()),new Set(replaced))
    console.log('PASS V3 stage template',key)
  }
  // Play complete stage seasons, not merely their opening previews. Phase
  // brackets may never precede the last actual regular match.
  for(const codes of [['ARG.1','ARG.2'],['MEX.1']]){
    const settings=Object.fromEntries(codes.map(code=>[code,'background']))
    const packs=await db.load(start,settings)
    const opts={...options,resultPolicy:'europe-v8',historicalCutoff:'2027-01-01'}
    const initial=apply(create(packs,42,settings,opts),{type:'advance',through:'2026-12-31'})
    const through=codes[0]==='MEX.1'?'2027-06-30':'2027-12-31'
    const finished=apply(initial,{type:'advance',through})
    for(const code of codes){
      const season=code==='MEX.1'?'2026-27':'2027'
      const e=finished.editions.find(e=>e.competition===code&&e.season===season)
      assert(e&&e.complete,code+' published edition not completed')
      const data=stages[code+'/'+season]
      for(const [stage,rows] of Object.entries(data.stages)){
        const regular=e.fixtures.filter(f=>f.stage===stage)
        assert.equal(regular.length,rows.length,code+'/'+stage)
        assert(regular.every(f=>f.score),code+' unfinished regular round')
        const last=regular.map(f=>f.date).sort().at(-1)
        const playoff=e.fixtures.filter(f=>f.stage.startsWith(stage+' ')||f.stage.startsWith(stage+'-'))
        if(code==='ARG.1'||code==='MEX.1')assert(playoff.length>0&&playoff.every(f=>f.date>last),code+' phase playoff before final regular match')
      }
      if(code==='ARG.1')assert(e.fixtures.filter(f=>f.stage==='Apertura R16').length===8&&e.fixtures.filter(f=>f.stage==='Clausura R16').length===8)
      console.log('PASS published season progression',code)
    }
  }
}finally{globalThis.fetch=original;await server.close()}

// The real combined worker plus cloned strict-transaction storage, all enabled
// competitions, exact January cutoff and V13 pins (not just anchor-date V9).
execFileSync(process.execPath,['--expose-gc','scripts/clubStartupBench.mjs','2026-07-01','--all','--opening-date=2027-01-01'],{stdio:'inherit'})
