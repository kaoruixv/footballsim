import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const [s,w,ctx,data]=await Promise.all(['engine/simulator','engine/worldBuilder','engine/simulationContext','data/historical/continentalDraws'].map(load));
  const hosts=['kenya','tanzania','uganda'];
  for (const start of [2024,2026,2027]) for (const mode of ['SEEDED_POTS','HISTORICAL_DRAW']) {
    const base=ctx.startTimeline(()=>w.createCustomYearState(start),57);
    ctx.runCommand(base,state=>{
      const t=s.createEdition({year:2027,type:'AFCON',nations:state.nations,settings:state.settings,withQualifications:true,drawMode:mode,completedTournaments:[]});
      assert.deepEqual(t.hostIds,hosts);
      assert.equal(t.hostVote,undefined);
      const z=t.qualificationZones[0];
      assert.equal(z.zoneStageType,'AFCON_2027');
      assert.equal(z.groups.length,6);
      assert.equal(z.byeTeamIds.length,42);
      assert.equal(z.groups.flatMap(g=>g.matches).length,12);
      assert.equal(s.wantsRecordedRound(z,2),mode==='HISTORICAL_DRAW');
      assert.deepEqual(s.roundDrawOptions(z,2027,'AFCON'),[2]);
      for(const g of z.groups)for(const m of g.matches)Object.assign(m,{played:true,homeScore:m.homeId===g.nationIds[0]?2:0,awayScore:m.awayId===g.nationIds[0]?2:0,winnerId:g.nationIds[0]});
      const seeded=s.advanceQualificationZoneRound({...z,historicalDraws:{2:false}},state.nations,2027,'AFCON');
      const redrawn=s.redrawQualificationZone(seeded,state.nations,2027,'AFCON').updatedZone;
      assert(redrawn.groups.every(g=>g.nationIds.filter(id=>hosts.includes(id)).length<=1));
      const recorded=s.restoreAfcon2027Draw(redrawn,state.nations,2027);
      const historical=s.advanceQualificationZoneRound({...z,historicalDraws:{2:true}},state.nations,2027,'AFCON');
      assert.deepEqual(recorded.groups.map(g=>g.nationIds),historical.groups.map(g=>g.nationIds));
      for(const r of [seeded,redrawn,recorded,historical]){
        assert.equal(r.groups.length,12);
        const ids=r.groups.flatMap(g=>g.nationIds);
        assert.equal(new Set(ids).size,48);
        assert.equal(r.groups.flatMap(g=>g.matches).length,144);
        assert(r.groups.every(g=>g.nationIds.filter(id=>hosts.includes(id)).length<=1));
        assert.deepEqual([...ids].sort(),[...z.byeTeamIds,...z.groups.map(g=>g.nationIds[0])].sort());
        assert.deepEqual(r.completedRounds[0].groups.map(g=>g.matches),z.groups.map(g=>g.matches));
      }
      const played={...recorded,groups:recorded.groups.map((g,i)=>i?g:{...g,matches:g.matches.map((m,j)=>j?m:{...m,played:true})})};
      assert.equal(s.restoreAfcon2027Draw(played,state.nations,2027),played);
      const result=s.runFixtures({...t,qualificationZones:[seeded]},state.nations,state.settings,{mode:'instant'}).updatedTournament;
      assert.equal(result.status,'FINISHED');
      assert.equal(result.participantIds.length,24);
      assert(hosts.every(id=>result.participantIds.includes(id)));
      for(const g of seeded.groups)assert.equal(g.nationIds.filter(id=>result.participantIds.includes(id)).length,2);
      console.log(start,mode,'hosts, preliminaries, 48 distinct group entrants, draw restore, 24 qualifiers passed');
      return state;
    });
  }
  const legacy=ctx.startTimeline(()=>w.createCustomYearState(2022),38);
  ctx.runCommand(legacy,state=>{
    const t=s.createEdition({year:2027,type:'AFCON',nations:state.nations,settings:state.settings,preferredHostIdOrIds:['morocco','tunisia'],withQualifications:true,drawMode:'SEEDED_POTS',completedTournaments:[]});
    assert.deepEqual(t.hostIds,['morocco','tunisia']);
    return state;
  });
  console.log('Pre-award alternate host selection preserved');
} finally {await server.close()}
