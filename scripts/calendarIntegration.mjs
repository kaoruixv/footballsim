import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
  const saves=await load('club/saves')
  const {changeCombined}=await load('club/combinedSaves')
  const {calendarView}=await load('club/calendarView')
  const {current,effectiveClubState}=await load('engine/club/index')
  const {getAllTournamentMatches}=await load('engine/simulator')
  const {day}=await load('engine/dateMath')
  const {nationalResultPhase,clubResultPhase}=await load('engine/temporal')
  const {normalizeTimelineState}=await load('save/normalize')
  const {validateTimeline}=await load('save/validate')
  const start='2026-07-01'
  const leagues=['FIN.1','NOR.1']
  const packs=leagues.map(c=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+c+'.json')))
  const settings=Object.fromEntries(leagues.map(c=>[c,'background']))
  const timeline=saves.create('Calendar integration',start,packs,settings,42,saves.currentEloPolicy)
  const base=changeCombined(timeline,{type:'beginCombined',date:start,reserve:[],realRosters:{}})
  const state=t=>t.snapshot.simulation.state
  const reload=t=>{
    const copy=JSON.parse(JSON.stringify(saves.storageCopy(t)))
    copy.national.world=normalizeTimelineState(copy.national.world)
    saves.validate(copy)
    validateTimeline(copy.national.world)
    return copy
  }
  const advance=(t,through)=>changeCombined(t,{type:'advance',through})
  const nationalDate='2026-07-02'
  const ready=calendarView(base.national).editions.flatMap(e=>e.dates
    .filter(d=>d.scheduled&&!d.match.played&&d.date===nationalDate)
    .map(d=>({competition:e.id,match:d.match.id})))[0]
  assert(ready)
  const national=t=>calendarView(t.national).editions.find(e=>e.id===ready.competition).dates.find(d=>d.match.id===ready.match).match
  const fixtures=leagues.map((competition,hg)=>{
    const f=current(state(base),competition).fixtures.find(f=>!f.score)
    return {competition,match:f.id,date:f.date,score:{hg:hg+5,ag:1}}
  })
  const clubDate=fixtures[0].date
  assert(clubDate>nationalDate&&fixtures.every(f=>f.date===clubDate))
  const club=(s,f)=>current(s,f.competition).fixtures.find(g=>g.id===f.match)
  const checkClub=(t,phase)=>{
    const snapshot=state(t)
    assert.equal(snapshot.date,t.date)
    for(const f of fixtures){
      const game=club(snapshot,f)
      assert.equal(clubResultPhase(game,t.date),phase)
      assert.deepEqual(game.score,f.score)
      assert.deepEqual(club(effectiveClubState(snapshot),f).score,phase==='realised'?f.score:undefined)
    }
  }

  // Reserve two leagues in reverse order, then an earlier World Cup match.
  let queued=base
  for(const {competition,match,score} of fixtures.slice().reverse()){
    queued=changeCombined(queued,{type:'simulate',competition,match})
    queued=changeCombined(queued,{type:'edit',competition,match,score})
  }
  queued=changeCombined(queued,{type:'nationalFixture',...ready})
  assert.equal(queued.date,start)
  assert.deepEqual(queued.national.world.nations,base.national.world.nations)
  checkClub(queued,'predetermined')
  const onDay=advance(reload(queued),day(nationalDate,-1))
  assert.equal(nationalResultPhase(national(onDay)),'predetermined')
  const played=advance(onDay,nationalDate)
  assert.equal(nationalResultPhase(national(played)),'realised')
  const report=national(queued).predetermined
  assert.deepEqual([national(played).homeScore,national(played).awayScore],[report.homeScore,report.awayScore])
  checkClub(played,'predetermined')
  const before=advance(reload(played),day(clubDate,-1))
  checkClub(before,'predetermined')
  const after=advance(before,clubDate)
  checkClub(after,'realised')
  const direct=advance(queued,clubDate)
  const restored=reload(after)
  assert.deepEqual(restored,reload(direct))
  // Older saves can have a committed national match without its effect journal.
  const legacy=structuredClone(played)
  const savedMatch=({national:{world}})=>getAllTournamentMatches(
    [...world.ongoingTournaments,...world.tournaments].find(t=>t.id===ready.competition)
  ).find(m=>m.id===ready.match)
  assert(savedMatch(legacy).effects)
  delete savedMatch(legacy).effects
  const migrated=advance(reload(legacy),clubDate)
  assert.equal(nationalResultPhase(national(migrated)),'realised')
  assert.equal(savedMatch(migrated).effects,undefined)
  assert.deepEqual(migrated.national.world.nations,after.national.world.nations)
  checkClub(migrated,'realised')
  console.log('Combined calendar PASS: same-day leagues, edits, World Cup activation, legacy resume and split replay')
}finally{await server.close()}
