import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import type {Fixture,State} from '../src/engine/club/types'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
try{
  const load=(name:string)=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {create,apply,current,clubEngine}=await load('index')
  const {clubHistory}=await load('coaching')
  const {settleRatings}=await load('seasonalElo')
  const {currentScoringPolicy}=await load('match')
  const {dateDay}=await server.ssrLoadModule('/src/engine/management.ts')
  const {day}=await load('calendar')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const read=(path:string)=>JSON.parse(readFileSync('club-data/c0-18/'+path+'.json','utf8'))
  const db=new ClubDatabase()
  db.json=async (date:string,path:string)=>read(date+'/'+path)
  const start='2026-07-01',competition='ENG.1'
  const settings={[competition]:'detailed'}
  const packs=await db.load(start,settings)
  const {rosters}=read('slices/'+start+'/'+competition)
  const initial=create(packs,1404,settings,{realRosters:rosters,scoringPolicy:currentScoringPolicy,
    domesticPolicy:'selective-v9',eloPolicy:'half-year-v9',substitutionPolicy:'starter-first-v1'})
  const fixtures=(state:State):Fixture[]=>current(state,competition).fixtures
  const first=fixtures(initial).find(f=>!f.score)!
  const id=first.home
  const second=fixtures(initial).find(f=>f.date>first.date&&(f.home===id||f.away===id))!
  const history=(state:State)=>clubHistory(state,id)
  const get=(state:State,f:Fixture)=>fixtures(state).find(g=>g.id===f.id)!
  const play=(state:State,f:Fixture)=>apply(state,{type:'simulate',competition,match:f.id})
  const advance=(state:State,through:string)=>apply(state,{type:'advance',through})
  const edit=(state:State,f:Fixture,hg:number)=>apply(state,{type:'edit',competition,match:f.id,score:{hg,ag:0}})
  const reload=(state:State)=>{
    const copy=JSON.parse(JSON.stringify(state))
    clubEngine.validate(copy,start,settings)
    return copy
  }
  const pending=play(initial,second)
  assert(get(pending,second).players)
  assert.deepEqual(history(pending),history(initial))
  assert.deepEqual(pending.ratingHistory,initial.ratingHistory)
  const both=play(pending,first)
  assert.deepEqual(get(both,first),get(play(initial,first),first))
  assert.deepEqual(get(both,second),get(pending,second))
  assert.deepEqual(history(both),history(initial))
  const changed=edit(both,second,7)
  const before=advance(reload(changed),day(first.date,-1))
  assert.equal(before.date,first.date)
  assert.equal(history(before).reports.length,0)
  const one=advance(before,first.date)
  assert.deepEqual(history(one),history(advance(initial,first.date)))
  assert.equal(history(one).day,dateDay(one.date))
  assert.equal(history(one).reports.length,1)
  const two=advance(reload(one),second.date)
  assert.deepEqual(get(two,second).score,{hg:7,ag:0})
  assert.equal(history(two).reports.length,2)
  assert.deepEqual(history(two),history(advance(changed,second.date)))
  assert.deepEqual(history(two),history(advance(reload(two),second.date)))
  assert.deepEqual(history(edit(two,second,3)),history(advance(edit(both,second,3),second.date)))

  const january=fixtures(initial).find(f=>f.date>='2027-01-01'&&(f.home===id||f.away===id))!
  const winter=advance(play(initial,january),'2026-12-31')
  const baseline=advance(initial,'2026-12-31')
  assert.deepEqual(winter.ratingHistory,baseline.ratingHistory)
  assert.deepEqual(history(winter),history(baseline))
  const repeated=structuredClone(winter)
  fixtures(repeated).push(structuredClone(get(winter,first)))
  assert.deepEqual(settleRatings(repeated),winter.ratingHistory)

  // Controlled incidents on a copy of the report isolate availability from RNG.
  // Repeat a fixture key to exercise idempotence in a rebuilt projection.
  const snapshot=structuredClone(both)
  const report=get(snapshot,first).players!
  const player=report.lineups[id][0].playerId!
  report.cards=[{teamId:id,playerName:report.lineups[id][0].name,playerId:player,type:'RED',minute:15}]
  report.incidents=[{kind:'injury',teamId:id,player:report.lineups[id][0].name,playerId:player,forcedExit:true,minute:12}]
  fixtures(snapshot).push(get(snapshot,first))
  assert.deepEqual(history(snapshot),history(initial))
  snapshot.date=day(first.date,1)
  const live=history(snapshot)
  assert.equal(live.reports.length,1)
  assert.equal(live.form[player].ban,1)
  assert(live.form[player].until>live.day)
  assert.equal(live.suspensions.length,1)
  delete get(snapshot,second).players
  snapshot.date=day(second.date,1)
  assert.equal(history(snapshot).suspensions.length,0)
  // Legacy coaching logs are keyed in click order. A pre-played later
  // match must not condition the earlier XI when using an old scoring policy.
  const legacy=apply(create(packs,1404,settings,{realRosters:rosters}),{
    type:'manage',club:id,enabled:true,selection:{plan:{},roster:rosters[id]}
  })
  const later=play(legacy,second)
  delete later.options.coaching.chronologicalFrom // Pre-upgrade snapshot.
  const reversed=play(reload(later),first)
  assert.equal(reversed.options.coaching.chronologicalFrom,1)
  assert.deepEqual(get(reversed,first),get(play(legacy,first),first))
  assert.deepEqual(get(reversed,second),get(later,second))
  assert.deepEqual(history(reload(reversed)),history(legacy))
  const invalid=structuredClone(reversed)
  invalid.options.coaching.chronologicalFrom=3
  assert.throws(()=>reload(invalid),/squad replay boundary/)
  console.log('PASS club temporal activation, explicit order, edits, reload, discipline and injury')
}finally{
  await server.close()
}
