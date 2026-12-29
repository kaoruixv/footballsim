import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
  const load=path=>server.ssrLoadModule('/src/club/'+path+'.ts')
  const {ClubDatabase}=await load('database')
  const {create,change,validate,storageCopy,currentEloPolicy,prepareSimulation}=await load('saves')
  globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
  const db=new ClubDatabase()
  const anchor='2026-01-01'
  const codes=['ENG.1','ENG.2','ENG.3','ENG.4','ENG.5','GER.1','GER.2','ESP.1','ESP.2',
    'ITA.1','ITA.2','FRA.1','FRA.2','NED.1','POR.1','TUR.1']
  async function preview(leagues){
    const settings=Object.fromEntries(leagues.map(code=>[code,'background']))
    const packs=await db.load(anchor,settings)
    return create('Season opening',anchor,packs,settings,91,currentEloPolicy)
  }
  const launch=(t,date)=>change(t,{type:'begin',startDate:date,reserve:[]})
  const editions=t=>t.snapshot.simulation.state.editions
  const fixtures=(t,code)=>editions(t).find(e=>e.competition===code&&e.season==='2025-26').fixtures.filter(f=>f.stage==='league')
  function reopen(t){
    const restored=JSON.parse(JSON.stringify(storageCopy(t)))
    validate(restored)
    return restored
  }
  function checkOpening(t,pack){
    const games=fixtures(t,pack.competition)
    const byPair=new Map(games.map(f=>[f.home+'/'+f.away,f]))
    for(const result of pack.results){
      const fixture=byPair.get(result.home+'/'+result.away)
      const context=pack.competition+' '+result.date+' '+result.id
      assert(fixture,context)
      assert.equal(fixture.date,result.date,context)
      if(result.date<t.date){
        assert.equal(fixture.source,'historical',context)
        assert.deepEqual(fixture.score,{hg:result.hg,ag:result.ag},context)
      }else{
        assert.equal(fixture.source,'scheduled',context)
        assert(!fixture.score&&!fixture.historicalUnknown,context)
      }
    }
    assert(games.every(f=>f.date<t.date||!f.score),pack.competition)
  }

  const initial=await preview(codes)
  const july=launch(initial,'2025-07-01')
  assert.equal(july.date,'2025-07-01')
  assert.equal(initial.snapshot.packs.length,codes.length)
  for(const pack of initial.snapshot.packs)checkOpening(july,pack)
  reopen(july)
  console.log('PASS July 2025',codes.length,'leagues,',initial.snapshot.packs.reduce((n,p)=>n+p.results.length,0),'dated opening fixtures')

  const winter=JSON.parse(await readFile('club-data/c0-18/'+anchor+'/index.json')).competitions.filter(e=>e.season==='2025-26'&&e.results>0&&(e.tier||e.competition.startsWith('UEFA.')))
  const all=await preview(winter.map(e=>e.competition))
  const prepared=await prepareSimulation(all,db)
  const allOpen=change(prepared.timeline,{type:'begin',startDate:'2025-07-01',reserve:prepared.reserve})
  for(const entry of winter){
    const edition=editions(allOpen).find(e=>e.competition===entry.competition)
    assert(edition,entry.competition)
    assert(edition.fixtures.every(f=>!f.score||f.date<allOpen.date),entry.competition)
  }
  reopen(allOpen)
  const december=change(prepared.timeline,{type:'begin',startDate:'2025-12-25',reserve:prepared.reserve})
  assert(editions(december).every(e=>e.fixtures.every(f=>!f.score||f.date<december.date)))
  const intoJanuary=change(december,{type:'advance',through:'2026-01-03'})
  reopen(intoJanuary)
  console.log('PASS season catalogue',winter.length,'competitions')
  const england=await preview(['ENG.1'])
  const [premier]=england.snapshot.packs
  const first=launch(england,'2025-08-15')
  checkOpening(first,premier)
  const openingDay=fixtures(first,'ENG.1').filter(f=>f.date===first.date)
  assert.equal(openingDay.length,1)
  assert.equal(premier.clubs[openingDay[0].home].eloLabel,'Liverpool')
  assert.equal(premier.clubs[openingDay[0].away].eloLabel,'Bournemouth')
  const played=change(first,{type:'advance',through:first.date})
  assert(fixtures(played,'ENG.1').some(f=>f.date===first.date&&f.source==='simulated'&&f.score))
  const christmas=launch(england,'2025-12-25')
  checkOpening(christmas,premier)
  const throughJanuary=t=>change(t,{type:'advance',through:'2026-01-02'})
  const advanced=throughJanuary(christmas)
  assert.equal(advanced.date,'2026-01-03')
  assert.deepEqual(editions(advanced),editions(throughJanuary(reopen(christmas))))
  assert(fixtures(advanced,'ENG.1').some(f=>f.date>=anchor&&f.source==='simulated'&&f.score))
  reopen(advanced)
  console.log('PASS ENG.1 opening day, Christmas cutoff and seeded replay across January')

  const {changeCombined}=await load('combinedSaves')
  for(const date of ['2025-07-01','2025-12-25']){
    const shared=changeCombined(england,{type:'beginCombined',date,reserve:[]})
    assert.equal(shared.date,date)
    assert.equal(shared.national.calendarYear,2025)
    checkOpening(shared,premier)
    const advanced=changeCombined(reopen(shared),{type:'advance',through:'2026-01-02'})
    assert.equal(advanced.date,'2026-01-03')
    assert.equal(advanced.national.calendarYear,2026)
    assert.deepEqual(editions(advanced),editions(throughJanuary(launch(england,date))))
    reopen(advanced)
    console.log('PASS combined',date,'through 2026')
  }

  const legacy=change(england,{type:'begin',reserve:[]})
  assert.equal(legacy.date,anchor)
  assert.equal(legacy.snapshot.simulation.state.options.resultPolicy,undefined)
  checkOpening(legacy,premier)
  assert.deepEqual(editions(throughJanuary(legacy)),editions(throughJanuary(reopen(legacy))))
  console.log('PASS legacy January save and replay')
}finally{
  globalThis.fetch=original
  await server.close()
}
