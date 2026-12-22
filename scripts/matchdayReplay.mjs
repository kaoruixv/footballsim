import assert from 'node:assert/strict';
export async function checkMatchday(server,createState) {
  const {matchAward,penaltyKick}=await server.ssrLoadModule('/src/engine/squads.ts');
  const sim=await server.ssrLoadModule('/src/engine/simulator.ts');
  const {rankCards}=await server.ssrLoadModule('/src/engine/cardRankings.ts');
  const card=(playerName,type)=>({teamId:'italy',playerName,type});
  const tournament={status:'GROUPS',suspendedPlayerKeys:{'italy::A':2},knockoutMatches:[],groups:[{matches:[
    {played:true,cards:[card('B','YELLOW'),card('B','YELLOW'),card('A','RED')]}]}]};
  assert.deepEqual(rankCards(tournament,true,'yellow').map(r=>[r.name,r.yellow,r.red,r.ban]),[['B',2,0,0],['A',0,1,2]]);
  assert.equal(rankCards(tournament,true,'red')[0].name,'A');
  assert.equal(rankCards({...tournament,suspendedPlayerKeys:{}},true,'red')[0].ban,0);
  const player=(name,position,rating)=>({id:name,name,position,rating,isReal:true});
  const striker=player('Forward','FW',85), keeper=player('Keeper','GK',80);
  const sides=[{id:'home',squad:[striker],shotsFaced:0,conceded:0},{id:'away',squad:[keeper],shotsFaced:31,conceded:1}];
  const award=matchAward(sides,[{teamId:'home',scorerName:'Forward',minute:42}]);
  assert.equal(award.name,'Keeper');
  assert.match(award.reason,/30 estimated saves/);
  const rout=matchAward([sides[0],{...sides[1],shotsFaced:17,conceded:6}],
    [{teamId:'home',scorerName:'Forward'},{teamId:'home',scorerName:'Forward'}]);
  assert.equal(rout.name,'Forward');
  const random=Math.random;
  function saved(rating) {
    let seed=11, saves=0;
    try {
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
      for(let i=0;i<4000;i++) saves+=Number(penaltyKick('home',[striker],[{...keeper,rating}],0).outcome==='saved');
    } finally {Math.random=random}
    return saves;
  }
  assert.ok(saved(95)>saved(65)+350);
  function shootoutWins(rating) {
    let seed=153,wins=0;
    try {
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
      const squad=Array.from({length:10},(_,i)=>player('Taker '+i,'FW',80));
      for(let i=0;i<600;i++) {
        const kicks=[];
        const scores=sim.playShootout(['home','away'],[[...squad,{...keeper,rating}],[...squad,keeper]],kicks);
        assert.deepEqual(scores,['home','away'].map(id=>kicks.filter(k=>k.teamId===id && k.outcome==='scored').length));
        wins+=Number(scores[0]>scores[1]);
      }
    } finally {Math.random=random}
    return wins;
  }
  assert.ok(shootoutWins(94)>shootoutWins(66)+70);
  for(const [year,id] of [[1990,'CAF'],[2006,'CAF'],[2018,'AFC'],[2022,'AFC']]) {
    const {nations}=createState(year);
    const cup=sim.createTournament(year,'WORLD_CUP',nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    const zone=cup.qualificationZones.find(z=>z.id==='zone_'+id);
    const direct=sim.startRecordedSecondRound(zone,nations,year);
    assert.equal(direct.currentRound,2,year);
    assert.equal(direct.completedRounds.length,0);
    assert.ok(direct.groups.every(g=>g.matches.every(m=>!m.played)));
    const expected=direct.groups.map(g=>g.nationIds);
    const field=new Set(expected.flat());
    const alternate=sim.startRecordedSecondRound({...zone,historicalRound2:false},nations,year);
    assert.deepEqual(new Set(alternate.groups.flatMap(g=>g.nationIds)),field);
    let from,to;
    for(const g of zone.groups) {
      let winner=g.nationIds.find(id=>field.has(id));
      if (!from && g.matches.length && g.nationIds.length===2) {
        from=winner; to=g.nationIds.find(id=>id!==from);winner=to;
      }
      for(const m of g.matches) Object.assign(m,{played:true,homeScore:Number(m.homeId===winner),awayScore:Number(m.awayId===winner),winnerId:winner});
    }
    assert.ok(from && to);
    const played=sim.advanceQualificationZoneRound(zone,nations,year);
    assert.deepEqual(played.groups.map(g=>g.nationIds),expected.map(ids=>ids.map(id=>id===from?to:id)));
  }
  for(const [year,competition,zoneType,targets] of [
    [1934,'WORLD_CUP','CONCACAF_1934',[2,3]],[1990,'WORLD_CUP','CAF_1990',[3]],
    [1958,'WORLD_CUP','AFRO_ASIA_1958',[2,3,4]],
    [2015,'AFCON','AFCON_2015',[2,3,4]],
    [2018,'WORLD_CUP','AFC_WC_32',[3]],[2022,'WORLD_CUP','AFC_WC_32',[3]]]) {
    const {nations}=createState(year);
    const cup=sim.createTournament(year,competition,nations,'AUTO',undefined,true,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    const zone=cup.qualificationZones.find(z=>z.zoneStageType===zoneType);
    for(const target of targets) {
      const next=sim.startRecordedStage(zone,nations,year,target,competition);
      assert.equal(next.currentRound,target);
      assert.equal(next.completedRounds.length,0);
      assert.ok(next.groups.flatMap(g=>g.nationIds).every(id=>nations[id]));
      assert.ok(next.groups.flatMap(g=>g.matches).every(m=>!m.played));
      if(year===2015 && target===4) assert.deepEqual(next.groups[0].nationIds,['nigeria','south_africa','sudan','congo']);
      if(year===1934 && target===3) assert.deepEqual(next.groups[0].nationIds,['usa','mexico']);
    }
  }
  console.log('Losing keeper, penalty ability, historical entry and exact berth inheritance passed.');
}
