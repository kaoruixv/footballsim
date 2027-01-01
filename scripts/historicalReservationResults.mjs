import assert from 'node:assert/strict';
import {createServer} from 'vite';

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
  const {availableHistoricalResult,historicalResult}=await server.ssrLoadModule('/src/data/historical/combinedFixtureRecords.ts');
  const tournament=(type,year,teamCount)=>({type,year,teamCount,drawMode:'HISTORICAL_DRAW',qualificationZones:[]});
  const match=(homeId,awayId,stage,slotIndex)=>({id:'test',homeId,awayId,stage,slotIndex,played:false,homeScore:null,awayScore:null});
  const wc=tournament('WORLD_CUP',2026,48);
  const england=match('england','dr_congo','R32',11);
  assert.equal(historicalResult(wc,england,'2026-07-01'),undefined);
  assert.deepEqual(availableHistoricalResult(wc,england)?.score,[2,1]);
  assert.deepEqual(availableHistoricalResult(wc,match('dr_congo','england','R32',11))?.score,[1,2]);
  assert.equal(availableHistoricalResult(wc,match('england','senegal','R32',11)),undefined);
  assert.equal(availableHistoricalResult({...wc,drawMode:'AUTO'},england),undefined);
  assert.equal(availableHistoricalResult(wc,{...england,played:true}),undefined);
  assert.deepEqual(availableHistoricalResult(wc,match('belgium','senegal','R32',7))?.regulation,[2,2]);
  assert.deepEqual(availableHistoricalResult(wc,match('colombia','switzerland','R16',7))?.kicks,[3,4]);
  assert.deepEqual(availableHistoricalResult(wc,match('mexico','south_africa','GROUP'))?.score,[2,0]);
  assert.equal(availableHistoricalResult(wc,match('mexico','south_africa','QUAL')),undefined);
  const baltic=tournament('BALTIC_CUP',2026,4);
  assert.deepEqual(availableHistoricalResult(baltic,match('latvia','lithuania','SF'))?.kicks,[4,5]);
  assert.equal(availableHistoricalResult(baltic,match('latvia','lithuania','FINAL')),undefined);
  const aff=tournament('AFF_CUP',2026,10);
  assert.deepEqual(availableHistoricalResult(aff,match('brunei','timor_leste','QUAL'))?.score,[0,3]);
  assert.equal(availableHistoricalResult(aff,match('brunei','timor_leste','GROUP')),undefined);
  const afcon=tournament('AFCON',2027,24);
  assert.deepEqual(availableHistoricalResult(afcon,match('eritrea','eswatini','QUAL'))?.score,[2,0]);
  assert.equal(availableHistoricalResult(afcon,match('eritrea','eswatini','GROUP')),undefined);
  const unl=tournament('NATIONS_LEAGUE',2027,54);
  assert.equal(availableHistoricalResult(unl,match('belgium','germany','QF')),undefined);
  const {createCustomYearState}=await server.ssrLoadModule('/src/engine/worldBuilder.ts');
  const {createTournament,startRecordedStage,advanceFinalsSecondGroupStage}=await server.ssrLoadModule('/src/engine/simulator.ts');
  const create=(year,type)=>createTournament(year,type,createCustomYearState(year).nations,'AUTO',undefined,true,
    undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
  for(const [year,firstCount,secondCount] of [[1950,16,6],[1974,24,12],[1978,24,12],[1982,36,12]]){
    const {nations}=createCustomYearState(year);
    const cup=createTournament(year,'WORLD_CUP',nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    const firstMatches=cup.groups.flatMap(g=>g.matches);
    assert.equal(firstMatches.filter(m=>availableHistoricalResult(cup,m)).length,firstCount,`${year} first round`);
    const sample=firstMatches[0];
    assert.equal(availableHistoricalResult({...cup,drawMode:'SEEDED_POTS'},sample),undefined);
    assert(availableHistoricalResult({...cup,drawMode:'SEEDED_POTS',useRecordedFinals:true},sample));
    const played={...cup,groups:cup.groups.map(g=>({...g,matches:g.matches.map(m=>{
      const {score}=availableHistoricalResult(cup,m);
      return {...m,played:true,homeScore:score[0],awayScore:score[1]};
    })}))};
    const second=advanceFinalsSecondGroupStage(played,nations);
    const secondMatches=second.groups.flatMap(g=>g.matches);
    assert.equal(secondMatches.filter(m=>availableHistoricalResult(second,m)).length,secondCount,`${year} second round`);
    assert.equal(availableHistoricalResult(cup,secondMatches[0]),undefined,`${year} wrong group stage`);
    assert.deepEqual(availableHistoricalResult(second,sample),availableHistoricalResult(cup,sample));
    const actual=availableHistoricalResult(second,secondMatches[0]);
    assert.deepEqual(availableHistoricalResult(second,{...secondMatches[0],homeId:secondMatches[0].awayId,awayId:secondMatches[0].homeId}).score,[actual.score[1],actual.score[0]]);
  }
  const wc78=tournament('WORLD_CUP',1978,16);
  assert.equal(availableHistoricalResult(wc78,match('argentina','netherlands','FINAL')),undefined); // extra-time details absent
  const africa=create(2027,'AFCON');
  const preliminary=africa.qualificationZones[0];
  assert(preliminary.groups.flatMap(g=>g.matches).every(m=>availableHistoricalResult(africa,m)));
  const alternative={...africa,qualificationZones:[{...preliminary,currentRound:2}]};
  assert.equal(availableHistoricalResult(alternative,preliminary.groups[0].matches[0]),undefined);
  const wc22=create(2022,'WORLD_CUP');
  const sa=wc22.qualificationZones.find(z=>z.id==='zone_CONMEBOL');
  const fixture=(g,h,a)=>g.matches.find(m=>m.homeId===h&&m.awayId===a);
  const chile=fixture(sa.groups[0],'uruguay','chile');
  assert.deepEqual(availableHistoricalResult(wc22,chile)?.score,[2,1]);
  assert.equal(availableHistoricalResult(wc22,fixture(sa.groups[0],'brazil','argentina')),undefined);
  const uefa=wc22.qualificationZones.find(z=>z.id==='zone_UEFA');
  assert(uefa.groups.flatMap(g=>g.matches).every(m=>availableHistoricalResult(wc22,m)));
  const uefaAlt={...wc22,qualificationZones:[{...uefa,historicalDraws:{1:false}}]};
  assert.equal(availableHistoricalResult(uefaAlt,uefa.groups[0].matches[0]),undefined);
  assert(availableHistoricalResult({...wc22,drawMode:'SEEDED_POTS',qualificationZones:[{...uefa,historicalDraws:{1:true}}]},uefa.groups[0].matches[0]));
  const euro=create(2012,'EUROS');
  assert(euro.qualificationZones[0].groups.flatMap(g=>g.matches).every(m=>availableHistoricalResult(euro,m)));
  const afc22=wc22.qualificationZones.find(z=>z.id==='zone_AFC');
  const third=startRecordedStage({...afc22,historicalDraws:{3:true}},createCustomYearState(2022).nations,2022,3,'WORLD_CUP');
  assert.equal(third.currentRound,3);
  const thirdCup={...wc22,qualificationZones:[third]};
  assert.equal(third.groups.flatMap(g=>g.matches).filter(m=>availableHistoricalResult(thirdCup,m)).length,60);
  const wrongRound={...wc22,qualificationZones:[{...third,currentRound:2}]};
  assert.equal(availableHistoricalResult(wrongRound,third.groups[0].matches[0]),undefined);
  console.log('Historical reservations: source cutoff independence, exact World Cup slots, orientation, aggregate detail, stage isolation, date-only matches, and archived UEFA, CONMEBOL and AFC qualifiers passed.');
}finally{await server.close()}
