import assert from 'node:assert/strict';

export async function checkInvitationDraw(server){
  const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts');
  const sim=await load('simulator');
  const {qualifiesHostBid,pickBidOptions,runHostVote}=await load('hostVoting');
  const {createCustomYearState}=await load('worldBuilder');
  const {fixtureMatrix,fixtureScore}=await load('fixtureMatrix');
  const {nations}=createCustomYearState(1906);
  const launch=(roster=nations,host,history=[])=>sim.createTournament(1906,'WORLD_CUP',roster,'AUTO',host,false,
    undefined,[],35,'ERA_AUTO','INVITATIONS',[],history);
  const original=Math.random;
  let seed=1906;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try{
    const hosts={},counts={},fields=new Set();
    const pool=sim.getEligibleNations(nations,'WORLD_CUP',1906);
    const qualified=pool.filter(n=>qualifiesHostBid([n.id],'WORLD_CUP',1906,nations));
    for(let i=0;i<5000;i++){
      const t=launch();
      assert.equal(t.participantIds.length,8);
      assert.equal(new Set(t.participantIds).size,8);
      assert.equal(t.invitationRanking.length,pool.length-1);
      assert.equal(t.invitationRanking.filter(r=>r.invited).length,7);
      assert.ok(t.participantIds.includes(t.hostId));
      hosts[t.hostId]=(hosts[t.hostId]??0)+1;
      for(const id of t.participantIds)counts[id]=(counts[id]??0)+1;
      fields.add([...t.participantIds].sort().join());
    }
    for(const n of pool){
      if(qualified.some(q=>q.id===n.id)) assert.ok(Math.abs(hosts[n.id]-5000/qualified.length)<250);
      else assert.equal(hosts[n.id],undefined);
      assert.ok(counts[n.id]>0&&counts[n.id]<5000);
    }
    assert.ok(fields.size>100);
    console.log('5,000 invitation draws · distinct fields',fields.size,'· hosts',hosts);
    const inverted=structuredClone(nations);
    for(const n of Object.values(inverted))n.elo=3500-n.elo;
    for(let i=1;i<=100;i++){
      seed=i;
      const a=launch();
      seed=i;
      const b=launch(inverted);
      assert.equal(a.hostId,b.hostId);
      assert.deepEqual(a.invitationRanking,b.invitationRanking);
      assert.deepEqual(a.participantIds,b.participantIds);
      assert.notEqual(launch(nations,undefined,[{...a,year:1902}]).hostId,a.hostId);
    }
    assert.equal(launch(nations,'france').hostId,'france');
    assert.equal(launch(nations,['england','france']).participantIds.length,8);
    const era=createCustomYearState(1930).nations;
    const vote=(groups)=>runHostVote(1930,'WORLD_CUP',era,[],100,undefined,groups);
    assert.equal(vote([['dutch_guiana']]),null);
    assert.equal(vote([['dutch_guiana','uruguay']]),null);
    assert.equal(vote([['dutch_guiana'],['uruguay']]).winnerId,'uruguay');
    for (const bid of pickBidOptions(1930,'WORLD_CUP',era,[])) assert(qualifiesHostBid(bid.nationIds,'WORLD_CUP',1930,era));
    assert.equal(sim.createTournament(1930,'WORLD_CUP',era,'AUTO','dutch_guiana'),null);
    const historical=sim.createTournament(1930,'WORLD_CUP',createCustomYearState(1930).nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    assert.equal(historical.hostId,'uruguay');
    assert.equal(historical.teamCount,13);
    const base=launch().groups[0].matches.map(m=>({...m,played:true,homeScore:2,awayScore:1}));
    assert.equal(base.length,6);
    const first=base[0];
    const forward=first.homeId+'|'+first.awayId,reverse=first.awayId+'|'+first.homeId;
    for(const flip of [true,false]){
      const po={...first,id:'playoff',stage:'PLAYOFF',homeScore:4,awayScore:3};
      if(flip)[po.homeId,po.awayId]=[po.awayId,po.homeId];
      const cells=fixtureMatrix([...base,po]);
      assert.equal(cells.size,12);
      assert.deepEqual(cells.get(forward),[first,po]);
      assert.deepEqual(cells.get(reverse),[first,po]);
      for(const m of base){
        assert.equal(fixtureScore(cells.get(m.homeId+'|'+m.awayId)[0],m.homeId),'2–1');
        assert.equal(fixtureScore(cells.get(m.awayId+'|'+m.homeId)[0],m.awayId),'1–2');
      }
    }
    const second={...first,id:'return',homeId:first.awayId,awayId:first.homeId,played:false};
    const both=fixtureMatrix([...base,second]);
    assert.deepEqual(both.get(forward),[first]);
    assert.deepEqual(both.get(reverse),[second]);
    console.log('Elo independence, rotation, manual hosts, historical 1930, mirrored playoff and return fixtures passed.');
  }finally{Math.random=original}
}
