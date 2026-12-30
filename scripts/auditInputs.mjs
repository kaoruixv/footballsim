import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Input coordinates only. No winners, standings or scores copied from the audit.
const inputs=JSON.parse(readFileSync(new URL('./fixtures/audit-inputs.json',import.meta.url)))
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
try {
  const [s,w,ctx,cmd,schedule]=await Promise.all(['simulator','worldBuilder','simulationContext','timelineCommands','schedule'].map(load))
  const {changeResult,planChange}=await load('matchChanges')
  const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts')
  let runs=0,fictional=0,groupEdits=0,bracketEdits=0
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
    // This is an audit of fully completed editions, not a command issued on
    // the opening-year live calendar. Postponed finals can land in the next
    // year or beyond (Asian Cup 2023 and AFF Cup 2020). Explicitly let the audit
    // consume those dated results, without changing the live cursor policy.
    const firstUnplayed=(year+3)+'-01-01'
    if(type==='ASIAN_CUP'&&year===2023&&!qual){
      const reserved=cmd.applyFixture(state,{mode:'instant'}).state
      const future=s.getAllTournamentMatches(reserved.activeTournament)
      assert.equal(reserved.activeTournament.status,'GROUPS',at)
      assert(future.length>0&&future.every(m=>!m.played&&m.predetermined?.played),at)
      assert.deepEqual(reserved.nations,state.nations,at)
    }
    const {state:played}=cmd.applyFixture(state,{mode:'instant',firstUnplayed})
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
    // Exercise edits separately from the unmodified historical simulation.
    const entry=state.activeTournament
    // A restored preliminary round can consist entirely of two-leg ties.
    const editable=(g,z)=>g.nationIds.length>=(z?.zoneStageType==='REGIONAL_PATH'?2:3) && g.matches.some(m=>!m.played&&!m.awardedScore)
    const zone=entry.status==='QUALIFYING'?entry.qualificationZones.findIndex(z=>z.groups.some(g=>editable(g,z))):undefined
    const groups=zone===undefined?entry.groups:entry.qualificationZones[zone]?.groups
    const group=groups?.findIndex(g=>editable(g,zone===undefined?undefined:entry.qualificationZones[zone]))
    if(group>=0&&['GROUPS','QUALIFYING'].includes(entry.status)){
      const sample=cmd.applyFixture(state,{mode:'group',group,zone,firstUnplayed}).state
      const fixtures=x=>(zone===undefined?x.groups:x.qualificationZones[zone].groups)[group].matches
      const before=fixtures(sample.activeTournament)
      // Editing the first leg can legitimately resimulate the second.
      // Select the return leg to test that the first result is retained.
      const ordered=groups[group].nationIds.length===2?[...before].reverse():before
      const target=ordered.find(m=>m.played&&m.stage!=='PLAYOFF'&&!planChange(sample.activeTournament,m).reason)
      if(target){
        const margin=before.filter(m=>m!==target).reduce((sum,m)=>sum+Math.abs(m.homeScore-m.awayScore),0)
        const score=groups[group].nationIds.length===2
          ? [margin+1+(target.homeScore===margin+1?1:0),0]
          : target.homeScore?[0,1]:[1,0]
        const corrected=changeResult(sample,target.id,{score})
        validateTimeline(corrected)
        const after=fixtures(corrected.activeTournament)
        for(const m of before.filter(x=>x.stage!=='PLAYOFF'&&x!==target)){
          const retained=after.find(x=>x.id===m.id)
          assert.deepEqual([retained.played,retained.homeScore,retained.awayScore],[m.played,m.homeScore,m.awayScore],at)
        }
        groupEdits++
      }
    }
    const opener=t.knockoutMatches.find(m=>m.played&&!planChange(t,m).reason)
    if(opener){
      const corrected=changeResult(played,opener.id,{score:opener.winnerId===opener.homeId?[0,3]:[3,0]})
      validateTimeline(corrected)
      assert.equal(corrected.activeTournament.status,'FINISHED',at)
      assert.ok(corrected.activeTournament.championId,at)
      assert.ok(corrected.activeTournament.knockoutMatches.every(m=>m.played||m.cancelled),at)
      bracketEdits++
    }
    runs++
  }
  assert.equal(runs,625)
  assert.equal(fictional,3)
  assert.ok(groupEdits>=550&&bracketEdits>=490)
  console.log({runs,fictional,groupEdits,bracketEdits})
}finally{await server.close()}
