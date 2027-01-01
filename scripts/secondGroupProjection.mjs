import assert from 'node:assert/strict';
import {createServer} from 'vite';

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts');
  const s=await load('simulator'), c=await load('simulationContext');
  const w=await load('worldBuilder'), p=await load('secondGroupProjection');
  // Deterministic synthetic test results, not historical claims. Rank every
  // group from its entrant order without introducing draws or tied points.
  const reserve=g=>({...g,matches:g.matches.map(m=>{
    if(m.played)return m;
    const a=g.nationIds.indexOf(m.homeId),b=g.nationIds.indexOf(m.awayId);
    const [homeScore,awayScore]=a<b?[Math.abs(b-a)+1,0]:[0,Math.abs(b-a)+1];
    return {...m,predetermined:{...m,homeScore,awayScore,played:true,winnerId:a<b?m.homeId:m.awayId}};
  })});
  const play=g=>({...g,matches:g.matches.map(m=>m.predetermined??m)});
  const pairings=t=>t.groups.flatMap(g=>g.matches.map(m=>[m.id,m.homeId,m.awayId]));
  for(const [year,counts] of [[1950,[4]],[1974,[4,4]],[1978,[4,4]],[1982,[3,3,3,3]]]){
    const world=c.startTimeline(()=>{
      const state=w.createCustomYearState(year);
      return {...state,activeTournament:s.createEdition({type:'WORLD_CUP',year,drawMode:'HISTORICAL_DRAW',
        withQualifications:false,nations:state.nations,settings:state.settings,completedTournaments:[]})};
    },year);
    const t=world.activeTournament;
    assert(s.needsFinalsSecondGroupStage(t),year+' format');
    assert.equal(p.projectSecondGroupStep(t,world.nations,world.settings),t);
    const reserved={...t,groups:t.groups.map(reserve)};
    const frozen=JSON.stringify(reserved),nations=JSON.stringify(world.nations);
    const before={...world,activeTournament:reserved};
    const after=c.runCommand(before,v=>({...v,activeTournament:p.projectSecondGroupStep(reserved,v.nations,v.settings)}));
    const next=after.activeTournament;
    assert.equal(JSON.stringify(reserved),frozen,'no input mutation');
    assert.equal(JSON.stringify(after.nations),nations,'no nation effects');
    assert.deepEqual(after.simulation,before.simulation,'no live RNG consumption');
    assert.equal(after.currentYear,before.currentYear);
    assert.equal(next.status,'GROUPS');
    assert.equal(next.firstStageGroups,reserved.groups,'raw first-stage rows retained');
    assert(next.firstStageGroups.every(g=>!g.officialTable));
    assert.equal(next.championId,t.championId);
    assert.deepEqual(next.groups.map(g=>g.nationIds.length),counts);
    assert(next.groups.every(g=>g.matches.every(m=>!m.played&&!m.predetermined)));
    const official=c.withWorld(world,()=>s.startFinalRounds({...reserved,groups:reserved.groups.map(play)},world.nations));
    assert.deepEqual(pairings(next),pairings(official),'same draw as a chronological transition');
    assert.equal(p.projectSecondGroupStep(next,world.nations,world.settings),next,'idempotent');
    // A correction to the top-vs-bottom score changes the projected participants.
    const group=reserved.groups.find(g=>g.nationIds.length>=3);
    const bottom=group.nationIds.at(-1);
    const corrected={...reserved,groups:reserved.groups.map(g=>g===group?{...g,matches:g.matches.map(m=>{
      if(!m.predetermined||![m.homeId,m.awayId].includes(bottom))return m;
      const homeWins=m.homeId===bottom;
      return {...m,predetermined:{...m.predetermined,homeScore:homeWins?10:0,awayScore:homeWins?0:10,winnerId:bottom}};
    })}:g)};
    const redraw=c.withWorld(world,()=>p.projectSecondGroupStep(corrected,world.nations,world.settings));
    assert.notDeepEqual(pairings(redraw),pairings(next),'corrected first-stage results redraw downstream fixtures');
    assert(!redraw.groups.flatMap(g=>g.matches).some(m=>m.predetermined||m.played));
    const second={...next,groups:next.groups.map(reserve)};
    const ko=c.withWorld(world,()=>s.refreshProjectedFinals(second,world.nations,world.settings));
    assert.equal(ko.status,'GROUPS');
    assert.equal(ko.championId,t.championId);
    if(year===1950)assert.equal(ko.knockoutMatches.length,0);
    else assert(ko.knockoutMatches.some(m=>m.homeId&&m.awayId),'next knockout participants drawn');
    console.log(year, counts.join('x'), next.groups.flatMap(g=>g.matches).length, 'second-stage fixtures and projected final path');
  }
}finally{await server.close()}
