import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {create,apply,current,clubEngine}=await load('index')
  const {currentScoringPolicy}=await load('match')
  const {clubHistory}=await load('coaching')
  const {day}=await load('calendar')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const read=path=>JSON.parse(readFileSync('club-data/c0-18/'+path+'.json','utf8'))
  const db=new ClubDatabase()
  db.json=async (date,path)=>read(date+'/'+path)
  const start='2026-07-01',competition='ENG.1'
  const {rosters}=read('slices/'+start+'/'+competition)
  const packs=await db.load(start,{[competition]:'detailed'})
  const options={realRosters:rosters,scoringPolicy:currentScoringPolicy,domesticPolicy:'selective-v9',
    eloPolicy:'half-year-v9',substitutionPolicy:'starter-first-v1',compactReports:true}
  const fixtures=s=>current(s,competition).fixtures
  const project=level=>{
    const settings={[competition]:level}
    const initial=create(packs,1404,settings,options)
    const reserved=apply(initial,{type:'simulateCompetition',competition,season:current(initial,competition).season})
    assert.equal(reserved.date,start)
    assert.deepEqual(reserved.ratingHistory,initial.ratingHistory)
    assert(fixtures(reserved).every(f=>f.score))
    const copy=JSON.parse(JSON.stringify(reserved))
    clubEngine.validate(copy,start,settings)
    return copy
  }
  const detailed=project('detailed'),light=project('background')
  const id=fixtures(detailed)[0].home
  const games=fixtures(detailed).filter(f=>f.home===id||f.away===id)
  const history=s=>clubHistory(s,id)
  assert.equal(history(detailed).morale,0)
  assert(fixtures(light).every(f=>f.compact&&!f.kickoff&&!f.players))
  assert.deepEqual(fixtures(light).map(f=>f.score),fixtures(detailed).map(f=>f.score))
  // Check activation before every kickoff, including after the January
  // settlement. The projected reports must retain their original Elo window.
  const winter=s=>apply(s,{type:'advance',through:'2026-12-31'})
  const fullWinter=winter(detailed),lightWinter=winter(light)
  assert.deepEqual(fullWinter.ratingHistory,lightWinter.ratingHistory)
  assert.equal(fullWinter.ratingHistory.at(-1).changes[id].played,games.filter(f=>f.date<fullWinter.date).length)
  let served=false
  for(const f of games){
    const effective=s=>history({...s,date:f.date})
    const [full,compact]=f.date<fullWinter.date?[detailed,light]:[fullWinter,lightWinter]
    const {reports,...actual}=effective(full)
    const {reports:omitted,...minimal}=effective(compact)
    assert.equal(actual.morale,f.kickoff.morale[Number(f.away===id)])
    assert.deepEqual(actual,minimal)
    assert.equal(omitted.length,0)
    if(actual.suspensions.length){
      const after=history({...compact,date:day(f.date,1)})
      served ||= actual.suspensions.some(b=>!after.suspensions.some(a=>a.id===b.id))
    }
  }
  assert(served,'Expected an active ban served by a compact fixture')
  console.log('PASS projected season, live morale, compact discipline, Elo and replay')
}finally{
  await server.close()
}
