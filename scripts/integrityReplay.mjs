import assert from 'node:assert/strict';

export async function checkIntegrity(server){
  const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts');
  const sim=await load('simulator');
  const {createCustomYearState}=await load('worldBuilder');
  const {changeResult,rollbackTournament,abandonWithRecord}=await load('matchChanges');
  const {decision}=await load('resultRules');
  const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts');
  const original=Math.random;
  let seed;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try{
    seed=72;
    const world=createCustomYearState(2022);
    const cup=(qual=false)=>sim.createTournament(2022,'WORLD_CUP',world.nations,'AUTO',undefined,qual,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    const base=cup();
    const run=(t,nations,mode,opts={})=>sim.runFixtures(t,nations,world.settings,{mode,...opts});
    const snap=JSON.stringify(world);
    const first=base.groups[0].matches[0];
    const {getSquadForNation}=await load('squads');
    const banned=getSquadForNation(world.nations[first.homeId],2022,'WORLD_CUP').find(p=>p.position==='GK').name;
    base.suspendedPlayerKeys={[first.homeId+'::'+banned]:1};
    const route=mode=>{
      seed=345;
      let t=structuredClone(base),n=structuredClone(world.nations);
      const step=(mode,opts)=>{const r=run(t,n,mode,opts);t=r.updatedTournament;n=r.updatedNations};
      if(mode==='instant')step(mode);
      else{
        if(mode==='manual'){
          for(const day of [1,2,3]) for(const g of base.groups) for(const m of g.matches)
            if(m.matchday===day)step('day',{id:m.id,day});
        }else step(mode,{maxYear:2022});
        t=sim.startFinalRounds(t,n);
        for(let i=0;i<8&&t.status!=='FINISHED';i++)step(mode==='manual'?'round':mode,{maxYear:2022});
      }
      assert.equal(t.status,'FINISHED');
      assert.ok(!t.groups[0].matches[0].stats.lineups[first.homeId].some(a=>a.name===banned));
      assert.deepEqual(sim.restoreDiscipline(t).suspendedPlayerKeys,t.suspendedPlayerKeys);
      sim.creditTitle(t,n);
      return {t,n};
    };
    const instant=route('instant');
    for(const mode of ['manual','window','all']){
      const result=route(mode);
      assert.deepEqual(result.t,instant.t);
      assert.deepEqual(result.n,instant.n);
    }
    assert.equal(instant.n[instant.t.championId].titles.WORLD_CUP,world.nations[instant.t.championId].titles.WORLD_CUP+1);
    console.log('Seeded match, bulk, calendar and instant finals agree including lineups, venues, ledgers, awards and titles.');
    const played=run(base,world.nations,'instant');
    const done=played.updatedTournament;
    const state={...world,nations:played.updatedNations,activeTournament:done};
    validateTimeline(state);
    const sf=done.knockoutMatches.find(m=>m.id==='SF_0');
    const opposite=sf.homeId===sf.winnerId?[0,1]:[1,0];
    const changed=changeResult(state,sf.id,{score:opposite});
    const settled=changed.activeTournament;
    assert.equal(settled.status,'FINISHED');
    assert.ok(settled.knockoutMatches.every(x=>x.played));
    assert.equal(settled.knockoutMatches.find(x=>x.stage==='THIRD').homeId,sf.winnerId);
    assert.deepEqual(settled.knockoutMatches.find(x=>x.id==='SF_1'),done.knockoutMatches.find(x=>x.id==='SF_1'));
    validateTimeline(JSON.parse(JSON.stringify(changed)));
    const final=settled.knockoutMatches.find(x=>x.stage==='FINAL');
    assert.notEqual(final.homeId,sf.winnerId);
    assert.ok(final.stats);
    assert.equal(final.winnerId,settled.championId);
    const sameWinner=changeResult(state,sf.id,{score:sf.homeId===sf.winnerId?[9,0]:[0,9]}).activeTournament;
    for(const stage of ['THIRD','FINAL']){
      const prev=done.knockoutMatches.find(m=>m.stage===stage);
      const next=sameWinner.knockoutMatches.find(m=>m.stage===stage);
      assert.deepEqual([next.homeScore,next.awayScore,next.winnerId],[prev.homeScore,prev.awayScore,prev.winnerId]);
    }
    assert.equal(done.status,'FINISHED');
    assert.equal(done.knockoutMatches.find(x=>x.stage==='FINAL').played,true);
    assert.throws(()=>changeResult(state,first.id,{score:[2,1]}),/later draw/);
    assert.ok([final.homeId,final.awayId].includes(settled.championId));
    assert.notEqual(settled.championId,sf.winnerId);
    for(const bad of [-1,NaN,Infinity,0.3,100,null,'1']) assert.throws(()=>changeResult(changed,final.id,{score:[bad,0]}));
    for(const kicks of [undefined,[-1,1],[2,2],[4,3.5]])assert.throws(()=>changeResult(changed,final.id,{score:[0,0],kicks}));
    assert.throws(()=>changeResult(changed,final.id,{score:[1,1],regulation:[0,1],kicks:[4,3]}));
    function checkShootout(match,target){
      const ids=[match.homeId,match.awayId],made=[0,0],taken=[0,0];
      assert.deepEqual([match.homePen,match.awayPen],target);
      assert.equal(match.winnerId,ids[Number(target[1]>target[0])]);
      assert.ok(match.shootout.length);
      const first=ids.indexOf(match.shootout[0].teamId);
      for(const [i,k] of match.shootout.entries()){
        const side=(first+i)%2,pool=match.shootoutPools[side];
        assert.equal(k.teamId,ids[side]);
        assert.equal(k.keeperId,match.shootoutPools[1-side].keeperId);
        assert.equal(k.takerId,pool.order[taken[side]%pool.order.length]);
        taken[side]++;
        if(k.outcome==='scored')made[side]++;
        const done=i<10?made[0]>made[1]+5-taken[1]||made[1]>made[0]+5-taken[0]:
          taken[0]===taken[1]&&made[0]!==made[1];
        assert.equal(done,i===match.shootout.length-1);
      }
      assert.deepEqual(made,target);
    }
    const sequences=new Set();
    for(let i=0;i<64;i++){
      const f={score:[2,2],regulation:[1,1],kicks:[3,4]};
      const edited=changeResult(changed,final.id,f);
      const m=edited.activeTournament.knockoutMatches.find(x=>x.id===final.id);
      for(const id of [m.homeId,m.awayId])assert.equal(m.goals.filter(g=>g.teamId===id&&g.minute<=90).length,1);
      assert.equal(m.goals.length,4);
      assert.equal(m.winnerId,m.awayId);
      assert.equal(changeResult(edited,m.id,f),edited);
      if(i===0){
        const other=changeResult(edited,m.id,{...f,kicks:[4,3]});
        const corrected=other.activeTournament.knockoutMatches.find(x=>x.id===m.id);
        assert.equal(corrected.winnerId,m.homeId);
        for(const key of ['cards','goals','stats','ratingContext'])assert.deepEqual(corrected[key],m[key]);
      }
      const refreshed=changeResult(edited,m.id,f,true);
      const fresh=refreshed.activeTournament.knockoutMatches.find(x=>x.id===m.id);
      for(const key of ['effects','venueId','ratingContext','winnerId','regulation','homePen','awayPen'])assert.deepEqual(fresh[key],m[key]);
      assert.deepEqual(sim.restoreDiscipline(refreshed.activeTournament).suspendedPlayerKeys,refreshed.activeTournament.suspendedPlayerKeys);
      checkShootout(fresh,f.kicks);
      sequences.add(fresh.shootout.map(k=>k.outcome).join());
      assert.notDeepEqual(fresh.goals,m.goals);
      assert.notDeepEqual(fresh.stats,m.stats);
      for(const id of [m.homeId,m.awayId]){
        const goals=fresh.goals.filter(g=>g.teamId===id);
        assert.equal(goals.length,2);
        assert.equal(goals.filter(g=>g.minute<=90).length,1);
        for(const goal of goals){
          const active=fresh.stats.lineups[id].filter(a=>a.on<=goal.minute&&goal.minute<(a.off??121));
          assert.ok(active.some(a=>a.playerId===goal.scorerId));
          if(goal.assistId)assert.ok(active.some(a=>a.playerId===goal.assistId&&goal.assistId!==goal.scorerId));
        }
      }
      assert.deepEqual(refreshed.activeTournament.goldenBoot,sim.finalizeTournamentSummary(refreshed.activeTournament,refreshed.nations).goldenBoot);
      assert.equal(refreshed.nations,edited.nations);
    }
    assert(sequences.size>1);
    for(const kicks of [[3,0],[1,4],[5,3],[3,5],[5,4],[7,8],[13,12]]){
      const fixed={score:[1,1],regulation:[1,1],kicks};
      const getFinal=x=>x.activeTournament.knockoutMatches.find(m=>m.id===final.id);
      const initial=changeResult(changed,final.id,fixed,true);
      const snapshot=JSON.stringify(initial);
      const rerolled=changeResult(initial,final.id,fixed,true);
      assert.equal(JSON.stringify(initial),snapshot);
      checkShootout(getFinal(initial),kicks);
      checkShootout(getFinal(rerolled),kicks);
      assert.notDeepEqual(getFinal(initial).shootout,getFinal(rerolled).shootout);
      assert.equal(changeResult(rerolled,final.id,fixed),rerolled);
      validateTimeline(JSON.parse(JSON.stringify(rerolled)));
    }
    console.log('Fixed shootout totals, regenerated kick logs, early finishes, sudden death and goalkeeper eligibility passed.');
    console.log('Automatic semifinal correction, final and third place, protected rounds, validation and 64 shootout timelines passed.');
    const groups=run(base,world.nations,'all');
    const redraw=sim.redrawFinalsGroups(groups.updatedTournament,groups.updatedNations);
    assert.deepEqual(redraw.updatedTournament.suspendedPlayerKeys,base.suspendedPlayerKeys);
    assert.deepEqual(redraw.updatedTournament.yellowCardCounts,{});
    const swapped=sim.swapFinalsGroupTeams(groups.updatedTournament,0,base.groups[0].nationIds[0],1,base.groups[1].nationIds[1],groups.updatedNations);
    assert.ok(swapped.updatedTournament.groups.slice(0,2).every(g=>g.matches.every(m=>!m.played)));
    assert.deepEqual(swapped.updatedTournament.groups[2].matches,groups.updatedTournament.groups[2].matches);
    const rollback=rollbackTournament(state);
    for(const [id,n] of Object.entries(world.nations))for(const after of [rollback.nations,redraw.updatedNations]){
      assert.equal(after[id].elo,n.elo,id);
      assert.equal(after[id].tempPrestigeBoost??0,n.tempPrestigeBoost??0);
    }
    const custom={...base,type:'CUSTOM',customConfig:{affectRatings:false}};
    const unrated=run(custom,world.nations,'instant');
    sim.creditTitle(unrated.updatedTournament,unrated.updatedNations);
    assert.deepEqual(unrated.updatedNations,world.nations);
    const qual=cup(true);
    const group={name:'Pair',nationIds:['portugal','spain'],matches:['one','two'].map((id,i)=>({id,stage:'QUAL',matchday:i+1,matchYear:2022,
      homeId:i?'spain':'portugal',awayId:i?'portugal':'spain',homeScore:null,awayScore:null,played:false}))};
    const pair={...world,activeTournament:{...qual,qualificationZones:[{...qual.qualificationZones[0],groups:[group],confederation:'UEFA'}]}};
    const legs=s=>s.activeTournament.qualificationZones[0].groups[0].matches;
    const playoffBase={...pair,activeTournament:{...pair.activeTournament,playoffPhase:'ACTIVE',playoffMatches:[
      {...group.matches[0],stage:'PLAYOFF',id:'PS_0'},
      {...group.matches[1],stage:'PLAYOFF',id:'PF_0',homeId:'italy',awayId:null}
    ]}};
    const semiWon=changeResult(playoffBase,'PS_0',{score:[1,0]});
    const pending=changeResult(semiWon,'PS_0',{score:[0,1]}).activeTournament;
    assert.equal(pending.playoffMatches[1].played,false);
    assert.equal(pending.playoffMatches[1].awayId,'spain');
    assert.equal(pending.playoffPhase,'ACTIVE');
    const complete=changeResult(semiWon,'PF_0',{score:[1,0]});
    const correctedPath=changeResult(complete,'PS_0',{score:[0,1]}).activeTournament;
    assert.equal(correctedPath.playoffPhase,'DONE');
    assert.equal(correctedPath.playoffMatches[1].awayId,'spain');
    assert.ok(correctedPath.playoffMatches[1].stats.lineups.spain);
    assert.equal(complete.activeTournament.playoffMatches[1].awayId,'portugal');
    assert.equal(run(pair.activeTournament,world.nations,'day',{id:'two'}).playedCount,0);
    assert.throws(()=>changeResult(pair,'two',{score:[2,1]}),/first leg/);
    const leg1=changeResult(pair,'one',{score:[1,0]});
    assert.throws(()=>changeResult(leg1,'two',{score:[1,0]}),/shootout/);
    const leg2=changeResult(leg1,'two',{score:[1,0],kicks:[3,4]});
    assert.equal(legs(leg2)[1].winnerId,'spain');
    assert.equal(legs(leg2)[1].tieWinnerId,'portugal');
    assert.equal(sim.computeGroupStandings(leg2.activeTournament.qualificationZones[0].groups[0],world.nations,2022,'WORLD_CUP','UEFA')[0].nationId,'portugal');
    const ahead=changeResult(leg2,'one',{score:[2,0]});
    const second=legs(ahead)[1];
    assert.ok(second.played);
    assert.deepEqual([second.homeScore,second.awayScore,second.homePen,second.tieWinnerId],[1,0,null,'portugal']);
    const level=legs(changeResult(ahead,'one',{score:[1,0]}))[1];
    assert.deepEqual(level.regulation,[1,0]);
    assert.ok(level.played&&level.wentToExtraTime&&level.tieWinnerId);
    assert.equal(decision(group.matches[1],'WORLD_CUP',2022,true,{first:legs(leg1)[0],confederation:'CAF'}).margin(2,1),-1);
    const old=decision({...final,matchYear:1966},'WORLD_CUP',1966,true);
    assert.throws(()=>old.validate({score:[1,1],replay:[0,0]}));
    old.validate({score:[1,1],replay:[0,0],lots:final.homeId});
    const suspended=sim.applyDisciplinaryCardUpdates(base,{...first,played:true,cards:[{playerName:'Test',teamId:first.homeId,type:'RED',minute:2,banLength:2}]});
    assert.equal(suspended.suspendedPlayerKeys[first.homeId+'::Test'],2);
    assert.equal(sim.applyDisciplinaryCardUpdates(suspended,{...first,played:true,awardedScore:[3,0]}),suspended);
    console.log('Swaps, redraw, rollback, unrated cup, two-leg ordering, away goals, replays, lots and suspensions passed.');
    const review=run(qual,world.nations,'window',{maxYear:2022});
    const uefa=t=>t.qualificationZones.find(z=>z.confederation==='UEFA');
    assert.ok(sim.pendingReview(uefa(review.updatedTournament)));
    const waiting=run(review.updatedTournament,review.updatedNations,'all');
    assert.ok(sim.pendingReview(uefa(waiting.updatedTournament)));
    const confirmed=sim.advanceReviewedZone(uefa(waiting.updatedTournament),waiting.updatedTournament,waiting.updatedNations,[]);
    assert.equal(confirmed.eligibilityResolution,'CONFIRMED');
    for(const rank of [0,1,3]){
      const zone=structuredClone(uefa(qual));
      zone.playoffExclusions=['russia'];
      for(const g of zone.groups){
        const order=g.nationIds.filter(id=>id!=='russia');
        if(g.nationIds.includes('russia')) order.splice(rank,0,'russia');
        for(const m of g.matches){
          const h=order.indexOf(m.homeId)<order.indexOf(m.awayId);
          Object.assign(m,{homeScore:Number(h),awayScore:Number(!h),played:true});
        }
      }
      const next=sim.advanceReviewedZone(zone,qual,world.nations,[]);
      assert.ok(!next.qualifiedIds.includes('russia'));
      const tie=next.groups.find(g=>g.nationIds.includes('russia'));
      if(rank===1){
        assert.ok(tie.walkoverWinnerId&&tie.walkoverWinnerId!=='russia');
        assert.equal(tie.matches.length,0);
        assert.equal(tie.cancelledPlayoffFixture.played,false);
        assert.equal(tie.cancelledPlayoffFixture.effects,undefined);
        const eligible=sim.advanceReviewedZone({...zone,playoffExclusions:[]},qual,world.nations,[]);
        assert.equal(eligible.groups.find(g=>g.nationIds.includes('russia')).matches.length,1);
      }else assert.ok(!tie);
    }
    const kept=abandonWithRecord({...world,nations:groups.updatedNations,activeTournament:groups.updatedTournament});
    assert.deepEqual(kept.abandonedTournaments[0].groups,groups.updatedTournament.groups);
    assert.equal(kept.activeTournament,null);
    assert.equal(kept.tournaments.length,0);
    assert.deepEqual(kept.nations,groups.updatedNations);
    validateTimeline(JSON.parse(JSON.stringify(kept)));
    const {processEventsUpToYear}=await load('calendarAdvance');
    const aged=processEventsUpToYear({...world,currentYear:2023,nations:groups.updatedNations,activeTournament:groups.updatedTournament},2023);
    const without=processEventsUpToYear({...world,currentYear:2023},2023);
    assert.deepEqual(rollbackTournament(aged).playerRatingOffsets,without.playerRatingOffsets);
    const cap=structuredClone(world.nations);
    cap[first.homeId].elo=sim.clampElo(5000);
    const capped=changeResult({...world,nations:cap,activeTournament:base},first.id,{score:[31,0]});
    assert.equal(rollbackTournament(capped).nations[first.homeId].elo,cap[first.homeId].elo);
    const other=structuredClone(capped);
    other.nations[first.awayId].elo+=7;
    assert.equal(rollbackTournament(other).nations[first.awayId].elo,cap[first.awayId].elo+7);
    const damaged=structuredClone(capped);
    damaged.activeTournament.groups[0].matches[0].effects.home='broken';
    assert.throws(()=>validateTimeline(damaged),/match effects/);
    const automatic=run(qual,world.nations,'instant').updatedTournament;
    assert.equal(uefa(automatic).eligibilityResolution,'AUTOMATIC');
    assert.equal(automatic.status,'FINISHED');
    assert.equal(JSON.stringify(world),snap);
    assert.equal(createCustomYearState(2110).currentYear,2110);
    console.log('2022 review gate and recorded default, detached inputs and year boundaries passed.');
  }finally{Math.random=original}
}
