import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import extrasV3 from '../src/engine/club/extraLeagueScoresV3.json' with {type:'json'}
import extrasV4 from '../src/engine/club/extraLeagueScoresV4.json' with {type:'json'}
import extrasV5 from '../src/engine/club/extraLeagueScoresV5.json' with {type:'json'}
import splits from '../src/engine/club/splitLeagueScoresV3.json' with {type:'json'}
import extras from '../src/engine/club/extraLeagueScores.json' with {type:'json'}
import scores from '../src/engine/club/startResults.json' with {type:'json'}
import datedV2 from '../src/engine/club/datedLeagueScoresV2.json' with {type:'json'}
import calendar from '../src/engine/club/calendarResults.json' with {type:'json'}

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
  const load=path=>server.ssrLoadModule('/src/club/'+path+'.ts')
  const {ClubDatabase}=await load('database')
  const {default:shared}=await import('../src/engine/club/publicLeagueScores.json',{with:{type:'json'}})
  const {default:sharedV4}=await import('../src/engine/club/publicLeagueScoresV4.json',{with:{type:'json'}})
  const {default:sharedV5}=await import('../src/engine/club/publicLeagueScoresV5.json',{with:{type:'json'}})
  const {resultCount,leagueResults}=await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
  assert.equal(resultCount('ENG.1','2026-27','2026-07-01','2026-12-25'),160)
  assert.equal(resultCount('ENG.1','2026-27','2026-07-01','2026-12-26'),160)
  assert.equal(resultCount('ENG.1','2026-27','2026-07-01','2026-12-27'),167)
  assert.equal(resultCount('ENG.1','2026-27','2026-07-01','2026-12-31'),180)
  const {catalogueForDate,starts,lastStartDate}=await load('contract')
  const {create,change,validate,storageCopy,currentEloPolicy,prepareSimulation}=await load('saves')
  const {changeCombined}=await load('combinedSaves')
  globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
  const db=new ClubDatabase()
  const records={...scores,...calendar}
  assert.equal(Object.keys(records).length,Object.keys(scores).length+Object.keys(calendar).length)
  for(const [key,rows] of Object.entries(extras)){
    const all=[...(records[key]??[]),...rows]
    assert.equal(new Set(all.map(r=>r[1]+'/'+r[2])).size,all.length,key+' repeated pairing')
    records[key]=all
  }
  for(const key of Object.keys(records)){
    const [code,season]=key.split('/')
    const open=leagueResults(code,season,'europe-open-v2')
    assert.deepEqual(open,shared[key]??calendar[key]??[],key+' public scores')
    const privateRows=new Set(records[key].map(row=>row.join('/')))
    assert(open.every(row=>privateRows.has(row.join('/'))),key+' public and private score disagreement')
    assert.deepEqual(leagueResults(code,season,'results-2026-v1'),scores[key]??calendar[key]??[],key+' legacy scores')
  }
  for(const [key,rows] of Object.entries(extrasV3)){
    const [code,season]=key.split('/')
    assert.deepEqual(leagueResults(code,season,'europe-v2'),records[key]??[],key+' previous edition')
    const corrected=new Set(rows.map(r=>r[1]+'/'+r[2]))
    const prior=(records[key]??[]).filter(r=>key!=='UKR.1/2026-27'&&(!['ESP.1/2026-27','RUS.1/2026-27'].includes(key)||!corrected.has(r[1]+'/'+r[2])))
    records[key]=[...prior,...rows]
    assert.equal(new Set(records[key].map(r=>r.slice(0,3).join('/'))).size,records[key].length,key+' repeated score')
  }
  const ukrainian=leagueResults('UKR.1','2026-27')
  assert.equal(ukrainian.length,123)
  const olderUkraine=leagueResults('UKR.1','2026-27','europe-v2')
  const withdrawn=olderUkraine.filter(r=>!ukrainian.some(game=>game[1]===r[1]&&game[2]===r[2]))
  assert.equal(withdrawn.length,1)
  assert.equal(withdrawn[0][0],'2026-11-21')
  for(const [key,rows] of Object.entries(extrasV4)){
    const [code,season]=key.split('/')
    assert.deepEqual(leagueResults(code,season,'europe-v3'),records[key]??[],key+' v3 immutable')
    const seen=new Set((records[key]??[]).map(r=>r[1]+'/'+r[2]))
    records[key]=[...(records[key]??[]),...rows.filter(r=>!seen.has(r[1]+'/'+r[2]))].sort(([a],[b])=>a<b?-1:a>b?1:0)
    assert.equal(new Set(records[key].map(r=>r.slice(0,3).join('/'))).size,records[key].length,key+' v4 repeated score')
  }
  for(const [key,rows] of Object.entries(sharedV4)){
    const [code,season]=key.split('/')
    assert.deepEqual(leagueResults(code,season,'europe-open-v3'),shared[key]??calendar[key]??[],key+' open-v3 immutable')
    const openV4=leagueResults(code,season,'europe-open-v4')
    assert.equal(openV4.length,(shared[key]??[]).length+rows.length,key+' open-v4 count')
  }
  for(const [key,rows] of Object.entries(extrasV5)){
    const [code,season]=key.split('/')
    assert.deepEqual(leagueResults(code,season,'europe-v4'),records[key]??[],key+' v4 immutable')
    const seen=new Set((records[key]??[]).map(r=>r[1]+'/'+r[2]))
    records[key]=[...(records[key]??[]),...rows.filter(r=>!seen.has(r[1]+'/'+r[2]))].sort(([a],[b])=>a<b?-1:a>b?1:0)
    assert.equal(new Set(records[key].map(r=>r.slice(0,3).join('/'))).size,records[key].length,key+' v5 repeated score')
  }
  for(const [key,rows] of Object.entries(sharedV5)){
    const [code,season]=key.split('/')
    const baseOpen=(shared[key]??calendar[key]??[]).length+(sharedV4[key]?.length??0)
    assert.equal(leagueResults(code,season,'europe-open-v4').length,baseOpen,key+' open-v4 immutable')
    const openV5=leagueResults(code,season,'europe-open-v5')
    assert.equal(openV5.length,baseOpen+rows.length,key+' open-v5 count')
  }
  const russian=leagueResults('RUS.1','2026-27')
  assert.equal(russian.length,136)
  const spanish=leagueResults('ESP.1','2026-27')
  assert.equal(spanish.filter(r=>r[0]==='2026-12-09'&&r[3]===0&&r[4]===5).length,1)
  // The supplemental 2027 schedule/score policy is independent of the
  // immutable result ledgers checked above. MD25 is the first new score batch.
  records['ENG.2/2026-27']=[...records['ENG.2/2026-27'],...[
    ['a961ae49e9d0857ad238','53b843b279e3dd2207cd',2,1],
    ['20e4d83a786fe070641c','c5c1d5e209df37930a02',1,2],
    ['8c5763be59069e9fd37d','6d6c879b971c3b66a0b0',4,2],
    ['16e07f6aa2a509012553','e9c489229e1293b3ac2b',1,1],
    ['bd3ce3663d0e20fe2ad1','8a9000acc7eab436a23a',7,1],
    ['0c6fb3d1333a5166edfa','4fb286eb15dbc01d4da4',2,0],
    ['19cc87c0bc9845cab77b','9ee948023f799875d264',3,0],
    ['94ba13589eaefe7957f6','0d978681194cf1812f53',2,1],
    ['1cf30e23161dd70a4047','b042fd2b4a7782a1fd4b',3,1],
    ['d7f3a1efbbc640c05dee','49ea2f601e9ba75dad2d',0,1],
    ['0d12fa31985c2c1c2c5c','6d8747c79ccab3ac30e1',1,0],
    ['f1af029686676a0f6787','d5adbcad20f5e5ce6f99',1,2],
  ].map(row=>['2027-01-01',...row])]
  assert.equal(lastStartDate,'2027-01-02')
  async function preview(date,codes){
    const start=catalogueForDate(date)
    const settings=Object.fromEntries(codes.map(c=>[c,'background']))
    const packs=await db.load(start,settings)
    return create('Start test',start,packs,settings,91,currentEloPolicy)
  }
  const editions=t=>t.snapshot.simulation.state.editions
  for(const date of [starts[0],'2026-03-15','2026-04-12','2026-05-09','2026-06-11','2026-06-30',starts[1],'2026-07-20','2026-09-20','2026-10-10','2026-12-25','2026-12-26','2027-01-01',lastStartDate]){
    const anchor=catalogueForDate(date)
    const keys=Object.keys(records).filter(k=>k.endsWith(anchor===starts[0]?'/2025-26':'/2026-27')||
      k.endsWith('/2026')&&records[k].some(r=>r[0]>=anchor&&r[0]<=(anchor===starts[0]?'2026-06-30':'2026-12-31')))
    const initial=await preview(date,keys.map(k=>k.split('/')[0]))
    const {timeline,reserve}=await prepareSimulation(initial,db)
    const t=change(timeline,{type:'begin',startDate:date,reserve})
    assert.equal(t.date,date)
    for(const key of keys){
      const e=editions(t).find(e=>e.competition+'/'+e.season===key)
      assert(e,key)
      const imported=e.fixtures.filter(f=>f.date>=anchor&&f.date<date&&f.stage==='league')
      const priorKnown=records[key].filter(r=>r[0]>=anchor&&r[0]<date)
      const supplemental=date>='2027-01-01'?(datedV2[key]??[]).filter(r=>r[0]>=anchor&&r[0]<date).map(([d,,h,a,hg,ag])=>[d,h,a,hg,ag]):[]
      const expected=[...priorKnown,...supplemental.filter(row=>!priorKnown.some(r=>r.join('/')===row.join('/')))]
      assert(imported.every(f=>f.score&&(f.source==='historical'||f.source==='simulated'&&f.gapFallback)&&!f.historicalUnknown),key+' past results must be verified or labeled simulated')
      assert.equal(imported.filter(g=>g.source==='historical').length,expected.length,key+' '+date)
      for(const [d,home,away,hg,ag] of expected){
        const game=imported.find(f=>f.home===home&&f.away===away&&f.date===d)
        assert(game,key+' '+d+' '+home)
        assert.equal(game.source,'historical',key+' '+date+' '+d+' '+game.id)
        assert.equal(game.date,d)
        assert.deepEqual(game.score,{hg,ag})
      }
      const phase=e.fixtures.filter(f=>f.stage.startsWith('split-')&&f.date<date)
      const known=(splits[key]??[]).filter(row=>row[0]>=anchor&&row[0]<date)
      for(const [day,home,away,hg,ag] of known){
        const game=phase.find(g=>g.date===day&&g.home===home&&g.away===away)
        assert(game,key+' split '+day)
        assert.deepEqual(game.score,{hg,ag})
      }
      for(const [day,home,away] of (splits[key]??[]).filter(r=>r[0]===date)){
        const event=e.fixtures.find(g=>g.stage.startsWith('split-')&&g.date===day&&g.home===home&&g.away===away)
        assert(event&&!event.score&&!event.historicalUnknown,key+' split kickoff '+date)
      }
      assert(e.fixtures.every(f=>f.date<date||!f.score),key)
    }
    for(const [key,rows] of Object.entries(records)){
      for(const [d,home,away] of rows.filter(r=>r[0]===date)){
        const league=editions(t).find(e=>e.competition+'/'+e.season===key)
        if(!league)continue
        const playable=league.fixtures.find(f=>f.home===home&&f.away===away&&f.date===date)
        assert(playable&&playable.date===date&&!playable.score&&!playable.historicalUnknown,key+' start day')
      }
    }
    if(date==='2027-01-01'||date==='2027-01-02'){
      const league=editions(t).find(e=>e.competition==='ENG.2')
      const md25=league.fixtures.filter(f=>f.stage==='league'&&f.round===25&&f.date==='2027-01-01')
      assert.equal(md25.length,12,'Championship MD25 published date')
      assert(md25.every(f=>date==='2027-01-01'?f.source==='scheduled'&&!f.score:!!f.score&&f.source==='historical'))
    }
    if(date==='2026-03-15'){
      const league=editions(t).find(e=>e.competition==='ENG.1')
      const today=league.fixtures.filter(f=>f.date===date)
      assert(today.length&&today.every(f=>!f.score&&!f.historicalUnknown))
      assert(!league.fixtures.some(f=>f.historicalUnknown))
    }
    const reopened=JSON.parse(JSON.stringify(storageCopy(t)))
    validate(reopened)
    if(date>anchor)assert.throws(()=>validate({...reopened,date:anchor}),/recorded league start date/)
    if(date==='2026-12-25'){
      const advance=source=>change(source,{type:'advance',through:'2026-12-28'})
      assert.deepEqual(editions(advance(t)),editions(advance(reopened)))
    }
    console.log('PASS',date,keys.length,'league calendars')
  }
  for(const date of ['2026-06-11','2026-07-20','2026-12-25','2027-01-01',lastStartDate]){
    const t=await preview(date,['ENG.1'])
    const shared=changeCombined(t,{type:'beginCombined',date,reserve:[]})
    assert.equal(shared.combinedStart,date)
    assert.equal(shared.date,date)
    validate(JSON.parse(JSON.stringify(storageCopy(shared))))
    const clubs=change(t,{type:'begin',startDate:date,reserve:[]})
    assert.deepEqual(editions(shared),editions(clubs))
    console.log('PASS shared calendar',date)
  }
  const unavailable=await preview('2026-12-25',['SWE.2','ENG.1'])
  const partial=await prepareSimulation(unavailable,db)
  const mixed=change(partial.timeline,{type:'begin',startDate:'2026-12-25',reserve:partial.reserve})
  assert(editions(mixed).some(e=>e.fixtures.some(f=>f.source==='simulated'&&f.gapFallback&&f.score)))
  assert(editions(mixed).flatMap(e=>e.fixtures).every(f=>f.date>=mixed.date||!f.score||f.source==='historical'||f.source==='simulated'&&f.gapFallback))
  // Legacy saved preview without the new pin still uses strict historical
  // boundaries. Do not change its established results on reopening.
  const {openingFallbackPolicy:_,...legacyPreview}=partial.timeline
  const strict=change(legacyPreview,{type:'begin',startDate:'2026-12-25',reserve:partial.reserve})
  assert(editions(strict).some(e=>e.fixtures.some(f=>f.historicalUnknown&&!f.score)))
  assert(editions(strict).flatMap(e=>e.fixtures).every(f=>f.date>=strict.date||!f.score||f.source==='historical'))
  // The legacy cutoff still leaves unsupported scores unknown on replay.
  const legacy=await preview('2026-12-25',['ENG.1'])
  const old=change(legacy,{type:'begin',historicalCutoff:'2026-12-25'})
  assert(editions(old)[0].fixtures.some(f=>f.historicalUnknown&&!f.score))
  assert.equal(old.snapshot.simulation.state.options.resultPolicy,undefined)
  const july=await preview(starts[1],['ENG.1'])
  assert.throws(()=>change(legacy,{type:'begin',startDate:'2025-06-30'}),/supported/)
  for(const date of ['2025-12-31','2026-02-29','2026-06-30','2027-01-03','']){
    assert.throws(()=>change(july,{type:'begin',startDate:date}),/supported/)
  }
}finally{
  globalThis.fetch=original
  await server.close()
}
