import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Input coordinates only. No winners, standings or scores copied from the audit.
const inputs=JSON.parse(readFileSync(new URL('./fixtures/audit-inputs.json',import.meta.url)))
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
try {
  const [s,w,ctx,cmd,schedule]=await Promise.all(['simulator','worldBuilder','simulationContext','timelineCommands','schedule'].map(load))
  let runs=0,fictional=0
  for(const [type,qual,drawMode,offset,years] of inputs)for(const year of years){
    const at=type+' '+year+' qualifying='+qual
    const initial=ctx.startTimeline(()=>w.createCustomYearState(year),year*100+offset)
    const state=ctx.runCommand(initial,t=>({...t,activeTournament:s.createEdition({type,year,drawMode,
      withQualifications:qual,explicitSize:'AUTO',nations:t.nations,settings:t.settings,completedTournaments:[]})}))
    assert(state.activeTournament,at)
    if((type==='COSAFA_CUP'&&year===2011)||(type==='OFC_CUP'&&year===2020)){
      assert(!schedule.isCompetitionScheduledInYear(type,year),at)
      assert.match(state.activeTournament.editionNote,/Fictional/,at)
      fictional++
    }
    const {state:played}=cmd.applyFixture(state,{mode:'instant'})
    const t=played.activeTournament,matches=s.getAllTournamentMatches(t)
    assert.equal(t.status,'FINISHED',at)
    assert(played.nations[t.championId],at)
    assert.equal(new Set(matches.map(m=>m.id)).size,matches.length,at)
    for(const m of matches){
      assert(m.played||m.cancelled,at)
      assert.notEqual(m.homeId,m.awayId,at)
      if(m.homeId&&m.awayId&&m.played&&!m.awardedScore&&m.goals)assert.equal(m.goals.length,m.homeScore+m.awayScore,at)
    }
    if(t.hasQualifications){
      const ids=t.qualificationRoutes.filter(r=>!r.vacated).map(r=>r.nationId)
      assert.equal(new Set(ids).size,t.teamCount,at)
      assert.deepEqual(new Set(ids),new Set(s.getAllTournamentMatches(t,false).flatMap(m=>[m.homeId,m.awayId]).filter(Boolean)),at)
    }
    runs++
  }
  assert.equal(runs,625)
  assert.equal(fictional,3)
  console.log({runs,fictional})
}finally{await server.close()}
