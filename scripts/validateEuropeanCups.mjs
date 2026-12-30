// Run from the repository root with node scripts/validateEuropeanCups.mjs.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createServer} from 'vite'

const ledger=JSON.parse(await readFile('src/engine/club/europeanCupResults.json','utf8'))
const supplemental=JSON.parse(await readFile('src/engine/club/europeanCupSupplement.json','utf8'))
const combined={...ledger}
for(const [key,games] of Object.entries(supplemental)){
  combined[key]=[...ledger[key]??[],...games]
}
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {newResultPolicy}=await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
  const {cupRecord,cupPairings,europeanCupResultCount}=await server.ssrLoadModule('/src/engine/club/europeanCupHistory.ts')
  const {nationalDraw}=await server.ssrLoadModule('/src/engine/club/germanStates160.ts')
  let rows=0
  for(const [key,games] of Object.entries(combined)){
    const [code,season]=key.split('/')
    const seen=new Set()
    for(const game of games){
      const [date,home,away,hg,ag,{stage,kicks,regulation}] = game
      assert.equal(new Date(date).toISOString().slice(0,10),date)
      assert(home!==away&&[home,away].every(id=>/^[a-f0-9]{20}$/.test(id)))
      assert([hg,ag].every(n=>Number.isSafeInteger(n)&&n>=0))
      const id=stage+'/'+home+'/'+away
      assert(!seen.has(id),key+'/'+id)
      seen.add(id)
      const record=cupRecord(code,season,stage,home,away)
      assert.deepEqual(record.score,{hg,ag,...(kicks?{kicks}:{}),...(regulation?{regulation}:{})})
      assert.equal(record.date,date)
      // No new scores or draw dates appear in a reloaded v2 save.
      if(supplemental[key]?.includes(game)){
        assert.equal(cupRecord(code,season,stage,home,away,'europe-v2'),undefined)
        assert.equal(cupRecord(code,season,stage,home,away,'europe-open-v2'),undefined)
      }
      rows++
    }
    assert.equal(europeanCupResultCount(code,season,'2025-07-01','2027-01-01'),games.length)
  }
  const game=ledger['ENG.FA/2025-26'].at(-1)
  assert.equal(cupPairings('ENG.FA','2025-26','final','2026-05-15',game.slice(1,3)),undefined)
  assert.equal(cupPairings('ENG.FA','2025-26','final','2026-05-16',[game[1],'unqualified']),undefined)
  const data=new ClubDatabase()
  async function replay(anchor,code,cutoff,policy=newResultPolicy){
    const base='club-data/c0-18/'+anchor+'/'
    globalThis.fetch=async url=>new Response(await readFile(base+url.split(anchor+'/')[1]),{headers:{'content-type':'application/json'}})
    const leagues=(await readdir(base+'core/')).filter(f=>f.startsWith(code.slice(0,3)+'.')&&/^...\.\d/.test(f)).map(f=>f.slice(0,-5))
    const settings=Object.fromEntries([code,...leagues].map(c=>[c,'background']))
    const packs=await data.load(anchor,settings)
    const state=create(packs,42,settings,{historicalCutoff:cutoff,resultPolicy:policy,registryPolicy:'registry-v1',domesticPolicy:'selective-v9'})
    const through=new Date(Date.parse(cutoff)-86400000).toISOString().slice(0,10)
    const next=apply(state,{type:'advance',through})
    clubEngine.validate(JSON.parse(JSON.stringify(next)),anchor,settings)
    const edition=next.editions.find(e=>e.competition===code)
    const dfb=code==='GER.Cup'&&anchor==='2026-07-01'&&packs.find(p=>p.competition===code)?.rules?.dfbJuneDraw===true
    if(dfb){
      const first=edition.fixtures.filter(f=>f.stage==='R64')
      const pairs=games=>games.map(({date,home,away})=>date+'/'+home+'/'+away).sort()
      assert.deepEqual(pairs(first),pairs(nationalDraw),'DFB published June draw remains complete')
      const unknown=nationalDraw.filter(g=>g.date<cutoff&&!cupRecord(code,edition.season,'R64',g.home,g.away,policy)?.score)
      assert.deepEqual(pairs(first.filter(f=>f.historicalUnknown)),pairs(unknown),'Only unsourced DFB first-round results remain unknown')
      assert(first.every(f=>f.publishedPairing&&f.publishedDate))
    }
    for(const f of edition.fixtures){
      if(f.date>=cutoff){
        assert(!f.score&&!f.winner,code+' future score '+f.date)
        continue
      }
      if(dfb&&f.stage==='R64'&&f.historicalUnknown){
        assert.equal(f.source,'scheduled')
        assert(!cupRecord(code,edition.season,f.stage,f.home,f.away,policy)?.score)
        assert(!f.score&&!f.winner)
        continue
      }
      if(policy==='europe-open-v2'&&f.historicalUnknown){
        assert(!f.score&&!f.winner)
        continue
      }
      assert.equal(f.source,'historical',code+' '+f.date)
      assert.deepEqual(f.score,cupRecord(code,edition.season,f.stage,f.home,f.away).score)
    }
    return edition
  }
  const jan='2026-01-01',july='2026-07-01'
  const counts={
    'ENG.FA':63,'ENG.EFL':5,'GER.Cup':56,'ITA.Cup':45,'FRA.Cup':43,'ESP.Cup':87,
    'NED.Cup':48,'BEL.Cup':26,'AUT.Cup':41,'SUI.Cup':25,'POL.Cup':29,'POR.Cup':9,'SCO.Cup':46,'ESP.Supercup':3,
    'CZE.Cup':24,'CRO.Cup':3,'DEN.Cup':27,'GRE.Cup':9,'TUR.Cup':7,'SRB.Cup':18,
  }
  for(const [code,count] of Object.entries(counts)){
    const edition=await replay(jan,code,'2026-06-01')
    assert(edition.complete&&edition.champion,code)
    assert.equal(edition.fixtures.length,count,code)
  }
  for(const [code,count] of Object.entries({
    'ENG.FA':60,'ENG.EFL':88,'GER.Cup':49,'ITA.Cup':33,'FRA.Cup':8,'ESP.Cup':78,
    'NED.Cup':28,'BEL.Cup':17,'AUT.Cup':13,'SUI.Cup':12,'POL.Cup':24,'SCO.Cup':19,'POR.Cup':25,
    'CZE.Cup':16,'CRO.Cup':3,'TUR.Cup':8,
    'GER.Supercup':1,'ENG.Shield':1,'NED.Supercup':1,'FRA.Supercup':1,
  })){
    const edition=await replay(july,code,'2027-01-01')
    assert.equal(edition.fixtures.filter(f=>f.score).length,count,code)
  }
  const julyDFB=await replay(july,'GER.Cup','2026-07-01')
  assert.equal(julyDFB.fixtures.length,32)
  assert(julyDFB.fixtures.every(f=>!f.score&&!f.winner&&!f.historicalUnknown))
  const openingDFB=await replay(july,'GER.Cup','2026-09-03')
  assert.equal(openingDFB.fixtures.length,32)
  assert.equal(openingDFB.fixtures.filter(f=>f.score).length,25)
  assert.equal(openingDFB.fixtures.filter(f=>f.historicalUnknown).length,7)
  assert(!openingDFB.complete&&!openingDFB.champion)
  for(const [code,played] of [['ENG.FA',60],['ENG.EFL',88]]){
    const edition=await replay(jan,code,'2025-12-30')
    assert.equal(edition.fixtures.filter(f=>f.score).length,played)
  }
  const old=await replay(jan,'BEL.Cup','2026-06-01','europe-v2')
  assert.equal(old.fixtures.length,9)
  const prior=await replay(july,'POL.Cup','2027-01-01','europe-open-v2')
  assert(prior.fixtures.every(f=>!f.score))
  const oneLeg=await replay(jan,'GRE.Cup','2026-02-08')
  const semi=oneLeg.fixtures.filter(f=>f.stage==='SF')
  assert.equal(semi.length,4)
  assert.equal(semi.filter(f=>f.score).length,2)
  assert(!semi.some(f=>f.winner))
  const sameDay=await replay(jan,'ENG.FA','2026-05-16')
  assert(!sameDay.complete&&!sameDay.fixtures.at(-1).score)
  const legacy=await replay(jan,'ENG.FA','2026-01-01','results-2026-v1')
  assert(legacy.fixtures.every(f=>!f.score))
  console.log('PASS',rows,'ledger scores, 40 cup editions, DFB June draw and incomplete opening scores, split two-leg tie, two 2025 starts, playable opening day and old-policy save replay')
}finally{
  globalThis.fetch=original
  await server.close()
}
